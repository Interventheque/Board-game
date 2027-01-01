// Dragging with a finger, a pencil or a mouse. One pointer at a time; the others are ignored, as in a moving car.
// pick(e): what is under the finger, or null to leave the touch alone.  move(thing, x, y, e): called once it has really moved.
// drop(thing, x, y, moved, e): moved is false for a simple touch.  cancel(thing): the system took the touch away.
// Elements that can be dragged need `touch-action: none` in the style sheet.
export const LIFT = { touch: 64, pen: 24, mouse: 0 };   // how far above the finger to draw the thing, so that it stays visible
export function drag(root, { pick, move, drop, cancel = () => {}, slack = 8 }) {
  let now = null;
  // The page itself must not move. (Leaving Safari's full screen by sliding down cannot be prevented: see fullscreen.js.)
  root.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  const end = () => { const d = now; now = null; return d; };
  root.addEventListener('pointerdown', e => {
    if (now || e.button > 0) return;
    const thing = pick(e); if (thing == null) return;
    now = { thing, id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
    try { root.setPointerCapture(e.pointerId); } catch {}
  });
  root.addEventListener('pointermove', e => {
    if (e.pointerId !== now?.id) return;
    if (!now.moved && Math.hypot(e.clientX - now.x, e.clientY - now.y) < slack) return;
    now.moved = true; move(now.thing, e.clientX, e.clientY, e);
  });
  root.addEventListener('pointerup', e => { if (e.pointerId === now?.id) { const d = end(); drop(d.thing, e.clientX, e.clientY, d.moved, e); } });
  root.addEventListener('pointercancel', e => { if (e.pointerId === now?.id) cancel(end().thing); });
}
