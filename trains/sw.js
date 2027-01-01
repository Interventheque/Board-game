// La copie du jeu sur l'appareil, pour jouer en solo sans Internet. Elle ne s'occupe que de /trains/ et de ses propres caches (trains-…).
// La liste vient de tools/trains-horsligne.mjs : à relancer après chaque changement d'un fichier du jeu. npm test le vérifie.
// Chaque fichier a son empreinte : une copie contient donc une seule version du jeu, au complet, ou elle n'entre pas en service.
/* liste */
const FICHIERS = {
 "../js/fullscreen.js": "7ad8dc6e432f8101",
 "../js/music.js": "1a5368a91a6e77a4",
 "../js/no-zoom.js": "5820b84cfc924ad4",
 "../js/qr.js": "6e10fa8451a5ce80",
 "../js/volume.js": "95939fc2b6644697",
 "css/trains.css": "ff7a48d257b745e2",
 "fonts/alegreya-sans-500.woff2": "dedb7e4dce28b07c",
 "fonts/alegreya-sans-700.woff2": "1a2f3006ecc70434",
 "fonts/alegreya-sans-800.woff2": "0edde0f55307d85e",
 "fonts/alegreya-sans-900.woff2": "0ad97159f77daca9",
 "fonts/josefin-sans-700.woff2": "0adbe9fafb1aa81b",
 "img/carte-bleu.webp": "092482fa6214a169",
 "img/carte-brun.webp": "9303c12200daeea4",
 "img/carte-dos-trajet.webp": "b8430c635078367f",
 "img/carte-dos.webp": "c488aa338de8115f",
 "img/carte-jaune.webp": "537116ac3269293b",
 "img/carte-locomotive.webp": "51ac23674f93dfaa",
 "img/carte-mauve.webp": "cfc6a38cb7a0605a",
 "img/carte-orange.webp": "1e61d582e016e7e2",
 "img/carte-rose.webp": "9935a11e6f8eeb3a",
 "img/carte-turquoise.webp": "3ead15dab0dcaf7e",
 "img/carte-vert.webp": "f7a4dd8d0200d6fc",
 "img/fond.webp": "61660dd0b5bec114",
 "img/icone.png": "fa497a2470448b28",
 "img/locos.webp": "2360ccc2e4af7419",
 "img/mini.webp": "cd236375c5885b24",
 "img/trains-0-0.webp": "5bdf4ee3c6ceacfc",
 "img/trains-0-1.webp": "31747490833b9902",
 "img/trains-0-2.webp": "7b0fa29ed68c533f",
 "img/trains-0-3.webp": "57e538e18706db2a",
 "img/trains-1-0.webp": "58cb82e9f653d8c0",
 "img/trains-1-1.webp": "102fa6d19fdada4d",
 "img/trains-1-2.webp": "838e30ba0ae875a8",
 "img/trains-1-3.webp": "0e21d03dc8bb3548",
 "img/trains-2-0.webp": "23954a0fc0e04709",
 "img/trains-2-1.webp": "baf427341325cf31",
 "img/trains-2-2.webp": "2a18b06400283a59",
 "img/trains-2-3.webp": "f2dd7ba911236e1f",
 "img/trains-3-0.webp": "cdb28caba7b44804",
 "img/trains-3-1.webp": "b3881c760ba0cb71",
 "img/trains-3-2.webp": "d1dc152699ad3ec4",
 "img/trains-3-3.webp": "134f656bd0a1f88b",
 "img/wagon-bleu.webp": "ba160668b74c54a2",
 "img/wagon-brun.webp": "08fd6300eeded187",
 "img/wagon-jaune.webp": "3a594ee5a31870ee",
 "img/wagon-locomotive.webp": "5674c92cd4e2507c",
 "img/wagon-mauve.webp": "bc8dbc4f1162784a",
 "img/wagon-orange.webp": "17c0dd2300f4b7b9",
 "img/wagon-rose.webp": "39eeef27b34c8f6e",
 "img/wagon-turquoise.webp": "9a923710fa2519cd",
 "img/wagon-vert.webp": "cc8757f1900c6684",
 "./": "2383b702c812d832",
 "js/aide.js": "5777d93b1ab59c6d",
 "js/anciens.js": "a72c19b37c59883d",
 "js/app.js": "c3368b4448be2673",
 "js/billets.js": "987ab2f3e8f0b7bc",
 "js/dessins.js": "a3e936b94a27b47a",
 "js/enregistres.js": "8087661b59ed72f6",
 "js/guide.js": "0fce6785fc9a1dc3",
 "js/horsligne.js": "09cc80140cc39544",
 "js/inclinaison.js": "53e39cabcb87de38",
 "js/liaison.js": "71932a95d725708e",
 "js/local.js": "a1ed57862132e983",
 "js/nouvelles.js": "4bb38903d8276772",
 "js/parcours.js": "5795614323f4f307",
 "js/plateau.js": "07528a163a1d3ecb",
 "js/regles.js": "218145ffb421da26",
 "js/reseau.js": "13426aded82ccd1c",
 "js/robots.js": "36ef9506392d0e44",
 "js/salle.js": "0a878a409668e355",
 "js/solo.js": "af13064ff78b56a1",
 "js/sons.js": "d5769837030b6c06",
 "js/table.js": "d12c26abfa8fa998",
 "js/teinte.js": "008585ae8bf6e5e5",
 "js/telephone.js": "7203902c29f59888",
 "js/trace.js": "083ebd3949ddb6a3",
 "js/wagons.js": "cf6059d72e9582fd",
 "manifest.json": "860ee2d9a4afbce9"
};
const VERSION = 'ce9e12625cd399c8';
/* fin */
const NOM = 'trains-' + VERSION, RACINE = new URL('./', self.location.href), ICI = RACINE.href, adresse = f => new URL(f, RACINE).href, CONNUS = new Set(Object.keys(FICHIERS).map(adresse));
const empreinte = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].slice(0, 8).map(x => x.toString(16).padStart(2, '0')).join('');
const dire = async m => { for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage(m); };

