const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { createHash } = require('node:crypto');
const zlib = require('node:zlib');
const data = require('../src/data/index.js');
const browser = require('../src/data/browser.js');
const { photosHTML } = require('../src/features/photos/index.js');

const regions = [
  ['wuhan', '武汉市', /东湖/, /梨园.*磨山/],
  ['dali', '大理市', /洱海/, /龙龛.*才村.*磻溪/],
  ['xiamen', '厦门市', /环岛路/, /白城.*胡里山.*黄厝.*椰风寨/],
  ['guilin', '桂林市', /阳朔/, /凤鸣.*蝴蝶泉.*工农桥.*大榕树.*月亮山/],
  ['chengdu', '成都市', /环城/, /锦城湖.*悦动彩林/],
  ['suzhou', '苏州市', /东山/, /紫金路.*雨花路.*岱心湾.*丰圻.*杨湾/],
];
const evidence = 'research/six-regions-20261216';
const coverage = {
  wuhan: [1, 2], dali: [2, 1], xiamen: [0, 3],
  guilin: [1, 2], chengdu: [1, 3], suzhou: [2, 1],
};
const references = [
  { id: 'wuhan-donghu-huguang-xuqu', owner: 'wuhan-donghu-research', size: [1824, 1368], scores: [20, 35, 0, 20],
    author: '咩咩是爱玩的陈老师', published: '2021-05-16', subject: /湖光序曲/, limit: /湖光序曲附近.*湖中道/,
    source: 'https://www.deyi.com/thread-19238231-1-1.html',
    image: 'https://img.deyi.com/forum/202105/16/222100756aa89c48a6e52f.jpg',
    hash: 'da788d7455f0152c1fa6655c6508a22a6eed6048ba0ea8eaa2b9c6539fae1412' },
  { id: 'dali-erhai-panxi-bend', owner: 'dali-erhai-research', size: [640, 427], scores: [20, 40, 0, 20],
    author: '雁行江湖de歌', published: '2022-06-26', subject: /磻溪/, limit: /磻溪.*龙龛入口/,
    source: 'https://k.sina.cn/article_5935435938_161c790a202001893n.html',
    image: 'https://k.sinaimg.cn/n/sinakd20220626s/267/w640h427/20220626/0c65-415f26231fde65ea778651acc07c9c56.jpg/w700d1q75cms.jpg',
    hash: '755987fd5610e2d053a83339541f28b30901563dce958cda2873733e33a09409' },
  { id: 'dali-erhai-longkan-shore', owner: 'dali-erhai-research', size: [640, 427], scores: [10, 30, 0, 20],
    author: '携程游记（作者未核，署名未知）', published: '2023-08-13', subject: /龙龛方向/, limit: /龙龛方向.*入口/,
    source: 'https://you.ctrip.com/travels/yunnan100007/4107907.html',
    image: 'https://dimg04.c-ctrip.com/images/1mf6o12000bt7kztaC04B_W_640_0_Q90.jpg?proc=autoorient',
    hash: 'b7fd839df9a3b4f16f6baf146b0537dcd8bf8cc3ce706bfac8ca3c54c83121d1' },
  { id: 'guilin-yangshuo-shili-gallery', owner: 'guilin-yangshuo-research', size: [2000, 1199], scores: [20, 30, 0, 20],
    author: '兰姐谈历史', published: '07-23（年份未知）', subject: /十里画廊/, limit: /十里画廊.*具体路口未核/,
    source: 'https://k.sina.cn/article_7063781970_p1a508c25200100tf62.html?from=travel',
    image: 'https://n.sinaimg.cn/sinakd10110/799/w2000h1199/20200723/7d3e-iwtqvyk4298070.jpg',
    hash: 'd6a2f57dd284885b09d533d1f70ff716150619c49f51dc710398f3fbd582223e' },
  { id: 'chengdu-greenway-ring-ces', owner: 'chengdu-greenway-research', size: [1080, 1620], scores: [10, 30, 0, 20],
    author: '小红书 @CES（图片署名），木子／你好天府（文章署名）', published: '2022-06-09', subject: /整圈参考/,
    limit: /澎湃.*二次转引.*未核.*原笔记.*桥名.*整圈.*不计入.*锦城湖.*悦动彩林.*西南样本/,
    source: 'https://www.thepaper.cn/newsDetail_forward_18482152',
    image: 'https://imagepphcloud.thepaper.cn/pph/image/199/657/214.jpg',
    hash: '8039204be89895b724d1a5a7263c64ac26cf6b8c2a26c0512d35b85c6e478a1e' },
  { id: 'suzhou-dongshan-daixinwan', owner: 'suzhou-dongshan-research', size: [1600, 1066], scores: [20, 40, 0, 20],
    author: '请叫我安大侠', published: '2025-05-05', subject: /岱心湾/, limit: /岱心湾.*丰圻大桥.*自行车准入/,
    source: 'https://www.ly.com/travels/1141388.html',
    image: 'https://pic5.40017.cn/i/ori/1D6WFjaD0A0_1600x_02.jpg',
    hash: '79efe8ec6bcc61924c9dbf238104abb935f8714db00e187e55d918cfd46814c6' },
  { id: 'suzhou-dongshan-lakeside-road', owner: 'suzhou-dongshan-research', size: [1080, 720], scores: [20, 30, 0, 20],
    author: '刘振（正文摄影署名）', published: '2020-07-27', subject: /东山.*临湖公路/, limit: /东山.*具体机位未知/,
    source: 'https://www.sohu.com/a/410049594_120053984',
    image: 'https://p2.itc.cn/q_70/images03/20200728/7e80901e518b4cc9b31e6f1b340c3c85.jpeg',
    hash: 'c36960e8ba11e2387949d7eb97c370f594142fb5c7989b4ab04d5b6cd80cb272' },
];
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

