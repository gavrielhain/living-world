import type { Director } from './director';

/** One finger drags, two fingers zoom, a quick touch taps, a double touch comes closer. */
export function attachInput(canvas: HTMLElement, unit: number, d: Director, onTap: (x: number, y: number) => void): void {
  const fingers = new Map<number, { x: number; y: number }>();
  let gap = 0, moved = 0, downAt = 0, lastTap = 0, lastX = 0, lastY = 0, lastMove = 0, pinched = false, timer = 0;
  const at = (e: PointerEvent | WheelEvent): { x: number; y: number } => ({ x: e.clientX / unit, y: e.clientY / unit });
  const spread = (): number => { const [a, b] = [...fingers.values()]; return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; };
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, at(e));
    d.touching = true;
    if (fingers.size === 1) { moved = 0; downAt = e.timeStamp; pinched = false; lastMove = e.timeStamp; d.drag(0, 0, 0.016); }
    if (fingers.size === 2) { gap = spread(); pinched = true; }
  });
  canvas.addEventListener('pointermove', (e) => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    const p = at(e);
    const dx = p.x - f.x, dy = p.y - f.y;
    fingers.set(e.pointerId, p);
    if (fingers.size === 1) {
      moved += Math.hypot(dx, dy);
      if (moved > 5 && !pinched) d.drag(dx, dy, Math.max(0.004, (e.timeStamp - lastMove) / 1000));
      lastMove = e.timeStamp;
    } else {
      const g = spread();
      if (gap > 0 && g > 0) d.pinch(Math.log2(g / gap) * 0.85);
      gap = g;
      if (d.view.z < 2.5) d.drag(dx / 2, dy / 2, 0);
    }
  });
  const up = (e: PointerEvent): void => {
    if (!fingers.delete(e.pointerId)) return;
    gap = spread();
    if (fingers.size) return;
    d.touching = false;
    if (pinched) { d.settle(); return; }
    if (e.type === 'pointercancel') return;
    if (e.timeStamp - lastMove > 90) d.drag(0, 0, 0.016); // held still: no coasting
    if (moved > 5 || e.timeStamp - downAt > 450) return;
    const p = at(e);
    clearTimeout(timer);
    if (e.timeStamp - lastTap < 300 && Math.hypot(p.x - lastX, p.y - lastY) < 24) {
      lastTap = 0;
      d.zoomTo(Math.floor(d.goal + 1.001));
      return;
    }
    lastTap = e.timeStamp;
    lastX = p.x;
    lastY = p.y;
    timer = window.setTimeout(() => onTap(p.x, p.y), 260);
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  let wheel = 0;
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); d.pinch(-e.deltaY * 0.0016); clearTimeout(wheel); wheel = window.setTimeout(() => d.settle(), 250); }, { passive: false });
}
