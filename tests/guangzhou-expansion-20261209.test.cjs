const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const zlib = require('node:zlib');
const { spawnSync } = require('node:child_process');
const crypto = require('node:crypto');
const { ROUTES, ROUTE_METADATA, MAP_DATA, REGIONAL_PLANS } = require('../src/data/index.js');
const { buildRouteNavigation } = require('../src/domain/route-navigation.js');
const { navCity, baiduCyclingRoute, baiduNamed, amapSearch } = require('../src/shared/navigation.js');
const { routeDetailHTML } = require('../src/features/routes/detail.js');
const { matchesRoute } = require('../src/domain/route-filters.js');

const ids = ['guangzhou-bio-island-road', 'guangzhou-university-outer-road', 'guangzhou-haiou-road'];
const routeFor = id => {
  const route = ROUTES.find(r => r.id === id);
  assert.ok(route, `${id}: missing Guangzhou route`);
  return route;
};

test('a recorded return ride is described as a return rather than a circuit', () => {
  const existing = ROUTES.find(r => r.id === 'nanjing-laoshan-qizhen');
  const html = routeDetailHTML(existing, { supplyKind: 'all' });
  assert.doesNotMatch(html, /完成环线，返回停车点取车/);
  assert.match(html, /按允许通行方向返回/);
});

test('Guangzhou adds exactly three distinct formal families and one city', () => {
  const routes = ROUTES.filter(r => r.cityGroup === 'guangzhou');
  assert.deepEqual(routes.map(r => r.id).sort(), [...ids].sort());
  assert.equal(new Set(routes.map(r => r.familyId)).size, 3);
  assert.ok(routes.every(r => r.id === r.familyId && r.city === '广州市'));
  const prior = ROUTES.filter(route => !["shantou", "chaozhou", "jieyang"].includes(route.cityGroup));
  assert.equal(prior.length, 75);
  assert.equal(new Set(prior.map(route => route.familyId)).size, 55);
});