test('only the six study galleries change and each local JPEG has one reviewed owner', () => {
  const registry = JSON.parse(fs.readFileSync('research/photo-licenses.json', 'utf8'));
  const additions = registry.slice(99);
  assert.deepEqual(additions.map(p => p.id).sort(), references.map(p => p.id).sort());
  const owners = [...data.EXPANSION_CANDIDATES, ...data.ROUTES, ...data.ROUTES.flatMap(r => r.researchExtensions || [])];
  const baseline = structuredClone(data.EXPANSION_CANDIDATES);
  for (const c of baseline.filter(c => coverage[c.researchCity])) {
    c.photos = [];
    c.photoMissing = 3;
    delete c.photoGap;
  }
  assert.equal(sha256(JSON.stringify(baseline)), '95e2a747222a9de47c5ba1aa3a9eae2016bdb5f40a30c68baea6cfa07c5507b7');
  for (const ref of references) {
    const p = additions.find(p => p.id === ref.id);
    assert.deepEqual(p.candidateIds, [ref.owner]);
    assert.equal(p.routeIds, undefined);
    assert.deepEqual(owners.filter(c => c.photos?.some(q => q.id === p.id || q.src === p.src)).map(c => c.id), [ref.owner]);
    assert.equal(p.src, 'assets/photos/' + ref.id + '.jpg');
    assert.equal(p.kind, 'road');
    assert.equal(p.sourceType, 'article-image');
    assert.equal(p.scope, ref.owner === 'chengdu-greenway-research' ? 'ring' : 'segment');
    assert.equal(p.referenceOnly, true);
    assert.equal(p.source, ref.source);
    assert.equal(p.originalUrl, ref.image);
    assert.equal(p.author, ref.author);
    assert.equal(p.date, '发布于 ' + ref.published + '，拍摄日期未知');
    for (const field of ['checked', 'downloadDate', 'assessmentDate']) assert.equal(p[field], '2026-12-17');
    assert.match(p.caption, ref.subject);
    assert.match(p.relation, ref.limit);
    const { source, location, track, visual, reason, conflict } = p.matchAssessment;
    assert.ok(!conflict && source + location + track + visual >= 60);
    assert.deepEqual([source, location, track, visual], ref.scores);
    assert.match(reason, /原始轨迹/);
    const bytes = fs.readFileSync(p.src);
    assert.equal(sha256(bytes), ref.hash, p.id);
    assert.equal(p.sha256, ref.hash);
    assert.equal(p.byteLength, bytes.length);
    const frame = Math.max(...[0xc0, 0xc2].map(marker => bytes.indexOf(Buffer.from([0xff, marker, 0, 17, 8]))));
    assert.ok(frame > 0, p.id);
    assert.deepEqual([bytes.readUInt16BE(frame + 7), bytes.readUInt16BE(frame + 5)], ref.size);
    assert.deepEqual([p.pixelWidth, p.pixelHeight], ref.size);
  }
});

