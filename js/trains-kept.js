// The home page also keeps the trains on the device. They have a service worker of their own, trains/sw.js:
// here it is only installed, exactly as trains/js/horsligne.js does, and asked whether its copy is whole.
// It serves trains/ alone, and its next version takes over only when no page of the trains is open.
export async function keepTrains(changed) {
  const sw = navigator.serviceWorker; let state = 'loading', reg = null;
  const set = (s, part = 0) => { state = s; changed(s, part); };
  const note = yes => { try { yes ? localStorage.setItem('trains-pret', 'oui') : localStorage.removeItem('trains-pret'); } catch {} };
  const check = () => reg?.active?.postMessage({ t: 'verifier' });
  sw.addEventListener('message', ({ data: m }) => {
    if (m?.t === 'copie' && state !== 'ready') set('loading', m.part / 100);
    if (m?.t === 'pret') { note(true); set('ready'); }
    if (m?.t === 'manque') { note(false); set('failed'); }
  });
  const start = async () => {
    if (state !== 'ready') set('loading');
    try {
      reg = await sw.register(new URL('../trains/sw.js', import.meta.url), { scope: new URL('../trains/', import.meta.url).pathname, updateViaCache: 'none' });
      const w = reg.installing ?? reg.waiting;
      if (reg.active) { check(); reg.update().catch(() => {}); }   // a newer version is kept too, the old one stays until it is whole
      else w?.addEventListener('statechange', () => { if (w.state === 'activated') check(); if (w.state === 'redundant') set('failed'); });
    } catch { if (state !== 'ready') set('failed'); }
  };
  addEventListener('online', start);
  await start();
}
