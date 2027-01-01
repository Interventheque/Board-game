// Keeps the game on the device, to play without Internet. The work is done by sw.js,
// which tools/offline/build.mjs writes before each deployment; without it, nothing happens here.
const WORKER = new URL('../sw.js', import.meta.url), HERE = ['localhost', '127.0.0.1'].includes(location.hostname);
let state = '', part = 0, changed = () => {};
const set = (s, p = 0) => { if (s !== state || p !== part) { state = s; part = p; changed(); } };
export const status = () => state;
export const line = (s = state, p = part) => s === 'ready' ? '✓ Prêt à jouer hors ligne'
  : s === 'loading' ? `Préparation du jeu hors ligne : ${Math.round(p * 100)} %. Laissez le jeu ouvert.`
  : s === 'failed' ? 'Le jeu hors ligne n’est pas encore prêt. Rouvrez le jeu avec Internet.' : '';

function ready() { set('ready'); navigator.storage?.persist?.().catch(() => {}); }   // asks the browser not to clear the copy
export async function init(onChange) {
  changed = onChange;
  // While the game is being written on a computer, a kept copy would hide the changes. ?hors-ligne tries it there.
  if (!('serviceWorker' in navigator) || HERE && !location.search.includes('hors-ligne')) return;
  navigator.serviceWorker.addEventListener('message', e => { if (e.data?.conquete === 'progress' && state !== 'ready') set('loading', e.data.part); if (e.data?.conquete === 'kept') ready(); if (e.data?.conquete === 'failed') set('failed'); });
  try {
    // A browser may have cleared the files and left the worker: it checks that all are there, and fetches the missing ones.
    const old = await navigator.serviceWorker.getRegistration(WORKER);
    old?.active?.postMessage({ conquete: 'keep' });
    const reg = await navigator.serviceWorker.register(WORKER);   // also looks for a newer version, which may take long on a bad network
    if (reg.active) return;
    const w = reg.installing ?? reg.waiting; if (!w) return;
    if (state !== 'loading') set('loading');
    w.addEventListener('statechange', () => w.state === 'redundant' && set('failed'));
  } catch { if (state === 'loading') set('failed'); }   // no sw.js, as on GitHub Pages
}