for (const [key, city, title, corridor] of regions) {
  test(city + ' has one distinct corridor with evidence and the right catalogue status', () => {
    const rides = data.ROUTES.filter(r => r.cityGroup === key);
    const studies = data.EXPANSION_CANDIDATES.filter(c => c.researchCity === key);
    assert.equal(rides.length + studies.length, 1);
    const item = rides[0] || studies[0];
    assert.equal(item.city, city);
    assert.match(item.title, title);
    assert.match(item.direction || item.description, corridor);
    assert.ok(item.sources.length >= 3);
    for (const [label, url] of item.sources) {
      assert.ok(label.trim());
      assert.equal(new URL(url).protocol, 'https:');
    }
    if (studies.length) {
      assert.ok(browser.EXPANSION_CANDIDATES.includes(item));
      assert.equal(item.checked, '2026-12-16');
      assert.match(item.status, /待核查/);
      for (const field of ['roadNote','parkingNote','foodNote','missing','query']) assert.ok(item[field]?.trim(), field);
      assert.doesNotMatch(item.query, /停车/);
      assert.doesNotMatch(JSON.stringify(item), /¥0|免费停车已核实/);
      for (const field of ['parking','parkingOptions','distance','start','familyId']) assert.equal(item[field], undefined, field);
      for (const group of [data.REGIONAL_PLANS, data.NAVIGATION_GEOMETRY, data.MAP_DATA.paths]) assert.equal(group[item.id], undefined);
      assert.ok(!data.CITY_LABELS[key]);
      const [visible, missing] = coverage[key];
      assert.equal(item.photoTarget, 3);
      assert.equal(item.photos.length, visible);
      assert.equal(item.photoMissing, missing);
      assert.equal(item.photos.filter(p => p.scope === 'segment').length, 3 - missing);
      assert.deepEqual(item.photos, require('../research/photo-licenses.json').filter(p => p.candidateIds?.includes(item.id)));
      const html = photosHTML(item);
      assert.equal((html.match(/class="photo-open"/g) || []).length, visible);
      assert.doesNotMatch(html, /景点参考|研究景点/);
      assert.ok(html.includes('路段参考 ' + (3 - missing) + '/3 张，仍待补 ' + missing + ' 张'));
      if (key === 'chengdu') assert.match(html, /<h3>整圈参考<\/h3>.*不计入.*西南样本/s);
      for (const p of item.photos) {
        for (const value of [p.src, p.caption, p.source, p.license, p.usageScope, p.downloadDate, p.relation]) assert.ok(html.includes(value), value);
        assert.ok(!html.includes(p.originalUrl));
      }
    } else {
      assert.equal(item.parking.feeType, 'free');
      assert.ok(data.REGIONAL_PLANS[item.id].segments.length > 0);
    }
  });

  test(city + ' stores a bounded, reusable OSM snapshot with road tags and original node order', () => {
    const snapshot = JSON.parse(zlib.gunzipSync(fs.readFileSync(evidence + '/' + key + '-osm.json.gz')));
    assert.equal(snapshot.source.checked, '2026-12-16');
    assert.equal(snapshot.source.coordinateSystem, 'WGS84');
    assert.match(snapshot.osm3s.copyright, /OpenStreetMap.*ODbL/);
    assert.ok(snapshot.source.urls.length);
    for (const url of snapshot.source.urls) {
      const u = new URL(url);
      assert.equal(u.hostname, 'api.openstreetmap.org');
      const [w, s, e, n] = u.searchParams.get('bbox').split(',').map(Number);
      assert.ok(e > w && n > s && (n-s)*(e-w) < 0.01);
    }
    const nodes = new Map(snapshot.elements.filter(e => e.type === 'node').map(e => [e.id, e]));
    const roads = snapshot.elements.filter(e => e.type === 'way' && e.tags.highway);
    assert.ok(roads.length > 1);
    for (const w of roads) {
      assert.equal(w.nodes.length, w.geometry.length);
      w.nodes.forEach((id, i) => {
        const {lon,lat} = nodes.get(id);
        assert.deepEqual(w.geometry[i], {lon,lat});
      });
    }
  });
}

