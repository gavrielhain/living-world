import { Container } from 'pixi.js';
import type { RenderTexture } from 'pixi.js';
import { GEO_FRAG, PLANET_FRAG } from './glsl';
import { dataTexture, Pass, type Gpu } from './gpu';
import { toDir } from '../sim/grid';
import { MAP_H, MAP_W, type Spot } from '../sim/terrain';
import type { Air } from '../sim/world';

export interface PlanetCam { lat: number; lon: number; r: number; morph: number; cx: number; cy: number }

/** Screen -> planet. Same formula as the shader; null means open space. */
export function pick(cam: PlanetCam, x: number, y: number): { lat: number; lon: number } | null {
  const px = (x - cam.cx) / cam.r, py = -(y - cam.cy) / cam.r;
  const rho = Math.hypot(px, py);
  const k = Math.max(1 - cam.morph, 0.0001);
  const rim = cam.morph > 0.995 ? Math.PI : Math.sin(Math.min(Math.PI / 2, Math.PI * k)) / k;
  if (rho >= rim) return null;
  const c = cam.morph > 0.995 ? rho : Math.asin(Math.min(1, rho * k)) / k;
  if (rho < 1e-6) return { lat: cam.lat, lon: cam.lon };
  const sl = Math.sin(cam.lat), cl = Math.cos(cam.lat);
  const lat = Math.asin(Math.max(-1, Math.min(1, Math.cos(c) * sl + (Math.sin(c) * cl * py) / rho)));
  const lon = cam.lon + Math.atan2((px / rho) * Math.sin(c), cl * Math.cos(c) - (sl * Math.sin(c) * py) / rho);
  return { lat, lon: wrapLon(lon) };
}
/** Planet -> screen, null when hidden behind the ball. */
export function project(cam: PlanetCam, lat: number, lon: number): [number, number] | null {
  const dl = lon - cam.lon;
  const sl = Math.sin(cam.lat), cl = Math.cos(cam.lat);
  const cosc = sl * Math.sin(lat) + cl * Math.cos(lat) * Math.cos(dl);
  const c = Math.acos(Math.max(-1, Math.min(1, cosc)));
  const k = Math.max(1 - cam.morph, 0.0001);
  if (c * k > Math.PI / 2) return null;
  const rho = cam.morph > 0.995 ? c : Math.sin(c * k) / k;
  const x = Math.cos(lat) * Math.sin(dl), y = cl * Math.sin(lat) - sl * Math.cos(lat) * Math.cos(dl);
  const l = Math.hypot(x, y) || 1;
  return [cam.cx + (x / l) * rho * cam.r, cam.cy - (y / l) * rho * cam.r];
}
export const wrapLon = (l: number): number => {
  l = (l + Math.PI) % (Math.PI * 2);
  return (l < 0 ? l + Math.PI * 2 : l) - Math.PI;
};

export class PlanetView {
  private readonly geoStage = new Container();
  private readonly stage = new Container();
  private readonly geo: Pass;
  private readonly paint: Pass;
  private readonly geoTarget: RenderTexture;
  private readonly heightSrc;
  private readonly climate = new Uint8Array(256 * 128 * 4);
  private readonly climateSrc;
  private readonly center = new Float32Array(2);
  private readonly sun = new Float32Array(3);
  private readonly sunView = new Float32Array(3);
  private readonly air = new Float32Array(4);
  private readonly sky: number; // every age of a planet has other clouds
  private readonly spots = new Float32Array(56 * 4);