test('Guangzhou release metadata keeps the agreed version', () => {
  const changelog = fs.readFileSync('CHANGELOG.md', 'utf8');
  const section = changelog.match(/## V 3\.3\.39 · 2026-12-09\n([\s\S]+?)(?=\n## )/);
  assert.ok(section);
  assert.match(section[1], /V3\.3\.39 首发已提交、推送、创建正式 Release 并上线/);
  assert.match(section[1], /首发生产核验/);
});

test('five Guangzhou social originals disclose the public noncommercial scope and rights uncertainty', () => {
  const registry = JSON.parse(fs.readFileSync('research/photo-licenses.json', 'utf8'));
  const socialPhotos = ids.flatMap(id => routeFor(id).photos).filter(photo => photo.platform === 'xiaohongshu');
  const originalIds = [
    'guangzhou-bio-zonda-day-road', 'guangzhou-bio-zonda-night-sign',
    'guangzhou-university-melo-outer-road', 'guangzhou-university-an-outer-road',
    'guangzhou-haiou-island-road-reference',
  ];
  assert.equal(socialPhotos.length, 8);
  const photos = socialPhotos.filter(photo => originalIds.includes(photo.id));
  assert.deepEqual(photos.map(photo => photo.id), originalIds);
  for (const photo of photos) {
    assert.equal(photo.publicationStatus, 'user-authorized-public-noncommercial-reference');
    assert.equal(photo.usageScope, '用户授权在既有网站非商用公开展示');
    assert.equal(photo.license, '原作者版权，未注明开放许可');
    assert.equal(photo.licenseUrl, undefined);
    assert.match(photo.relation, /用户授权本站非商用公开展示/);
    assert.match(photo.relation, /原作者版权，未注明开放许可，未确认获得原作者授权/);
    assert.match(photo.relation, /(?:机位|路段|对应位置).*?(?:待核|未核)/);
    assert.match(photo.relation, /当前路况/);
    assert.deepEqual(photo, registry.find(item => item.id === photo.id));
    const html = routeDetailHTML(routeFor(photo.routeIds[0]), { supplyKind: 'all' });
    assert.ok(html.includes(photo.relation), `${photo.id}: disclosure must be visible on the route page`);
  }
});

test('Guangzhou parking is named and sourced with honest cost and admission conditions', () => {
  for (const id of ids) {
    const r = routeFor(id), p = r.parking;
    assert.ok(p.id && p.name && p.query && p.address);
    assert.match(p.source, /^https:\/\//);
    assert.equal(p.checked, '2026-12-09');
    assert.ok(['paid', 'unknown'].includes(p.feeType));
    assert.notEqual(p.price, '¥0');
    assert.match(p.condition, /确认/);
    assert.ok(p.evidence && p.verification);
    assert.equal(navCity(r), '广州市');
    assert.equal(r.photoTarget, 3);
    assert.equal(r.photos.length + r.photoMissing, 3);
    if (r.photoMissing) assert.ok(r.photoGap);
  }
});

test('University City has a substantial continuous west-to-south ride via the Science Center', () => {
  const route = routeFor('guangzhou-university-outer-road');
  const plan = REGIONAL_PLANS[route.id];
  assert.equal(route.shape, '往返');
  assert.ok(route.distance >= 10 && route.distance <= 20, `measured distance: ${route.distance}`);
  for (const way of [472679926, 824220785, 1363859109, 1363859122]) assert.ok(plan.wayIds.includes(way), `missing continuous outer greenway ${way}`);
  assert.ok(!/全环|完整环岛/.test(route.title));
  assert.equal(route.photos.length, 3);
  assert.equal(route.photoMissing, 0);
  assert.equal(route.photos[0].author, 'Jasonjiang.1998');
  assert.equal(route.photos[0].license, 'CC BY-SA 4.0');
  assert.equal(route.photos[0].matchAssessment.location, 40);
  const photo = route.photos[0];
  const registry = JSON.parse(fs.readFileSync('research/photo-licenses.json', 'utf8'));
  assert.deepEqual(photo, registry.find(p => p.id === photo.id));
  assert.equal(photo.licenseUrl, 'https://creativecommons.org/licenses/by-sa/4.0');
  assert.deepEqual([photo.pixelWidth, photo.pixelHeight], [4000, 3000]);
  assert.equal(crypto.createHash('sha256').update(fs.readFileSync(photo.src)).digest('hex'), 'b7ebc9488131edd775e46d698a9900431e5bf5ea5b96945165b10921bd3547da');
});

test('melo original is a 60-point road reference assigned only to University City', () => {
  const route = routeFor('guangzhou-university-outer-road');
  const photo = route.photos[1];
  assert.ok(photo, 'missing melo reference photograph');
  assert.equal(photo.id, 'guangzhou-university-melo-outer-road');
  assert.equal(photo.source, 'https://www.xiaohongshu.com/explore/6a366c3d000000001101ac5d');
  assert.equal(photo.author, 'melo');
  assert.equal(photo.sourceType, 'social-original-image');
  assert.equal(photo.sourceImageIndex, 1);
  assert.equal(photo.downloadDate, '2026-12-09');
  assert.deepEqual([photo.pixelWidth, photo.pixelHeight], [1080, 1440]);
  assert.equal(photo.license, '原作者版权，未注明开放许可');
  assert.equal(photo.licenseUrl, undefined);
  assert.equal(photo.referenceOnly, true);
  assert.match(photo.date, /2026-06-20.*拍摄.*未知/);
  assert.match(photo.relation, /具体.*路段.*未核/);
  assert.match(photo.relation, /用户授权本站非商用公开展示/);
  const { source, location, track, visual } = photo.matchAssessment;
  assert.deepEqual([source, location, track, visual], [20, 10, 10, 20]);
  assert.deepEqual(photo.routeIds, [route.id]);
  assert.equal(ROUTES.flatMap(r => r.photos.map(p => p.id)).filter(id => id === photo.id).length, 1);
  const registry = JSON.parse(fs.readFileSync('research/photo-licenses.json', 'utf8'));
  assert.deepEqual(photo, registry.find(p => p.id === photo.id));
  const bytes = fs.readFileSync(photo.src);
  assert.equal(bytes.length, 553612);
  assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), '42cf8c97bb95cb3f150695e34c6af62e3e440dbf6d84880402e72e4d0eaa74a0');
});

