"""Retain unmodified public OSM relation/full responses for Guangzhou waters."""
import gzip
import hashlib
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
for relation in (254018, 11671625, 65090, 6900827):
    target = HERE / f'water-relation-{relation}.osm.xml.gz'
    url = f'https://www.openstreetmap.org/api/0.6/relation/{relation}/full'
    if target.exists():
        raw = gzip.decompress(target.read_bytes())
    else:
        request = urllib.request.Request(url, headers={'User-Agent': 'RideAtlas-Guangzhou-Research/1.0'})
        with urllib.request.urlopen(request, timeout=90) as response:
            raw = response.read()
        target.write_bytes(gzip.compress(raw, mtime=0))
    print(relation, len(raw), hashlib.sha256(raw).hexdigest(), url, flush=True)