async function copier() {
  const cache = await caches.open(NOM), autres = (await caches.keys()).filter(n => n.startsWith('trains-') && n !== NOM), liste = Object.entries(FICHIERS); let faits = 0;
  const un = async ([f, e]) => {
    const u = adresse(f); if (await cache.match(u)) return;
    // Un fichier qui n'a pas changé vient de la copie précédente.
    for (const n of autres) { const r = await (await caches.open(n)).match(u), b = r && await r.arrayBuffer(); if (b && await empreinte(b) === e) return cache.put(u, new Response(b, { headers: r.headers })); }
    const r = await fetch(u, { cache: 'reload' }), b = r.ok && await r.arrayBuffer(); if (!b || f !== './' && await empreinte(b) !== e) throw new Error('fichier ' + f);
    await cache.put(u, new Response(b, { headers: { 'content-type': r.headers.get('content-type') ?? '' } }));
  };
  const suite = liste[Symbol.iterator](), ouvrier = async () => { for (const x of suite) { await un(x); dire({ t: 'copie', part: Math.floor(++faits / liste.length * 100) }); } };
  await Promise.all([1, 2, 3, 4, 5, 6].map(ouvrier));
}
self.addEventListener('install', e => e.waitUntil(copier()));
self.addEventListener('activate', e => e.waitUntil((async () => { for (const n of await caches.keys()) if (n.startsWith('trains-') && n !== NOM) await caches.delete(n); await self.clients.claim(); })()));
self.addEventListener('message', e => {
  if (e.data?.t === 'prendre') return self.skipWaiting();
  if (e.data?.t === 'verifier') e.waitUntil(copier().then(() => dire({ t: 'pret', version: VERSION }), () => dire({ t: 'manque' })));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== RACINE.origin) return;
  const page = e.request.mode === 'navigate' && [ICI, ICI + 'index.html'].includes(u.origin + u.pathname), cle = page ? ICI : u.origin + u.pathname;
  if (!page && (e.request.mode === 'navigate' || !CONNUS.has(cle))) return;   // le serveur de jeu et le reste du site passent tout droit
  e.respondWith(caches.open(NOM).then(c => c.match(cle)).then(r => r ?? fetch(e.request)));
});