test('An original is a third reference with an unverified University City location', () => {
  const route = routeFor('guangzhou-university-outer-road');
  assert.deepEqual(route.photos.map(photo => photo.id), [
    'guangzhou-university-science-center-20250623',
    'guangzhou-university-melo-outer-road',
    'guangzhou-university-an-outer-road',
  ]);
  assert.equal(route.photoTarget, 3);
  assert.equal(route.photoMissing, 0);
  const photo = route.photos[2];
  const registry = JSON.parse(fs.readFileSync('research/photo-licenses.json', 'utf8'));
  assert.deepEqual(photo, registry.find(item => item.id === photo.id));
  assert.deepEqual(photo.routeIds, [route.id]);
  assert.equal(ROUTES.flatMap(item => item.photos).filter(item => item.id === photo.id).length, 1);
  assert.equal(photo.author, '安');
  assert.equal(photo.source, 'https://www.xiaohongshu.com/explore/6a0d7447000000003601f8d4');
  assert.equal(photo.sourceType, 'social-original-image');
  assert.equal(photo.platform, 'xiaohongshu');
  assert.equal(photo.sourceImageIndex, 1);
  assert.equal(photo.checked, '2026-12-09');
  assert.equal(photo.assessmentDate, '2026-12-09');
  assert.equal(photo.downloadDate, '2026-12-09');
  assert.deepEqual([photo.pixelWidth, photo.pixelHeight], [1080, 1440]);
  assert.equal(photo.referenceOnly, true);
  assert.equal(photo.publicationStatus, 'user-authorized-public-noncommercial-reference');
  assert.equal(photo.usageScope, '用户授权在既有网站非商用公开展示');
  assert.equal(photo.license, '原作者版权，未注明开放许可');
  assert.equal(photo.licenseUrl, undefined);
  assert.match(photo.date, /05-20.*年份未注明.*拍摄日期未知/);
  assert.doesNotMatch(photo.date, /20\d\d/);
  assert.match(photo.caption, /大学城.*西南段.*待核/);
  assert.match(photo.relation, /不能确认.*西南段/);
  assert.match(photo.relation, /不能.*当前路况.*全程通行/);
  const { source, location, track, visual } = photo.matchAssessment;
  assert.deepEqual([source, location, track, visual], [20, 10, 10, 20]);
  const bytes = fs.readFileSync(photo.src);
  assert.equal(bytes.length, 462441);
  assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), '6c0e7e7d97006d981a1fb79bfa4e180261c60a754e596d529ee7b45bf4064013');
});

