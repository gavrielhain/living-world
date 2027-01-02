#!/usr/bin/env python3
"""Makes public/planet/maps.bin and public/planet/places.json.
   python3 tools/planet/bake.py <work folder>
   The work folder holds: d02/*.nc   the PALEOMAP PaleoDEMs, 0.2 degree (Scotese & Wright 2018, CC BY 4.0, doi 10.5281/zenodo.5460860)
                          cao/T.json static polygons of the cao2024 model at T million years (gws.gplates.org/reconstruct/static_polygons/?time=T&model=cao2024)
                          follow.json from follow.py
   maps.bin: u32 length of the head, the head (json: [[million years, offset, length, how sure 0..2], ...]), then WebP pictures of 720 x 360, one grey step per height.
   Height in a picture: 128 and more is land, sqrt scale to 6000 m; below is water, sqrt scale to 6500 m."""
import glob, io, json, re, struct, sys, os
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
W, H = 720, 360; work = sys.argv[1]; out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/planet'); os.makedirs(out, exist_ok=True)
def grey(a): return np.clip(np.round(np.where(a > 0, 128 + np.sqrt(np.clip(a, 0, 6000) / 6000) * 127, 127 - np.sqrt(np.clip(-a, 0, 6500) / 6500) * 127)), 0, 255).astype('uint8')
def dem(f):
    import netCDF4
    v = netCDF4.Dataset(f).variables; z = np.asarray(v['z'][:], float); lat = np.asarray(v['lat'][:]); lon = np.asarray(v['lon'][:]); z = z[::-1] if lat[0] < lat[-1] else z
    z = z[:, :-1] if z.shape[1] % 2 else z; z = np.roll(z, z.shape[1] // 2, 1) if lon[0] >= 0 else z
    return np.asarray(Image.fromarray(z.astype('float32')).resize((W, H), Image.BOX))
def noise(seed):
    """Soft hills on a ball: the same on the left edge as on the right one."""
    r = np.random.default_rng(seed); s = np.zeros((H, W))
    for k, a in ((6, 1), (12, .6), (24, .35), (48, .2), (96, .12)):
        g = r.random((k // 2 + 1, k)); s += a * nd.zoom(np.concatenate([g, g[:, :1]], 1), (H / (k // 2 + 1), (W + 1) / (k + 1)), order=3, mode='nearest')[:H, :W]
    s -= s.mean(); return s / s.std()
def key(f): return tuple(round(v, 1) for p in f['geometry']['coordinates'][0][:4] for v in p[:2])
STILL = set.intersection(*({key(f) for f in json.load(open(f'{work}/cao/{t}.json'))['features']} for t in (700, 1100, 1800)))
def crust(t):
    im = Image.new('L', (W, H)); d = ImageDraw.Draw(im)
    for f in json.load(open(f'{work}/cao/{t}.json'))['features']:
        g = f['geometry']
        if key(f) in STILL: continue  # the model does not know how this piece moved, and leaves it on one spot
        polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
        for p in polys:
            q = [((x + 180) * 2, (90 - y) * 2) for x, y in p[0]]
            if len(q) > 2: d.polygon(q, fill=255)
    return np.asarray(im) > 0
def inner(m):
    """How deep inside the crust, in degrees, on a ball."""
    w = np.concatenate([m, m, m], 1); w = nd.binary_closing(w, iterations=3); return nd.distance_transform_edt(w)[:, W:2 * W] / 2
FOL = json.load(open(work + '/follow.json')); ISLES = [FOL['at']['1800'][i] for i, n in enumerate(FOL['names']) if any(k in n for k in ('פילברה', 'דרום אפריקה', 'גרינלנד', 'צפון קנדה', 'אונטריו', 'דרום הודו', 'פינלנד', 'מערב אוסטרליה'))]
def isles():
    """Small lands of the first ages, around the oldest rocks that are known. Nobody knows where they really lay."""
    y, x = np.mgrid[0:H, 0:W]; lon, lat = np.radians(x / 2 - 180), np.radians(90 - y / 2); d = np.full((H, W), 99.)
    for a, b in ISLES:
        if abs(b) <= 90: a, b = np.radians(a), np.radians(b); d = np.minimum(d, np.degrees(np.arccos(np.clip(np.sin(lat) * np.sin(b) + np.cos(lat) * np.cos(b) * np.cos(lon - a), -1, 1))))
    return d
def old(t, shrink):
    d = inner(crust(t)) - shrink; d = np.maximum(d, 6.5 - shrink * .2 - isles()) if shrink else d; n = noise(7); m = noise(11); h = np.where(d > 0, np.minimum(d, 7 + n) + n * 1.3 - 2.2, -3)  # the crust of that time was low, and its edges lay under shallow sea
    land = np.where(h > 0, 40 + 75 * h + np.clip(m, 0, 3) * 480 * np.clip(h / 2, 0, 1), 0); sea = np.where(d > 0, -60 - 40 * np.clip(-h, 0, 4), -3200 - 500 * np.clip(-d, 0, 3)); return nd.gaussian_filter(np.where(h > 0, land, sea), .8, mode=('nearest', 'wrap'))
maps = []
for f in glob.glob(work + '/d02/*.nc'):
    t = float(re.search(r'_([\d.]+)Ma', f).group(1)); maps.append((t, grey(dem(f)), 2))
for t in [*range(550, 551), *range(600, 1001, 50), *range(1100, 1801, 100)]: maps.append((t, grey(old(t, 0)), 1))
for t, s in ((2100, 3), (2500, 5), (3000, 8.5), (3500, 11.5), (4000, 13.5)): maps.append((t, grey(old(1800, s)), 0))
maps.append((4500, grey(np.full((H, W), -2500.) + noise(5) * 300), 0))
today = next(f for f in glob.glob(work + '/d02/*.nc') if re.search(r'_0+(\.0)?Ma', f)); now = next(m[1] for m in maps if m[0] == 0); low = grey(dem(today) + 120)  # in the last ice age the sea stood about 120 m lower; the ice itself is laid on in src/planet/maps.ts
maps += [(.0117, now, 2), (.019, low, 1), (.03, low, 1), (.115, now, 1)]
maps.sort(key=lambda m: m[0]); head, body, at, done = [], b'', 0, {}
for t, v, sure in maps:
    if v.tobytes() in done: head.append([t, *done[v.tobytes()], sure]); continue
    b = io.BytesIO(); Image.fromarray(v).save(b, format='WEBP', quality=92, method=6); b = b.getvalue(); head.append([t, at, len(b), sure]); body += b; done[v.tobytes()] = (at, len(b)); at += len(b)
h = json.dumps(head, separators=(',', ':')).encode(); open(out + '/maps.bin', 'wb').write(struct.pack('<I', len(h)) + h + body); print(len(maps), 'maps', len(body) // 1024, 'KB')
j = json.load(open(work + '/follow.json')); ts = sorted(map(float, j['at'])); rows = []
for i, n in enumerate(j['names']):
    r = []
    for t in ts:
        x, y = j['at'][str(int(t))][i]; r += [None, None] if abs(y) > 90 else [round(x, 1), round(y, 1)]
    rows.append([n, r])
json.dump({'t': ts, 'p': rows}, open(out + '/places.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':')); print(os.path.getsize(out + '/places.json') // 1024, 'KB of places')
if len(sys.argv) > 2:
    o = Image.new('L', (W * 3, H * 4)); m = {t: v for t, v, _ in maps}
    for i, t in enumerate((250, 540, 550, 750, 1000, 1500, 1800, 2100, 2500, 3000, 3500, 4000)): o.paste(Image.fromarray(m[t]), (i % 3 * W, i // 3 * H))
    o.resize((W * 2, H * 8 // 3)).save(sys.argv[2])
