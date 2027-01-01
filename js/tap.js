// Buttons that always answer a finger or an Apple Pencil. Imports nothing.
// Safari gives no click when the touch moved a little and the page refused that movement (a Pencil always moves a little),
// nor when something else already touches the screen, such as the palm or another player's finger.
// So the click is given here at the end of the touch, and Safari's own one is refused. Mouse and keyboard are not concerned.
//   taps(root, slip)   slip: how far, in pixels, the touch may end from where it began. Small where the finger also scrolls.
export function taps(root, slip = 40) {
  root.addEventListener('touchstart', e => {
    for (const t of e.changedTouches) {
      const b = t.target.closest?.('button'); if (!b || !root.contains(b)) continue;
      const { identifier: id, clientX: x, clientY: y } = t, stop = new AbortController(), mine = f => e => { const u = [...e.changedTouches].find(u => u.identifier === id); if (u) { stop.abort(); f(e, u); } };
      // On the button itself: its touch goes on even if the button leaves the page.
      b.addEventListener('touchend', mine((e, u) => { if (e.cancelable) e.preventDefault(); if (Math.hypot(u.clientX - x, u.clientY - y) <= slip) b.click(); }), { signal: stop.signal, passive: false });
      b.addEventListener('touchcancel', mine(() => {}), { signal: stop.signal });
    }
  }, { passive: true });
}