test('the six studies leave all formal totals, map chunks and release version intact', () => {
  assert.deepEqual(data.ROUTE_METADATA, {
    updated:'2026-12-10', routeCount:78, familyCount:58, regionCount:54, cityCount:10,
    parkingCount:59, freeParkingCount:39, paidParkingCount:13, unknownParkingCount:7,
    shopCount:99, restSuggestionCount:122, researchCount:13,
    photoFamilyCount:31, photoRouteCount:45, photoCount:76,
  });
  assert.deepEqual(browser.ROUTE_METADATA, data.ROUTE_METADATA);
  assert.equal(require('../version.json').version, '3.6.42');
  assert.equal(new Set(data.EXPANSION_CANDIDATES.map(c=>c.id)).size, 13);
  const html = fs.readFileSync('index.html', 'utf8');
  assert.match(html, /id="research-count">13</);
  const options = html.split('id="research-region"')[1].split('</select>')[0];
  for (const [key, city] of regions) {
    assert.ok(options.includes('value="' + key + '">' + city.slice(0,-1)));
    assert.equal(html.split('id="research-library"')[0].includes('value="' + key + '"'), false);
  }
  for (const r of data.ROUTES) {
    assert.deepEqual(JSON.parse(fs.readFileSync('src/data/generated/maps/' + r.region + '.json')), data.MAP_DATA.maps[r.region]);
    if (data.REGIONAL_PLANS[r.id]) {
      assert.deepEqual(JSON.parse(fs.readFileSync('src/data/generated/plans/' + r.id + '.json')), data.REGIONAL_PLANS[r.id]);
    }
  }
});

