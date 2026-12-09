"""Fetch small official OSM map API extracts and retain source XML + normalized snapshot.

Map API provides complete node lists for intersecting ways, not necessarily complete
members for every relation. This script keeps all returned restrictions and nodes;
unresolved relation members must be reviewed separately before selecting a route.
"""
import gzip
import json
import sys
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent
BOXES = {
    'bio': ['113.352,23.055,113.389,23.087'],
    # The initial 0.035×0.033 degree request returned HTTP 400 (node limit).
    # Smaller cells cover the centre lake and the western public-road corridor.
    'university': ['113.355,23.040,113.373,23.055',
                   '113.373,23.040,113.391,23.055',
                   '113.391,23.040,113.409,23.055',
                   '113.355,23.055,113.373,23.070',
                   '113.373,23.055,113.391,23.070',
                   '113.391,23.055,113.409,23.070',
                   '113.350,23.030,113.370,23.040',
                   '113.370,23.030,113.390,23.040',
                   '113.390,23.030,113.410,23.040',
                   '113.409,23.035,113.425,23.050',
                   '113.409,23.050,113.425,23.065',
                   '113.390,23.070,113.410,23.080',
                   '113.370,23.070,113.390,23.080',
                   '113.350,23.065,113.370,23.075'],
    'haiou': ['113.500,22.950,113.548,22.990',
              '113.500,22.915,113.548,22.950'],
}


def tags(element):
    return {child.get('k'): child.get('v') for child in element.findall('tag')}


def fetch(group):
    merged = {}
    urls = []
    for index, box in enumerate(BOXES[group], 1):
        url = 'https://www.openstreetmap.org/api/0.6/map?bbox=' + box
        urls.append(url)
        raw_file = HERE / f'{group}-{index}.osm.xml.gz'
        if raw_file.exists():
            raw = gzip.decompress(raw_file.read_bytes())
        else:
            req = urllib.request.Request(url, headers={'User-Agent': 'RideAtlas-Guangzhou-Research/1.0'})
            with urllib.request.urlopen(req, timeout=90) as response:
                raw = response.read()
            # Raw public map API response for reproducibility; stored compressed.
            raw_file.write_bytes(gzip.compress(raw, mtime=0))
        document = ET.fromstring(raw)
        for element in document:
            if element.tag in ('node', 'way', 'relation'):
                merged[(element.tag, int(element.get('id')))] = element
        print(group, box, len(raw), len(merged), flush=True)
    nodes = {key[1]: value for key, value in merged.items() if key[0] == 'node'}
    elements = []
    for (kind, ident), element in merged.items():
        item = {'type': kind, 'id': ident, 'tags': tags(element)}
        if kind == 'node':
            item.update(lat=float(element.get('lat')), lon=float(element.get('lon')))
        elif kind == 'way':
            ids = [int(n.get('ref')) for n in element.findall('nd')]
            if any(n not in nodes for n in ids):
                raise ValueError(f'{group} way {ident} has missing nodes')
            item['nodes'] = ids
            item['geometry'] = [{'lat': float(nodes[n].get('lat')), 'lon': float(nodes[n].get('lon'))} for n in ids]
        else:
            item['members'] = [{'type': m.get('type'), 'ref': int(m.get('ref')), 'role': m.get('role', '')}
                               for m in element.findall('member')]
        elements.append(item)
    data = {'source': {'url': urls[0], 'urls': urls, 'checked': '2026-12-09',
                       'retrieved': datetime.now().astimezone().isoformat(timespec='seconds'),
                       'coordinateSystem': 'WGS84', 'license': 'ODbL; © OpenStreetMap contributors'},
            'elements': elements}
    out = ROOT / 'research' / f'guangzhou-{group}-20261209-osm.json.gz'
    out.write_bytes(gzip.compress(json.dumps(data, ensure_ascii=False, separators=(',', ':')).encode(), mtime=0))
    print(out, len(elements), flush=True)


if __name__ == '__main__':
    for name in sys.argv[1:] or BOXES:
        fetch(name)