  constructor(private readonly gpu: Gpu, height: Int16Array, volcanoes: Spot[], vents: Spot[], w: number, h: number) {
    const px = new Uint8Array(MAP_W * MAP_H * 4);
    for (let i = 0; i < height.length; i++) {
      const v = Math.max(1, Math.min(65534, (height[i]! + 8192) * 4));
      px[i * 4] = v >> 8;
      px[i * 4 + 1] = v & 255;
      px[i * 4 + 3] = 255;
    }
    // every planet has its own weather
    let sky = 0;
    for (let i = 0; i < height.length; i += 997) sky = (sky * 31 + height[i]! + 9000) % 9973;
    this.sky = sky = (sky / 9973) * 60;
    this.heightSrc = dataTexture(px, MAP_W, MAP_H);
    this.climateSrc = dataTexture(this.climate, 256, 128);
    this.geoTarget = gpu.target(w, h);
    let n = 0;
    for (const v of volcanoes.slice(0, 30)) this.spots.set([...toDir(v.lat, v.lon), v.power], n++ * 4);
    for (const v of vents.slice(0, 26)) this.spots.set([...toDir(v.lat, v.lon), -v.power], n++ * 4);
    const shared = () => ({
      uView: { value: new Float32Array([w, h]), type: 'vec2<f32>' as const }, uCenter: { value: this.center, type: 'vec2<f32>' as const }, uR: { value: 100, type: 'f32' as const }, uMorph: { value: 0, type: 'f32' as const },
      uLat: { value: 0, type: 'f32' as const }, uLon: { value: 0, type: 'f32' as const }, uTime: { value: 0, type: 'f32' as const },
    });
    this.geo = new Pass('geo', GEO_FRAG, shared(), { uHeight: this.heightSrc });
    this.paint = new Pass('planet', PLANET_FRAG, {
      ...shared(), uSunDir: { value: this.sun, type: 'vec3<f32>' }, uAir: { value: this.air, type: 'vec4<f32>' }, uSpots: { value: this.spots, type: 'vec4<f32>', size: 56 }, uClouds: { value: 1, type: 'f32' }, uSky: { value: sky, type: 'f32' }, uSunView: { value: this.sunView, type: 'vec3<f32>' },
    }, { uGeo: this.geoTarget.source, uClimate: this.climateSrc });
    this.geoStage.addChild(this.geo.mesh);
    this.stage.addChild(this.paint.mesh);
  }
  climateNow(): Uint8Array { return this.climate.slice(); }
  setClimate(map: Uint8Array): void {
    this.climate.set(map);
    this.climateSrc.update();
  }
  render(target: RenderTexture, cam: PlanetCam, time: number, sun: [number, number, number], air: Air, clouds: boolean, age = 0): void {
    this.center.set([cam.cx, cam.cy]);
    this.sun.set(sun);
    const sl = Math.sin(cam.lat), cl = Math.cos(cam.lat), so = Math.sin(cam.lon), co = Math.cos(cam.lon);
    this.sunView.set([sun[0] * co - sun[2] * so, -sun[0] * sl * so + sun[1] * cl - sun[2] * sl * co, sun[0] * cl * so + sun[1] * sl + sun[2] * cl * co]);
    this.air.set([air.haze, air.oxygen, air.iron, 1]);
    const u = { uR: cam.r, uMorph: cam.morph, uLat: cam.lat, uLon: cam.lon, uTime: time };
    Object.assign(this.geo.u, u);
    Object.assign(this.paint.u, u, { uClouds: clouds ? 1 : 0, uSky: this.sky + age * 0.0043 });
    this.gpu.draw(this.geoStage, this.geoTarget);
    this.gpu.draw(this.stage, target);
  }
  destroy(): void {
    this.geoStage.destroy({ children: true });
    this.stage.destroy({ children: true });
    this.geoTarget.destroy(true);
    this.heightSrc.destroy();
    this.climateSrc.destroy();
  }
}

/** Sun direction in planet space. In the space view the sun stays upper-left while the planet turns under it. */
export function sunDirection(tick: number, dayOfYear: number, tilt: number): { dir: [number, number, number]; lon: number } {
  const lon = -((tick % 1440) / 1440) * Math.PI * 2;
  const dec = tilt * Math.sin((dayOfYear / 365) * Math.PI * 2);
  return { dir: toDir(dec, lon), lon: wrapLon(lon) };
}
