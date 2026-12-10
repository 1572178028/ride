"""Rebuild only the three reviewed Chaoshan rides from the retained OSM extracts."""
import gzip
import json
import runpy
import xml.etree.ElementTree as ET
from pathlib import Path

from lib.geometry import update_geometry

ROOT = Path(__file__).resolve().parents[1]
EVIDENCE = ROOT / 'research/chaoshan-expansion-20261210'
ROUTING = runpy.run_path(str(ROOT / 'scripts/build-verified-maps.py'))
SPECS = [
    ('shantou', 'shantou-nanbin-road',
     [5547927691, 5063665380, 9880969005, 9533371205, 5518695466, 7934720862, 5547927691],
     {519262166, 383102308, 1034914235, 1034914237, 1034914238, 850518453, 575056779, 579812875},
     [7599243, 9589024]),
    ('chaozhou', 'chaozhou-hanjiang-east-road',
     [10604317553, 12813321393, 5969404698, 6010362019, 8891491432,
      6010362019, 5969404698, 12813321393, 10604317553],
     {824053638, 383084251, 1424708886, 637557562, 961185495}, [53367]),
    ('jieyang', 'jieyang-rongjiang-road',
     [12161178388, 12153479431, 12152892287, 12153818659, 12154583536, 12161178388],
     {1313001933, 1051188257, 1313042576, 1313134047, 292892904, 443379047,
      1466270370, 1466270372}, [14030351]),
]
ROAD_TYPES = {'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street'}
DENIED = {'no', 'private', 'customers', 'residents', 'destination', 'delivery', 'permit',
          'agricultural', 'forestry', 'use_sidepath', 'dismount'}


def blocked(tags):
    return (any(tags.get(key) in DENIED for key in ('access', 'vehicle', 'bicycle')) or
            any(tags.get(key) not in (None, 'no') for key in ('barrier', 'ford', 'tunnel', 'motorroad')) or
            any(key.endswith(':conditional') for key in tags))


def water_area(relation_id):
    """Join complete OSM water members by role and refuse missing or open rings."""
    with gzip.open(EVIDENCE / f'water-{relation_id}.osm.xml.gz', 'rb') as file:
        root = ET.parse(file).getroot()
    nodes = {node.get('id'): {'lon': float(node.get('lon')), 'lat': float(node.get('lat'))}
             for node in root.findall('node')}
    ways = {way.get('id'): way.findall('nd') for way in root.findall('way')}
    relation = root.find(f'relation[@id="{relation_id}"]')
    members = []
    for member in relation.findall('member'):
        role = member.get('role')
        if member.get('type') != 'way' or role not in ('outer', 'inner'):
            raise ValueError(f'{relation_id}: unsupported water member')
        geometry = [nodes[node.get('ref')] for node in ways[member.get('ref')]]
        members.append({'type': 'way', 'role': role, 'geometry': geometry})
    rings = []
    for role in ('outer', 'inner'):
        edges = sum(len(member['geometry']) - 1 for member in members if member['role'] == role)
        joined = ROUTING['regional'].joined_rings(members, role)
        if (role == 'outer' and not joined or any(ring[0] != ring[-1] for ring in joined) or
                sum(len(ring) - 1 for ring in joined) != edges):
            raise ValueError(f'{relation_id}: incomplete {role} water ring')
        rings.extend(joined)
    return {'source': relation_id, 'rings': rings}


def build(city, route_id, anchor_ids, reviewed_ways, relations):
    with gzip.open(EVIDENCE / f'{city}-osm.json.gz', 'rt') as file:
        snapshot = json.load(file)
    coordinates, graph, turns, roads, water = ROUTING['network'](snapshot)
    tags = {element['id']: element['tags'] for element in snapshot['elements'] if element['type'] == 'way'}
    for way_id in reviewed_ways:
        if tags[way_id].get('highway') not in ROAD_TYPES or blocked(tags[way_id]):
            raise ValueError(f'{route_id}: way {way_id} fails the public road gate')
    blocked_nodes = {element['id'] for element in snapshot['elements']
                     if element['type'] == 'node' and blocked(element['tags'])}
    graph = {node: [(target, edge) for target, edge in edges
                    if target not in blocked_nodes and edge['way'] in reviewed_ways]
             for node, edges in graph.items() if node not in blocked_nodes}
    graph = {node: edges for node, edges in graph.items() if edges}
    requested = [coordinates[node] for node in anchor_ids]
    path, segments, anchors = ROUTING['route_path'](coordinates, graph, turns, requested)
    way_ids = list(dict.fromkeys(edge['way'] for edge in segments))
    if anchors != requested or set(way_ids) != reviewed_ways or path[0] != path[-1]:
        raise ValueError(f'{route_id}: reviewed geometry no longer reproduces')
    plan = {
        'distance': round(sum(edge['km'] for edge in segments), 1),
        'cyclewayKm': 0,
        'anchors': anchors, 'segments': segments, 'wayIds': way_ids,
        'anchorNodeIds': anchor_ids, 'coordinateSystem': 'WGS84',
        'snapshot': f'chaoshan-expansion-20261210/{city}',
        'checked': snapshot['source']['checked'], 'geometrySource': snapshot['source']['url'],
    }
    bounds = [(min(p[axis] for p in path) - .005, max(p[axis] for p in path) + .005)
              for axis in (0, 1)]

    def near(points):
        return all(min(p[axis] for p in points) <= hi and max(p[axis] for p in points) >= lo
                   for axis, (lo, hi) in enumerate(bounds))

    basemap = {
        'roads': [road for road in roads if near(road['points'])],
        'water': [ring for ring in water if near(ring)],
        'waterAreas': [water_area(relation) for relation in relations],
    }
    return basemap, path, plan


if __name__ == '__main__':
    maps, paths, plans = {}, {}, {}
    for item in SPECS:
        region, route_id = item[:2]
        maps[region], paths[route_id], plans[route_id] = build(*item)
        print(route_id, plans[route_id]['distance'], 'km', len(paths[route_id]), 'nodes')
    update_geometry(ROOT, maps=maps, paths=paths, plans=plans)
