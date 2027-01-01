// The browser never zooms the page, in any game: no double tap, no pinch. Imports nothing; fullscreen.js and Conquête import it, so every page has it.
// The zoom of Conquête's own map (zoom.js) uses pointer events and is not concerned.
// The style alone is not enough: Jay's iPad still zoomed on the cards of the trains, where touch-action was already none.
// So the second of two quick touches is taken from Safari, and its click is given back to the game here.
const page = document.documentElement, QUICK = 450, NEAR = 60, STILL = 12;
page.appendChild(Object.assign(document.createElement('style'), { textContent: 'html { touch-action: pan-x pan-y; }' }));
for (const e of ['gesturestart', 'gesturechange']) document.addEventListener(e, e => e.preventDefault(), { passive: false });   // Safari's pinch
let down = null, last = null;
const apart = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
addEventListener('touchstart', e => {
  const t = e.changedTouches[0];
  // A touch the game refused gives no click. With a second finger it is no longer a tap.
  down = e.touches.length === 1 ? { x: t.clientX, y: t.clientY, refused: e.defaultPrevented } : null;
}, { passive: true });
addEventListener('touchcancel', () => { down = last = null; }, { passive: true });
addEventListener('touchend', e => {
  const t = e.changedTouches[0], d = down, up = { x: t.clientX, y: t.clientY, at: performance.now() }, before = last;
  down = null; last = d ? up : null;
  if (!d || !before || up.at - before.at > QUICK || apart(up, before) > NEAR || !e.cancelable) return;
  if (e.target.closest?.('input, textarea, select')) return;   // typing and sliders stay with the browser
  const refused = d.refused || e.defaultPrevented; e.preventDefault();
  if (refused || apart(up, d) > STILL) return;
  const el = document.elementFromPoint(up.x, up.y);
  if (el && !el.closest(':disabled')) el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, view: window, detail: 1, clientX: up.x, clientY: up.y }));
}, { passive: false });
