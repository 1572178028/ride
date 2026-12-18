"""Rebuild only the six offline research maps. Never emit a parking or navigation plan."""
from collections import Counter
import gzip
import json
from pathlib import Path
import runpy

from lib.geometry import update_geometry

ROOT = Path(__file__).resolve().parents[1]
FOLDER = ROOT / 'research/six-regions-20261216'
ROUTER = runpy.run_path(str(ROOT / 'scripts/build-verified-maps.py'))

# Labels identify road nodes in the sampled corridor, not entrances or approved U-turns.
STUDIES = {
    'wuhan-donghu': [
        (1370819282, '梨园广场东侧'), (5180395778, '湖中道西段'),
        (1370819321, '湖中道中段'), (286073322, '落雁路口附近')],
    'dali-erhai': [
        (11359726254, '下龙龛湖岸'), (7638272566, '才村码头附近'),
        (8712242387, '海西廊道中段'), (10102821839, '北磻溪湖岸')],
    'xiamen-huandao': [
        (12303514556, '厦大白城附近'), (12303514587, '胡里山附近'),
        (1408154065, '环岛南路中段'), (12850256786, '黄厝浴场过街处'),
        (2857673773, '椰风寨站附近')],
    'guilin-yangshuo': [
        (12215313432, '凤鸣方向闸口内侧'), (12104243922, '蝴蝶泉附近'),
        (619155009, '工农桥北端'), (6946280928, '大榕树外围'),
        (1364118171, '月亮山外围岔口')],
    'chengdu-greenway': [
        (12022904147, '锦城湖星虹桥段'), (9010694098, '成昆同心桥'),
        (9137751533, '文昌望山桥'), (10069073082, '芙蓉园附近连接点'),
        (13096600558, '悦动彩林附近')],
    'suzhou-dongshan': [
        (3504228021, '湖湾路'), (3502730807, '莫厘峰环山路口'),
        (3502730990, '北岸分幅路以西'), (10108911182, '陆巷外围'),
        (9256460759, '杨湾村外岔口')],
}
# Keep each direction on the reviewed ways. The two local cycleways in Xiamen
# are independent traces; no transition across the median or via a footway.
XIAMEN = [
    ([1329802046, 653506329, 441651574], [node for node, _ in STUDIES['xiamen-huandao']]),
    ([106281071, 472075025, 1329802045], [2857673774, 12850256785, 659730489, 12303514579]),
    ([1319649931], [10949487550, 2398387582]),
    ([1498617710], [13723869289, 13723869291]),
]
CORRIDORS = {
    'wuhan': [122750347, 425879117, 122750327, 122750321, 122750346, 122750344, 881430755, 122750348],
    'dali': [1137265354, 817877088, 810787315, 1104030701, 1104030700, 810787316,
             810787309, 810787310, 810787317, 810787318, 941004554, 941004555,
             1175219030, 1175219029, 1512251046],
    'guilin': [48796586, 48796587, 610930679],
    'chengdu': [807602392, 807602387, 1039898388, 1039898389, 952043634, 952043632,
                1024675548, 1024675549, 952043631, 1039898384, 1039898385, 973587418,
                988590802, 988590801, 988590800, 988590797, 988590796, 988590793,
                1062321771, 952043628, 1099898776, 1112453686, 1112453685, 952043629,
                952043627, 952043626, 952043616],
    'suzhou': [343590980, 343437181, 1096746665, 1096746666, 343437183, 1096737628,
               1096737629, 343437188, 1104698613, 1104698614, 343437186, 1104698620,
               1104698621, 1104698623, 1104698624, 1104698626, 1104698627, 1104698629,
               1104698630, 1104698632, 1104698633, 1104698637, 1104698635, 1104698636,
               1104698642, 1104698643, 477529847, 343437185, 1104698612, 1104698611, 343437184],
}


def blocked(tags):
    if any(tags.get(k) not in (None, 'no') for k in ('barrier', 'ford', 'tunnel', 'motorroad', 'construction')):
        return True
    if any(k.endswith(':conditional') for k in tags):
        return True
    # More specific bicycle designation on the Erhai corridor overrides vehicle=no.
    access = tags.get('bicycle', tags.get('vehicle', tags.get('access')))
    return access not in (None, 'yes', 'designated', 'permissive')


