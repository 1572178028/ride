const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const zlib = require('node:zlib');
const { ROUTES, MAP_DATA, REGIONAL_PLANS, ROUTE_METADATA } = require('../src/data/index.js');
const { buildRouteNavigation } = require('../src/domain/route-navigation.js');
const { baiduCyclingRoute, navCity } = require('../src/shared/navigation.js');

const specs = [
  ['shantou', 'shantou-nanbin-road', '汕头市', 'free'],
  ['chaozhou', 'chaozhou-hanjiang-east-road', '潮州市', 'paid'],
  ['jieyang', 'jieyang-rongjiang-road', '揭阳市', 'paid'],
];

for (const [group, id, city, fee] of specs) {
  test(`${city} has one independent road ride with correctly classified parking and closed real geometry`, () => {
    const routes = ROUTES.filter(route => route.cityGroup === group);
    assert.deepEqual(routes.map(route => route.id), [id]);
    const [route] = routes;
    assert.equal(route.familyId, id);
    assert.equal(route.city, city);
    assert.equal(route.parking.feeType, fee);
    assert.equal(route.dedicated, false);
    assert.equal(route.isolated, false);
    const path = MAP_DATA.paths[id];
    const plan = REGIONAL_PLANS[id];
    assert.deepEqual(path[0], route.start.point);
    assert.deepEqual(path.at(-1), path[0]);
    assert.equal(plan.segments.length, path.length - 1);
    const { elements } = JSON.parse(zlib.gunzipSync(fs.readFileSync(
      `research/chaoshan-expansion-20261210/${group}-osm.json.gz`,
    )));
    const ways = new Map(elements.filter(item => item.type === 'way').map(item => [item.id, item]));
    const allowed = new Set(['primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street']);
    const restrictedAccess = new Set(['no', 'private', 'customers', 'residents', 'destination', 'delivery',
      'permit', 'agricultural', 'forestry', 'use_sidepath', 'dismount']);
    const checkAccess = tags => {
      assert.ok(['access', 'vehicle', 'bicycle'].every(key => !restrictedAccess.has(tags[key])));
      assert.ok(['barrier', 'ford', 'tunnel', 'motorroad'].every(key => !tags[key] || tags[key] === 'no'));
      assert.ok(!Object.keys(tags).some(key => key.endsWith(':conditional')));
    };
    const taggedNodes = new Map(elements.filter(item => item.type === 'node').map(item => [item.id, item.tags]));
    const equivalent = (p, q) => p[0] === q.lon && p[1] === q.lat;
    for (const [index, segment] of plan.segments.entries()) {
      const { geometry, nodes, tags } = ways.get(segment.way);
      assert.ok(allowed.has(tags.highway));
      checkAccess(tags);
      const direction = tags['oneway:bicycle'] ?? tags.oneway ?? (tags.junction === 'roundabout' ? 'yes' : 'no');
      const along = geometry.findIndex((point, i) => i > 0 && equivalent(path[index], geometry[i - 1]) && equivalent(path[index + 1], point));
      const against = geometry.findIndex((point, i) => i > 0 && equivalent(path[index + 1], geometry[i - 1]) && equivalent(path[index], point));
      const edgeEnd = direction !== '-1' && along !== -1 ? along :
        !['yes', '1', 'true'].includes(direction) ? against : -1;
      assert.notEqual(edgeEnd, -1, `segment ${index} must follow a legal edge on OSM way ${segment.way}`);
      checkAccess(taggedNodes.get(nodes[edgeEnd - 1]) || {});
      checkAccess(taggedNodes.get(nodes[edgeEnd]) || {});
      if (group === 'shantou' && [1034914237, 1034914238, 850518453].includes(segment.way)) {
        assert.equal(direction, 'yes');
        assert.notEqual(along, -1);
        assert.ok(path[index + 1][0] < path[index][0], 'the reviewed Chaoren Avenue service road runs west');
      }
    }
    assert.equal(route.distance, Number(plan.segments.reduce((sum, segment) => sum + segment.km, 0).toFixed(1)));
    assert.equal(route.distance, { shantou: 9.1, chaozhou: 7.2, jieyang: 9.1 }[group]);
    if (group === 'chaozhou') {
      assert.equal(route.parking.rule, '收费参考：小车首小时6元，后续3元/半小时，日封顶30元。');
      assert.match(route.parking.condition, /2026年7月公示.*不超过15分钟免费.*次日重计.*当日公示/);
      assert.match(route.parking.condition, /08:30—23:00为停车客服时间/);
    }
    if (group === 'jieyang') assert.match(route.parking.rule, /历史.*现价/);
    if (group === 'shantou') {
      assert.match(route.parking.rule, /免费向市民游客开放/);
      assert.deepEqual(route.mapWaters, []);
      assert.match(route.notes.join(' '), /海面及岸线未完整绘出/);
      assert.deepEqual(MAP_DATA.maps.shantou.waterAreas.map(area => area.source), [7599243, 9589024]);
    }
    const navigation = buildRouteNavigation(route, path);
    assert.equal(navCity(route), city);
    assert.ok(navigation.plans.full.length > navigation.fallback.length);
    assert.ok(navigation.fallback.length >= 4);
    const full = new URL(baiduCyclingRoute(navigation.plans.full, navCity(route)));
    assert.equal(full.searchParams.get('region'), city);
    assert.equal(full.searchParams.get('mode'), 'riding');
    assert.equal(full.searchParams.get('coord_type'), 'gcj02');
    if (group === 'chaozhou') {
      const { outbound, inbound } = navigation.plans;
      assert.match(outbound.at(-1).name, /社光路口折返点/);
      assert.deepEqual(inbound[0].point, outbound.at(-1).point);
      assert.equal(outbound.at(-1).km.toFixed(1), '3.6');
      assert.equal(inbound.at(-1).km.toFixed(1), '3.6');
    } else {
      assert.equal(navigation.plans.outbound, undefined);
    }
    for (const extension of ['svg', 'png']) {
      assert.ok(fs.statSync(`assets/maps/${id}.${extension}`).size > 1000);
    }
  });
}

test('Chaoshan release 3.6.42 adds three cities and three independent families', () => {
  assert.equal(ROUTES.length, 78);
  assert.equal(ROUTE_METADATA.familyCount, 58);
  assert.equal(ROUTE_METADATA.regionCount, 54);
  assert.equal(new Set(ROUTES.map(route => route.cityGroup)).size, 10);
  const version = JSON.parse(fs.readFileSync('version.json', 'utf8'));
  assert.equal(version.version, '3.6.42');
  assert.equal(version.status, 'release');
  assert.deepEqual(version.increments, { routes: 3, cities: 3, provinces: 0 });
});