test('new Guangzhou originals preserve their source, image bytes and limited route associations', () => {
  const expectations = [
    {
      route: 'guangzhou-bio-island-road', missing: 0,
      photos: [
        { id: 'guangzhou-bio-zonda-day-road', author: 'Zonda', index: 1,
          source: 'https://www.xiaohongshu.com/explore/68fe157000000000070203ba',
          score: [20, 10, 10, 20], bytes: 603836,
          sha256: '734dffed846138c85f087ef28e6a850b56e01034681ebdaaa780c3dfc166f878',
          date: /2025-10-26.*拍摄日期未知/, caption: /生物岛.*具体.*待核/, relation: /不.*全程.*现况|不能.*全程.*现况/ },
        { id: 'guangzhou-bio-zonda-night-sign', author: 'Zonda', index: 2,
          source: 'https://www.xiaohongshu.com/explore/68fe157000000000070203ba',
          score: [20, 35, 0, 20], bytes: 423096,
          sha256: '8c22ae70943f9442db8be72b2f720150d6b7a4e46c06546e05ba2a67188c6daf',
          date: /2025-10-26.*拍摄日期未知/, caption: /星岛环南路.*指路牌.*路口.*机位.*待核/, relation: /不能.*全程照明/ },
        { id: 'guangzhou-bio-yaoyibai-xingdao-south-road', author: '姚一白', index: 1, imageCount: 1,
          source: 'https://www.xiaohongshu.com/explore/6afc2609000000002b033afb',
          score: [20, 35, 0, 20], bytes: 688525,
          sha256: '9c1deff0b03616048ececfce066a506d53d1276cdb852a4d7a47ab5af3ba31a6',
          date: /^原帖显示编辑于11-17广东（年份未注明），拍摄日期未知$/,
          caption: /星岛环南路.*过街.*机位待核/, relation: /具体路口及相机位置未独立核实/ },
      ],
    },
    {
      route: 'guangzhou-haiou-road', missing: 0,
      photos: [
        { id: 'guangzhou-haiou-island-road-reference', author: '命运怎么就和我开玩笑', index: 3,
          source: 'https://www.xiaohongshu.com/explore/6a51d677000000000803cf4f',
          score: [20, 10, 10, 20], bytes: 209017,
          sha256: '5baf41930384cdcd1e6c75aecb98d5e1a64669c7f201b28e1fdda19a9f6cf22e',
          date: /07-11.*年份未注明.*拍摄日期未知/, caption: /整岛道路参考.*北段.*待核/, relation: /北段.*待核/ },
        { id: 'guangzhou-haiou-tan90-riverside-road', author: 'tan90', index: 1, imageCount: 6,
          source: 'https://www.xiaohongshu.com/explore/6af9b7990000000016030b58',
          score: [20, 10, 10, 20], bytes: 488742,
          sha256: 'e8903dc1efc765d6ef54b69032d2741ca04a1943fcc6341303ba5707711b7969',
          date: /^原帖显示11-15广东（年份未注明），拍摄日期未知$/,
          caption: /临江直道.*北段.*待核/, relation: /与本站游客中心北段的对应位置待核/ },
        { id: 'guangzhou-haiou-zouzou-shaded-curve', author: '爱自然的走走', index: 3, imageCount: 18,
          source: 'https://www.xiaohongshu.com/explore/6a899292000000002603b65e',
          score: [20, 10, 10, 20], bytes: 722185,
          sha256: 'aa7ab78fd1240cd5ea41177828e573677c0419c7509415dbd16747dd0da37ec5',
          date: /^原帖显示编辑于08-23（年份未注明），拍摄日期未知$/,
          caption: /树荫弯道.*北段.*待核/, relation: /与本站游客中心北段的对应位置待核/ },
      ],
    },
  ];
  const registry = JSON.parse(fs.readFileSync('research/photo-licenses.json', 'utf8'));
  const hashes = new Set();
  for (const group of expectations) {
    const route = routeFor(group.route);
    assert.deepEqual(route.photos.map(photo => photo.id), group.photos.map(photo => photo.id));
    assert.equal(route.photoTarget, 3);
    assert.equal(route.photoMissing, group.missing);
    assert.equal(route.photoGap, '');
    for (const expected of group.photos) {
      const photo = route.photos.find(item => item.id === expected.id);
      assert.deepEqual(photo, registry.find(item => item.id === expected.id));
      assert.deepEqual(photo.routeIds, [group.route]);
      assert.equal(ROUTES.flatMap(item => item.photos).filter(item => item.id === expected.id).length, 1);
      assert.equal(photo.author, expected.author);
      assert.equal(photo.source, expected.source);
      assert.equal(photo.sourceType, 'social-original-image');
      assert.equal(photo.platform, 'xiaohongshu');
      assert.equal(photo.sourceImageIndex, expected.index);
      assert.equal(photo.checked, '2026-12-09');
      assert.equal(photo.assessmentDate, '2026-12-09');
      assert.equal(photo.downloadDate, '2026-12-09');
      assert.deepEqual([photo.pixelWidth, photo.pixelHeight], [1080, 1440]);
      assert.equal(photo.referenceOnly, true);
      if (expected.imageCount) {
        assert.equal(photo.sourceImageCount, expected.imageCount);
        assert.equal(photo.publicationStatus, 'user-authorized-public-noncommercial-reference');
        assert.equal(photo.usageScope, '用户授权在既有网站非商用公开展示');
        assert.match(photo.relation, /用户授权本站非商用公开展示；原作者版权，未注明开放许可，未确认获得原作者授权/);
        assert.match(photo.relation, /不证明当前路况/);
        assert.equal(photo.byteLength, expected.bytes);
        assert.equal(photo.sha256, expected.sha256);
      } else {
        assert.equal(photo.publicationStatus, 'user-authorized-public-noncommercial-reference');
        assert.equal(photo.usageScope, '用户授权在既有网站非商用公开展示');
      }
      assert.equal(photo.license, '原作者版权，未注明开放许可');
      assert.equal(photo.licenseUrl, undefined);
      assert.match(photo.date, expected.date);
      assert.match(photo.caption, expected.caption);
      assert.match(photo.relation, expected.relation);
      const { source, location, track, visual } = photo.matchAssessment;
      assert.deepEqual([source, location, track, visual], expected.score);
      const bytes = fs.readFileSync(photo.src);
      assert.equal(bytes.length, expected.bytes);
      const hash = crypto.createHash('sha256').update(bytes).digest('hex');
      assert.equal(hash, expected.sha256);
      hashes.add(hash);
    }
  }
  assert.equal(hashes.size, 6);
});