const { makeMapSVG } = require('../src/features/map/renderer.js');
const totals = {wuhan:10.7, dali:26.3, guilin:10.2, chengdu:24.5, suzhou:24.2};
for (const [key, city] of regions) {
  test(city + ' preview traces real directed edges, independent of route navigation', () => {
    const c = data.EXPANSION_CANDIDATES.find(c => c.researchCity === key);
    assert.ok(c);
    const study = data.RESEARCH_MAPS.find(m => m.id === c.id);
    assert.ok(study?.research && !study.parking);
    assert.equal(study.title,c.title);
    const { legs, shores } = study.network;
    assert.ok(shores.length);
    const snapshot = JSON.parse(zlib.gunzipSync(fs.readFileSync(evidence + '/' + key + '-osm.json.gz')));
    const ways = new Map(snapshot.elements.filter(e => e.type === 'way').map(e => [e.id,e]));
    const nodes = new Map(snapshot.elements.filter(e => e.type === 'node').map(e => [e.id,e]));
    const turnRules = snapshot.elements.filter(e => e.type === 'relation' && e.tags.type === 'restriction');
    const cycleways = [...new Set(legs.flatMap(l => l.ways).filter(id => ways.get(id).tags.highway === 'cycleway'))];
    assert.deepEqual(study.network.cycleways, cycleways);
    for (const leg of legs) {
      assert.equal(leg.nodes.length,leg.ways.length+1);
      assert.ok(leg.nodes.length>1);
      let km = 0;
      for (const [i,id] of leg.nodes.entries()) {
        const {lat,lon,tags} = nodes.get(id);
        assert.deepEqual(leg.points[i], [lon,lat]);
        assert.ok(!tags.barrier && !tags.ford && tags.bicycle !== 'no');
        if (!i) continue;
        const way = ways.get(leg.ways[i-1]);
        const t = way.tags;
        assert.ok(['cycleway','unclassified','secondary','primary','tertiary'].includes(t.highway)
          || t.highway === 'path' && t.bicycle === 'designated');
        assert.ok(!t.tunnel && !t.construction && !t.barrier && !t.ford);
        assert.ok(!Object.keys(t).some(k => k.endsWith(':conditional')));
        assert.ok(!['no','private','destination','permit','customers','delivery'].includes(t.bicycle || t.vehicle || t.access));
        const direction = t['oneway:bicycle'] ?? t.oneway ?? (t.junction === 'roundabout' ? 'yes' : 'no');
        const before = leg.nodes[i-1];
        assert.ok(way.nodes.some((node,j) => node === before &&
          ((direction !== '-1' && way.nodes[j+1] === id) ||
           (!['yes','true','1'].includes(direction) && way.nodes[j-1] === id))), way.id);
        assert.ok(!turnRules.some(rule => rule.members.some(m => m.type==='way' && m.ref === way.id)));
        const p = nodes.get(before);
        km += Math.hypot((lon-p.lon)*Math.cos((p.lat+lat)*Math.PI/360),lat-p.lat)*111.195;
      }
      assert.ok(Math.abs(leg.km-km)<0.000001);
    }
    const [out, back] = legs;
    if (key === 'xiamen') {
      assert.equal(legs.length,4);
      assert.equal(out.nodes.at(-1),2857673773);
      assert.equal(back.nodes[0],2857673774);
      assert.notEqual(out.nodes[0],back.nodes.at(-1));
      assert.deepEqual(legs.slice(2).map(l => [...new Set(l.ways)]), [[1319649931],[1498617710]]);
      assert.equal(study.distance,undefined);
      assert.match(c.roadNote,/过街/);
    } else {
      assert.equal(legs.length,2);
      assert.equal(out.nodes[0],back.nodes.at(-1));
      assert.equal(out.nodes.at(-1),back.nodes[0]);
      assert.equal(Number((out.km+back.km).toFixed(1)),totals[key]);
      assert.ok(c.previewNote.includes(totals[key].toFixed(1)));
    }
    if (key === 'suzhou') {
      for (const [one,other] of [[343437183,343437184],[343437186,343437185]]) {
        assert.ok(out.ways.includes(one) && !out.ways.includes(other));
        assert.ok(back.ways.includes(other) && !back.ways.includes(one));
      }
    }
    if (key === 'guilin') {
      assert.ok(out.ways.includes(48796587));
      assert.ok(!out.nodes.includes(5785373180) && !out.nodes.includes(5785373182));
    }
    if (key === 'chengdu') {
      assert.ok(out.ways.includes(1099898776));
      assert.ok(out.nodes.includes(10069073082) && out.nodes.includes(10177890960));
      const full = JSON.parse(zlib.gunzipSync(fs.readFileSync(evidence + '/chengdu-13281065.json.gz')));
      const parts = full.elements.filter(e=>e.type==='way');
      assert.equal(parts.length,184);
      assert.equal(parts.filter(w=>w.tags.construction).length,38);
      assert.equal(parts.filter(w=>w.tags.tunnel).length,9);
      assert.equal(study.network.overview.length,184);
      const relation = full.elements.find(e => e.type==='relation' && e.id===13281065);
      const points = new Map(full.elements.filter(e=>e.type==='node').map(n=>[n.id,[n.lon,n.lat]]));
      const links = new Map();
      for (const [i, member] of relation.members.entries()) {
        const original = parts.find(e => e.id === member.ref);
        const drawn = study.network.overview[i];
        assert.equal(drawn.way,member.ref);
        assert.equal(drawn.pending,Boolean(original.tags.tunnel || original.tags.construction));
        assert.deepEqual(drawn.points,original.nodes.map(n => points.get(n)));
        original.nodes.slice(1).forEach((b,j) => {
          const a=original.nodes[j];
          for (const [from,to] of [[a,b],[b,a]]) {
            if (!links.has(from)) links.set(from,new Set());
            links.get(from).add(to);
          }
        });
      }
      const ends = [...links.keys()].filter(id => links.get(id).size !== 2).sort();
      assert.deepEqual(ends,[10069073082,10177890960]);
      assert.deepEqual(ways.get(1099898776).nodes.slice(0,2),ends.slice().reverse());
      const reached = new Set([ends[0]]);
      for (const id of reached) for (const to of links.get(id)) reached.add(to);
      assert.equal(reached.size,2998);
    }
    for (const stop of study.stops) assert.ok(out.nodes.includes(stop.node));
    assert.equal(c.preview,'assets/maps/' + c.id + '.svg');
    assert.equal(c.previewPng,'assets/maps/' + c.id + '.png');
    const svg=fs.readFileSync(c.preview,'utf8');
    assert.equal(svg, makeMapSVG(study,{export:true}));
    assert.match(svg,/研究图/);
    assert.match(svg,/OpenStreetMap contributors.*ODbL/);
    assert.doesNotMatch(svg,/data-poi="(parking|start)"|¥0|P 停车|钱塘江|undefined|NaN/);
    assert.equal((svg.match(/data-study-leg=/g)||[]).length,legs.length);
    assert.equal(svg.includes('data-cycleway="true"'),cycleways.length > 0);
    for (const stop of study.stops) assert.ok(svg.includes(stop.name));
    const png=fs.readFileSync(c.previewPng);
    assert.equal(png.toString('hex',0,8),'89504e470d0a1a0a');
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[2000,1220]);
  });
}
