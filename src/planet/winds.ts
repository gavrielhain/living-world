import { metres, MH, MW } from './maps';
/** A thread of its own: opens a map, and works out what the winds do to it. */
/** What the winds do to a map: between 12 and 35 degrees the trade winds blow from the east and dry on their way over land; farther out the rain comes from the west and mountains stop it. */
/** The great sheets of ice 20 thousand years ago: middle (lon, lat), width and height in degrees, thickness in metres. Their shapes are rounded by hand. */
const SHEETS: [number, number, number, number, number][] = [[-88, 58, 34, 17, 3000], [-122, 57, 13, 10, 2000], [-45, 72, 22, 14, 3000], [22, 64, 22, 10, 2600], [-5, 57, 7, 4.5, 1200], [50, 76, 34, 7, 1800], [-73, -47, 3, 8, 1400]];
function weather(d: Uint8ClampedArray, frozen: boolean): Uint8Array {
  const ice = new Uint8Array(MW * MH); if (frozen) for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) { const lon = (x + 0.5) / 2 - 180, lat = 90 - (y + 0.5) / 2, i = y * MW + x; let t = 0; for (const [a, b, w, h, m] of SHEETS) { const u = (lon - a) / w, v = (lat - b) / h, turn = Math.atan2(v, u), r = (u * u + v * v) * (1 + 0.2 * Math.sin(turn * 3 + a) + 0.13 * Math.sin(turn * 7 + b) + 0.08 * Math.sin(turn * 13 + w)); if (r < 1) t = Math.max(t, m * Math.sqrt(1 - r)); } if (t > 0 && metres(d[i * 4]!) > -700) { ice[i] = 255; d[i * 4] = Math.round(128 + Math.sqrt(Math.min(6000, Math.max(0, metres(d[i * 4]!)) + t) / 6000) * 127); } }
  const o = new Uint8Array(MW * MH * 4), wet = new Float32Array(MW), far = new Float32Array(MW);
  for (let y = 0; y < MH; y++) {
    const lat = Math.abs(90 - (y + 0.5) / 2), c = Math.max(0.15, Math.cos((lat * Math.PI) / 180)), east = lat < 32 ? 1 : -1, band = Math.exp(-(((lat - 24) / 9.5) ** 2)), mid = Math.exp(-(((lat - 42) / 9) ** 2)); let air = 1;
    for (let k = -MW / 2; k < MW; k++) { const x = (((east > 0 ? -k : k) % MW) + MW) % MW, v = d[(y * MW + x) * 4]!; if (v < 128) air = Math.min(1, air + 0.09 / c); else air *= 1 - (0.011 + Math.max(0, v - 172) * 0.0011) * c; if (k >= 0) wet[x] = air; }
    if (lat > 26 && lat < 55) { air = 1; for (let k = MW + MW / 2; k >= 0; k--) { const x = k % MW, v = d[(y * MW + x) * 4]!; if (v < 128) air = Math.min(1, air + 0.09 / c); else air *= 1 - 0.021 * c; if (k < MW) wet[x] = Math.max(wet[x]!, air * 0.95); } } // summer rain on the eastern shores
    let s = 99; for (let k = -MW; k < MW; k++) { const x = (k + MW) % MW; s = d[(y * MW + x) * 4]! < 128 ? 0 : s + c; if (k >= 0) far[x] = s; } s = 99; for (let k = 2 * MW - 1; k >= 0; k--) { const x = k % MW; s = d[(y * MW + x) * 4]! < 128 ? 0 : s + c; if (k < MW) far[x] = Math.min(far[x]!, s); }
    for (let x = 0; x < MW; x++) { const i = (y * MW + x) * 4, dry = Math.max(0, Math.min(1, band * (1.18 - wet[x]! * 1.05) * 1.25 + mid * Math.max(0, 0.62 - wet[x]!) * 1.5 - Math.exp(-((lat / 9) ** 2)) * 0.5)); o[i] = d[i]!; o[i + 1] = Math.round(dry * 255); o[i + 2] = Math.min(255, Math.round(far[x]! * 4)); o[i + 3] = ice[y * MW + x]!; }
  }
  const g = new Float32Array(MW * MH); for (let r = 0; r < 2; r++) { for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) { let s = 0, n = 0; for (let j = -3; j <= 3; j++) { const yy = y + j; if (yy < 0 || yy >= MH) continue; s += o[(yy * MW + x) * 4 + 1]! + o[(yy * MW + ((x + j + MW) % MW)) * 4 + 1]!; n += 2; } g[y * MW + x] = s / n; } for (let i = 0; i < g.length; i++) o[i * 4 + 1] = Math.round(g[i]!); }
  return o;
}
self.onmessage = (e: MessageEvent<{ id: number; ma: number; bytes: Uint8Array<ArrayBuffer> }>) => {
  const { id, ma, bytes } = e.data;
  createImageBitmap(new Blob([bytes], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).then((m) => { const g = new OffscreenCanvas(MW, MH).getContext('2d', { willReadFrequently: true })!; g.drawImage(m, 0, 0); m.close(); const px = weather(g.getImageData(0, 0, MW, MH).data, ma > 0.015 && ma < 0.1); (self as unknown as { postMessage: (m: unknown, t: Transferable[]) => void }).postMessage({ id, ma, px }, [px.buffer]); }).catch((x: unknown) => self.postMessage({ id, ma, error: String(x) }));
};