def solve(snapshot, city, anchors):
    coords, graph, turns, _, _ = ROUTER['network'](snapshot)
    elements = snapshot['elements']
    ways = {e['id']: e for e in elements if e['type'] == 'way'}
    excluded = {e['id'] for e in elements if e['type'] == 'node' and blocked(e['tags'])}

    def trace(allowed, via, split=False):
        for way in allowed:
            tags = ways[way]['tags']
            if blocked(tags) or tags.get('highway') not in ('primary', 'secondary', 'tertiary', 'unclassified', 'cycleway', 'path'):
                raise ValueError((city, 'road restriction', way))
            if tags['highway'] == 'path' and tags.get('bicycle') != 'designated':
                raise ValueError((city, 'path without explicit cycling designation', way))
        edges = {k: [(j, m) for j, m in v if j not in excluded and m['way'] in allowed]
                 for k, v in graph.items() if k not in excluded}
        # A terminal on a one-way lane need not have an outgoing edge. Keep it
        # as an exact target instead of snapping it back to the previous node.
        ids = {i for a in allowed for i in ways[a]['nodes']} - excluded
        subgraph = {k: edges.get(k, []) for k in ids}
        by_point = {tuple(coords[k]): k for k in ids}
        if len(by_point) != len(ids) or not set(via) <= ids:
            raise ValueError((city, 'ambiguous or missing node'))
        request = via + via[-2::-1] if split else via
        points, segments, matched = ROUTER['route_path'](coords, subgraph, turns, [coords[i] for i in request])
        nodes = [by_point[tuple(p)] for p in points]
        way_ids = [s['way'] for s in segments]
        if matched != [coords[k] for k in request] or set(way_ids) != set(allowed):
            raise ValueError((city, 'unexpected ways or snapped anchor'))
        cuts = [0, nodes.index(via[-1]), len(segments)] if split else [0, len(segments)]
        return [{'nodes': nodes[i:j+1], 'points': points[i:j+1], 'ways': way_ids[i:j],
                 'km': round(sum(s['km'] for s in segments[i:j]), 7)}
                for i, j in zip(cuts, cuts[1:])]

    if city == 'xiamen':
        return [trace(ways_for_leg, via)[0] for ways_for_leg, via in XIAMEN]
    return trace(CORRIDORS[city], anchors, split=True)


def overview():
    """Show the whole Chengdu relation only as context, including unresolved tags."""
    with gzip.open(FOLDER / 'chengdu-13281065.json.gz') as f:
        es = json.load(f)['elements']
    nodes = {e['id']: [e['lon'], e['lat']] for e in es if e['type'] == 'node'}
    ways = {e['id']: e for e in es if e['type'] == 'way'}
    relation = next(e for e in es if e['type'] == 'relation' and e['id'] == 13281065)
    ends = Counter(i for w in ways.values() for i in [w['nodes'][0], w['nodes'][-1]])
    if {i for i, count in ends.items() if count != 2} != {10069073082, 10177890960}:
        raise ValueError('Review the Chengdu relation gap again')
    parts = []
    for member in relation['members']:
        way = ways[member['ref']]
        tags = way['tags']
        parts.append({'way': way['id'], 'points': [nodes[i] for i in way['nodes']],
                      'pending': bool(tags.get('construction') or tags.get('tunnel'))})
    return parts


def background(snapshot, legs):
    points = [p for leg in legs for p in leg['points']]
    x, y = zip(*points)
    west, south, east, north = min(x)-.006, min(y)-.006, max(x)+.006, max(y)+.006
    water_members = {m['ref'] for e in snapshot['elements'] if e['type'] == 'relation'
                     and e['tags'].get('natural') == 'water' for m in e['members'] if m['type'] == 'way'}
    roads, shores = [], []
    for e in snapshot['elements']:
        if e['type'] != 'way':
            continue
        t = e['tags']
        shore = e['id'] in water_members or t.get('natural') in ('water', 'coastline') or t.get('waterway') == 'river'
        if not shore and t.get('highway') not in ('primary','secondary','tertiary','residential','unclassified','cycleway'):
            continue
        # Keep original consecutive runs only, including each edge that exits
        # the frame. Never close a partial shore or join disjoint road fragments.
        part = []
        prev = None
        for i, point in enumerate(e['geometry']):
            p = [point['lon'], point['lat']]
            inside = west <= p[0] <= east and south <= p[1] <= north
            if inside and not part and prev:
                part.append(prev)
            if inside or part:
                part.append(p)
            if part and (not inside or i == len(e['geometry']) - 1):
                if len(part) > 1:
                    if shore:
                        shores.append(part)
                    else:
                        roads.append({'kind': t['highway'], 'points': part})
                part = []
            prev = p
    return {'roads': roads, 'shores': shores, 'water': []}


def build():
    studies = {}
    for region, names in STUDIES.items():
        city = region.split('-')[0]
        with gzip.open(FOLDER / (city + '-osm.json.gz')) as f:
            snapshot = json.load(f)
        legs = solve(snapshot, city, [i for i, _ in names])
        network = background(snapshot, legs)
        network['legs'] = legs
        cycleways = {e['id'] for e in snapshot['elements'] if e['type'] == 'way'
                     and e['tags'].get('highway') == 'cycleway'}
        network['cycleways'] = list(dict.fromkeys(way for leg in legs for way in leg['ways'] if way in cycleways))
        network['disconnected'] = city == 'xiamen'
        if city == 'chengdu':
            network['overview'] = overview()
        stops = [{'node': i, 'name': name, 'point': legs[0]['points'][legs[0]['nodes'].index(i)]} for i, name in names]
        studies[region + '-research'] = {'region': region, 'network': network, 'stops': stops}
        print(region, [leg['km'] for leg in legs], len(network['shores']), 'shore/river sections')
    update_geometry(ROOT, studies=studies)


if __name__ == '__main__':
    build()