test('Guangzhou geometry follows directed OSM edges, node restrictions and measured length', () => {
  for (const id of ids) {
    const r = routeFor(id), plan = REGIONAL_PLANS[id], points = MAP_DATA.paths[id];
    assert.ok(plan && points.length >= 10);
    assert.equal(plan.segments.length, points.length - 1);
    assert.ok(Math.abs(plan.segments.reduce((n, s) => n + s.km, 0) - r.distance) < 0.051);
    const snapshot = JSON.parse(zlib.gunzipSync(fs.readFileSync(`research/${plan.snapshot}-osm.json.gz`)));
    const ways = new Map(snapshot.elements.filter(e => e.type === 'way').map(e => [e.id, e]));
    const pathPoints = new Set(points.map(p => p.join(',')));
    for (const node of snapshot.elements.filter(e => e.type === 'node' && pathPoints.has([e.lon, e.lat].join(',')))) {
      const t = node.tags || {};
      assert.ok(!['yes', 'stepping_stones'].includes(t.ford), `${id}: ford`);
      assert.ok(!['no', 'private'].includes(t.bicycle), `${id}: bicycle restricted node`);
      assert.ok(!['gate', 'lift_gate', 'bollard', 'block', 'stile', 'kissing_gate'].includes(t.barrier), `${id}: barrier`);
    }
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    for (const [i, segment] of plan.segments.entries()) {
      const way = ways.get(segment.way);
      assert.ok(way, `${id}: missing way ${segment.way}`);
      const t = way.tags, geo = way.geometry.map(p => [p.lon, p.lat]);
      const forward = geo.some((p, j) => same(p, points[i]) && same(geo[j + 1], points[i + 1]));
      const reverse = geo.some((p, j) => same(p, points[i + 1]) && same(geo[j + 1], points[i]));
      assert.ok(forward || reverse, `${id}: edge must exist in OSM`);
      assert.ok(!['motorway', 'motorway_link', 'trunk', 'trunk_link', 'steps', 'construction', 'path', 'footway', 'pedestrian'].includes(t.highway));
      assert.notEqual(t.tunnel, 'yes');
      for (const k of ['bicycle', 'access', 'vehicle']) assert.ok(!['no', 'private', 'customers', 'residents', 'destination', 'delivery', 'permit'].includes(t[k]), `${id}: ${k}=${t[k]}`);
      const direction = t['oneway:bicycle'] || t.oneway || (t.junction === 'roundabout' ? 'yes' : 'no');
      if (['yes', '1', 'true'].includes(direction)) assert.ok(forward, `${id}: wrong-way edge`);
      if (direction === '-1') assert.ok(reverse, `${id}: wrong-way edge`);
    }
    const nodeByPoint = new Map(snapshot.elements.filter(e => e.type === 'node').map(e => [[e.lon, e.lat].join(','), e.id]));
    const restrictions = snapshot.elements.filter(e => e.type === 'relation' && e.tags.type === 'restriction' && !(e.tags.except || '').split(';').includes('bicycle'));
    for (const rel of restrictions.filter(e => e.members.some(m => m.role === 'via' && m.type === 'way'))) {
      const restrictedWays = new Set(rel.members.filter(m => m.type === 'way').map(m => m.ref));
      assert.ok(plan.segments.every(s => !restrictedWays.has(s.way)), `${id}: unresolved via-way restriction`);
    }
    for (let i = 1; i < plan.segments.length; i++) {
      const via = nodeByPoint.get(points[i].join(','));
      for (const rel of restrictions) {
        const get = role => rel.members.find(m => m.role === role);
        const from = get('from'), to = get('to'), at = get('via');
        if (!from || !to || !at || at.type !== 'node' || at.ref !== via || from.ref !== plan.segments[i-1].way) continue;
        const rule = rel.tags['restriction:bicycle'] || rel.tags.restriction || '';
        const nextWay = plan.segments[i].way;
        if (rule === 'no_u_turn' && to.ref === nextWay) assert.notDeepEqual(points[i-1], points[i+1], `${id}: prohibited U-turn`);
        else if (rule.startsWith('no_')) assert.notEqual(nextWay, to.ref, `${id}: prohibited turn`);
        else if (rule.startsWith('only_')) assert.equal(nextWay, to.ref, `${id}: required turn`);
      }
    }
    assert.ok(points.every(p => p[0] > 113 && p[0] < 114 && p[1] > 22.5 && p[1] < 23.5));
    assert.ok(fs.existsSync(`assets/maps/${id}.svg`) && fs.existsSync(`assets/maps/${id}.png`));
  }
});

