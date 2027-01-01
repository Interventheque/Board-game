// Le jeu hors ligne, du côté de la page. trains/sw.js garde une copie complète du jeu; ici, on la demande et on suit son état.
// etat : '' (pas encore su), 'copie' (en cours, part en %), 'pret' (complète et vérifiée) ou 'rate'.
export const copie = { etat: '', part: 0 };
let reg = null, dire = () => {}, voulu = false;
const changer = (etat, part = copie.part) => { if (copie.etat === etat && copie.part === part) return; Object.assign(copie, { etat, part }); if (etat === 'pret') try { localStorage.setItem('trains-pret', 'oui'); } catch {} dire(); };   // trains-pret : le menu de Conquête montre ce jeu même sans Internet
// Demande à la copie en service de se vérifier. Elle reprend ce qui manquerait.
const verifier = () => reg?.active?.postMessage({ t: 'verifier' });
export async function suivreCopie(change) {
  dire = change; const sw = navigator.serviceWorker; if (!sw) return;
  sw.addEventListener('message', ({ data: m }) => { if (m?.t === 'copie' && copie.etat !== 'pret') changer('copie', m.part); if (m?.t === 'pret') changer('pret', 100); if (m?.t === 'manque') changer('rate'); });
  // Une nouvelle version ne prend la place que si la page l'a demandé depuis l'accueil : jamais pendant une partie.
  sw.addEventListener('controllerchange', () => { if (voulu) location.reload(); });
  try {
    reg = await sw.register(new URL('../sw.js', import.meta.url), { scope: new URL('../', import.meta.url).pathname, updateViaCache: 'none' });
    const suivre = w => w?.addEventListener('statechange', () => { if (w.state === 'activated') verifier(); if (w.state === 'redundant' && !reg.active) changer('rate'); if (w.state === 'installed') suite(); });
    suivre(reg.installing); reg.addEventListener('updatefound', () => suivre(reg.installing)); if (reg.active) verifier(); else if (reg.installing) changer('copie', 0);
    suite(); addEventListener('online', () => { verifier(); reg.update().catch(() => {}); });
  } catch { changer('rate'); }
}
let libre = () => false, vu = 0;
const suite = () => { if (reg?.waiting && reg.active && libre()) { voulu = true; reg.waiting.postMessage({ t: 'prendre' }); } };
export function rafraichir(quand) { libre = quand; suite(); if (reg && navigator.onLine !== false && Date.now() - vu > 6e5) vu = Date.now(), reg.update().catch(() => {}); }
// Demande à l'appareil de ne pas effacer la copie et la partie quand il manque de place.
export async function garderStockage() { try { return await navigator.storage?.persist?.(); } catch { return false; } }
