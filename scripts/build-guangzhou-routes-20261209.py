"""Rebuild only the reviewed Guangzhou rides from retained OSM map extracts."""
import gzip
import json
import runpy
import xml.etree.ElementTree as ET
from pathlib import Path

from lib.geometry import update_geometry

ROOT = Path(__file__).resolve().parents[1]
ROUTING = runpy.run_path(str(ROOT / 'scripts/build-verified-maps.py'))
SPECS = [
    {
        'snapshot': 'guangzhou-bio-20261209', 'region': 'guangzhou-bio-island',
        'id': 'guangzhou-bio-island-road',
        'ways': {467939443, 1350862363, 468753289, 211118189, 118425134,
                 1350862371, 976615091, 468753422, 467772312, 1350862373,
                 1350862367, 1350862365, 118337852, 1350862376, 1351446486, 1351446487},
        'nodes': [4625119353, 4632248930, 4632250789, 4625133397, 4625119353],
    },
    {
        'snapshot': 'guangzhou-university-20261209', 'region': 'guangzhou-university',
        'id': 'guangzhou-university-outer-road',
        'ways': {1037278808, 1008770130, 1322773452, 1322773453, 472679926,
                 824220785, 1363859109, 1363859123, 1363859122},
        'nodes': [12270797910, 9555513494, 7695480030, 12628618928, 12628648034,
                  12628618928, 7695480030, 9555513494, 12270797910],
    },
    {
        'snapshot': 'guangzhou-haiou-20261209', 'region': 'guangzhou-haiou',
        'id': 'guangzhou-haiou-road',
        'ways': {1463927801, 683460349, 1561012123},
        'nodes': [8507167496, 6401582458, 8507167496],
    },
]
DENIED = {'no', 'private', 'customers', 'residents', 'destination', 'delivery', 'permit',
          'agricultural', 'forestry', 'use_sidepath'}
DENIED_HIGHWAYS = {'motorway', 'motorway_link', 'trunk', 'trunk_link', 'steps',
                   'construction', 'proposed', 'path', 'footway', 'pedestrian', 'track', 'service'}


def water_area(relation_id):
    """Retain the full outer and inner rings; fail rather than close missing shorelines."""
    file = ROOT / 'research' / 'guangzhou-expansion-20261209' / f'water-relation-{relation_id}.osm.xml.gz'
    with gzip.open(file, 'rb') as f:
        root = ET.parse(f).getroot()
    nodes = {int(e.get('id')): e for e in root.findall('node')}
    ways = {int(e.get('id')): e for e in root.findall('way')}
    relation = next(e for e in root.findall('relation') if int(e.get('id')) == relation_id)
    members = []
    for member in relation.findall('member'):
        if member.get('type') != 'way' or member.get('role') not in ('outer', 'inner'):
            raise ValueError(f'{relation_id}: unsupported water relation member')
        way = ways[int(member.get('ref'))]
        geometry = []
        for nd in way.findall('nd'):
            node = nodes[int(nd.get('ref'))]
            geometry.append({'lon': float(node.get('lon')), 'lat': float(node.get('lat'))})
        members.append({'type': 'way', 'role': member.get('role'), 'geometry': geometry})
    rings = []
    for role in ('outer', 'inner'):
        joined = ROUTING['regional'].joined_rings(members, role)
        expected_edges = sum(len(m['geometry']) - 1 for m in members if m['role'] == role)
        if not joined or sum(len(ring) - 1 for ring in joined) != expected_edges:
            raise ValueError(f'{relation_id}: incomplete {role} water ring')
        if any(ring[0] != ring[-1] for ring in joined):
            raise ValueError(f'{relation_id}: unclosed {role} water ring')
        rings.extend(joined)
    return {'source': relation_id, 'rings': rings}


def build(spec):
    with gzip.open(ROOT / 'research' / (spec['snapshot'] + '-osm.json.gz'), 'rt') as f:
        data = json.load(f)
    coords, graph, restrictions, roads, water = ROUTING['network'](data)
    ways = {e['id']: e for e in data['elements'] if e['type'] == 'way'}
    nodes = {e['id']: e for e in data['elements'] if e['type'] == 'node'}
    for way_id in spec['ways']:
        tags = ways[way_id]['tags']
        if (tags.get('highway') in DENIED_HIGHWAYS or tags.get('tunnel') or
                tags.get('motorroad') == 'yes' or tags.get('ford') or
                any(tags.get(key) in DENIED for key in ('access', 'vehicle', 'bicycle')) or
                any(key.endswith(':conditional') for key in tags)):
            raise ValueError(f'{spec["id"]}: disallowed way {way_id}: {tags}')
    blocked = {node_id for node_id, e in nodes.items()
               if (e['tags'].get('barrier') or e['tags'].get('ford') or
                   any(e['tags'].get(k) in DENIED for k in ('access', 'vehicle', 'bicycle')))}
    graph = {node: [(target, edge) for target, edge in edges
                    if edge['way'] in spec['ways'] and node not in blocked and target not in blocked]
             for node, edges in graph.items()}
    graph = {node: edges for node, edges in graph.items() if edges}
    requested = [coords[node] for node in spec['nodes']]
    path, segments, anchors = ROUTING['route_path'](coords, graph, restrictions, requested)
    way_ids = list(dict.fromkeys(segment['way'] for segment in segments))
    if anchors != requested or set(way_ids) != spec['ways'] or path[0] != path[-1]:
        raise ValueError(f'{spec["id"]}: reviewed geometry no longer reproduces')
    plan = {
        'distance': round(sum(edge['km'] for edge in segments), 1),
        'cyclewayKm': round(sum(edge['km'] for edge in segments if edge['kind'] == 'cycleway'), 2),
        'anchors': anchors, 'segments': segments, 'wayIds': way_ids,
        'anchorNodeIds': spec['nodes'], 'coordinateSystem': 'WGS84',
        'snapshot': spec['snapshot'], 'checked': data['source']['checked'],
        'geometrySource': data['source']['url'],
    }
    bounds = [(min(p[axis] for p in path) - .004, max(p[axis] for p in path) + .004)
              for axis in (0, 1)]
    near = lambda points: any(all(lo <= coordinate <= hi for coordinate, (lo, hi) in zip(point, bounds))
                              for point in points)
    relations = ([11671625] if spec['region'] == 'guangzhou-haiou' else
                 [254018, 65090, 6900827] if spec['region'] == 'guangzhou-university' else [254018])
    basemap = {'roads': [road for road in roads if near(road['points'])],
               'water': [ring for ring in water if near(ring)],
               'waterAreas': [water_area(relation) for relation in relations]}
    update_geometry(ROOT, maps={spec['region']: basemap}, paths={spec['id']: path},
                    plans={spec['id']: plan})
    print(spec['id'], plan['distance'], 'km', len(path), 'nodes', flush=True)


if __name__ == '__main__':
    for item in SPECS:
        build(item)
