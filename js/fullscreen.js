// Full screen, for every game. Also brings no-zoom.js, which every page needs.
// On an iPad, a quick slide of the finger downward leaves it, and a page cannot prevent that (bugs.webkit.org/show_bug.cgi?id=264215; not from the
// Home Screen icon). So when it happens under a finger that was moving a thing of the game, the next touch fills the screen again. Three ways to use it:
//   BUTTON       ready-made HTML. Any button with data-full is shown only when it is of use, and works by itself.
//   offered()    should a button be offered? Yes when the browser can fill the screen with a page and it is not filled yet
//                (so not from the Home Screen icon, nor where only videos may fill the screen).
//   enter()      fills the screen. Call it from a touch: browsers refuse otherwise.   onChange(f): f() runs when the answer of offered() may have changed.
import './no-zoom.js';
const page = document.documentElement, ask = page.requestFullscreen ?? page.webkitRequestFullscreen, allowed = document.fullscreenEnabled ?? document.webkitFullscreenEnabled ?? false;
export const PATH = 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5';   // in a square of 24
export const ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${PATH}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
export const BUTTON = `<button type="button" data-full aria-label="Plein écran" title="Plein écran">${ICON}</button>`;
const filled = () => !!(document.fullscreenElement ?? document.webkitFullscreenElement) || navigator.standalone === true || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
export const offered = () => !!ask && allowed && !filled();
export function enter() { try { ask.call(page)?.catch?.(() => {}); } catch {} }
const listeners = [() => page.classList.toggle('can-fill', offered())];
export function onChange(f) { listeners.push(f); }
const changed = () => listeners.forEach(f => f());
for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, changed);
document.addEventListener('click', e => { if (e.target.closest?.('[data-full]')) enter(); });
let busy = null, lost = false;   // busy: the time of the last touch on a thing that is dragged
const dragged = t => { for (let e = t; e instanceof Element; e = e.parentElement) if (getComputedStyle(e).touchAction === 'none') return true; return false; };
document.addEventListener('touchstart', e => { busy = dragged(e.target) ? Infinity : null; }, { capture: true, passive: true });
for (const e of ['touchend', 'touchcancel']) document.addEventListener(e, () => { if (busy) busy = performance.now(); if (e === 'touchend' && lost) { lost = false; if (offered()) enter(); } }, { capture: true, passive: true });
listeners.push(() => { lost = offered() && busy !== null && performance.now() - busy < 900; });
page.appendChild(Object.assign(document.createElement('style'), { textContent: 'html:not(.can-fill) [data-full] { display: none !important; }' }));
changed();
