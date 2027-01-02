#!/usr/bin/env python3
"""Asks the GPlates web service (gws.gplates.org) where the ground of every place in places.txt lay in the past.
   python3 tools/planet/follow.py <work folder>   ->  <work folder>/follow.json
   Model paleomap (Scotese 2016), the same as the height maps, up to 540 million years; cao2024 (Cao and others 2024) before that."""
import json, sys, urllib.request, os
from concurrent.futures import ThreadPoolExecutor
here = os.path.dirname(os.path.abspath(__file__)); P = [l.split(' ', 2) for l in open(here + '/places.txt', encoding='utf8') if l.strip() and l[0] != '#']
pts = ','.join(f'{a},{b}' for a, b, _ in P)
def ask(t, model):
    for _ in range(4):
        try:
            r = urllib.request.Request(f'https://gws.gplates.org/reconstruct/reconstruct_points/?points={pts}&time={t}&model={model}'); return t, json.load(urllib.request.urlopen(r, timeout=40))['coordinates']
        except Exception as e: err = e
    raise err
jobs = [(t, 'paleomap') for t in range(0, 541, 10)] + [(t, 'cao2024') for t in [550, *range(600, 1001, 50), *range(1100, 1801, 100)]]
with ThreadPoolExecutor(6) as x: out = dict(x.map(lambda j: ask(*j), jobs))
json.dump({'names': [n.strip() for *_, n in P], 'at': {str(k): v for k, v in sorted(out.items())}}, open(sys.argv[1] + '/follow.json', 'w'), ensure_ascii=False)