test('Guangzhou full route navigation uses the real start, named turn and city', () => {
  for (const id of ids) {
    const r = routeFor(id), nav = buildRouteNavigation(r, MAP_DATA.paths[id]);
    assert.deepEqual(nav.plans.full[0].point, r.start.point);
    assert.ok(nav.plans.full.length > 2 && nav.fallback.length > 1);
    for (const waypoints of [nav.plans.full, nav.fallback, nav.plans.outbound, nav.plans.inbound].filter(Boolean)) {
      const u = new URL(baiduCyclingRoute(waypoints, navCity(r)));
      assert.equal(u.searchParams.get('region'), '广州市');
      assert.equal(u.searchParams.get('coord_type'), 'gcj02');
      assert.equal(u.searchParams.get('mode'), 'riding');
      assert.ok(!/undefined|NaN|杭州/.test(decodeURIComponent(u.href)));
      for (const p of JSON.parse(u.searchParams.get('viaPoints') || '{"viaPoints":[]}').viaPoints) {
        assert.ok(p.lng > 113 && p.lng < 114 && p.lat > 22.5 && p.lat < 23.5);
      }
    }
    assert.equal(new URL(baiduNamed(r.parking.query, r)).searchParams.get('region'), '广州市');
    assert.equal(new URL(amapSearch(r.parking.query, navCity(r))).searchParams.get('city'), '广州市');
    if (nav.plans.outbound) {
      assert.match(nav.plans.outbound.at(-1).name, /折返/);
      assert.deepEqual(nav.plans.outbound.at(-1).point, nav.plans.inbound[0].point);
    }
  }
});

test('Guangzhou city and fee filters distinguish paid and unknown parking', () => {
  const base = { search: '', city: 'guangzhou', region: 'all', distance: 'all', parking: 'all', lane: 'all', favoritesOnly: false };
  const select = f => ROUTES.filter(r => matchesRoute(r, { ...base, ...f }, new Set())).map(r => r.id).sort();
  assert.deepEqual(select({}), [...ids].sort());
  assert.deepEqual(select({ parking: 'paid' }), [ids[0], ids[1]].sort());
  assert.deepEqual(select({ parking: 'unknown' }), [ids[2]]);
  assert.deepEqual(select({ parking: 'free' }), []);
  assert.equal(select({ city: 'nanjing' }).length, 3);
});

test('Guangzhou river areas use complete closed OSM relation edges, including island holes', () => {
  const python = `import collections,json,sys,xml.etree.ElementTree as E
d=json.load(sys.stdin); root=E.fromstring(d['xml']); ident=str(d['id'])
nodes={x.get('id'):(float(x.get('lon')),float(x.get('lat'))) for x in root.findall('node')}
ways={x.get('id'):x for x in root.findall('way')}; rel=next(x for x in root.findall('relation') if x.get('id')==ident)
def key(a,b): return tuple(sorted((tuple(a),tuple(b))))
source=collections.Counter()
for m in rel.findall('member'):
 if m.get('type')!='way' or m.get('role') not in ('outer','inner'): raise AssertionError('unsupported relation member')
 w=ways[m.get('ref')]; ns=[nodes[n.get('ref')] for n in w.findall('nd')]
 source.update(key(a,b) for a,b in zip(ns,ns[1:]))
actual=collections.Counter()
for ring in d['rings']:
 assert len(ring)>3 and ring[0]==ring[-1], 'unclosed water ring'
 actual.update(key(a,b) for a,b in zip(ring,ring[1:]))
assert source==actual, 'water ring edges differ from full relation'
`;
  for (const [region, relation] of [['guangzhou-bio-island',254018],['guangzhou-university',254018],['guangzhou-university',65090],['guangzhou-university',6900827],['guangzhou-haiou',11671625]]) {
    const areas = MAP_DATA.maps[region].waterAreas || [];
    const area = areas.find(a => a.source === relation);
    assert.ok(area && area.rings.length > 1, `${region}: complete river and island holes required`);
    const xml = zlib.gunzipSync(fs.readFileSync(`research/guangzhou-expansion-20261209/water-relation-${relation}.osm.xml.gz`)).toString();
    const result = spawnSync('python3', ['-c', python], { input: JSON.stringify({ xml, rings: area.rings, id: relation }), encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
  }
});
