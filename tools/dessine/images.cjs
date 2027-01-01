// Dessine une scène dans le vrai jeu, puis en tire la carte de l'accueil et l'icône : node tools/dessine/images.cjs ADRESSE DOSSIER
// (un serveur de fichiers à la racine du dépôt, playwright). carte.webp est ensuite une photo de carte.html, et icone.png un carré du dessin dans un cadre.
const { chromium } = require('playwright');
const [, , adresse, dossier] = process.argv, rond = (x, y, a, b = a, de = 0, n = 40, tour = 1) => Array.from({ length: n + 1 }, (_, i) => { const t = de + i / n * 2 * Math.PI * tour; return [x + a * Math.cos(t), y + b * Math.sin(t)]; });
const N = '#1b232c', S = [
  ['#45b8ea', 28, [[40, 600], [200, 585], [420, 604], [640, 588], [820, 602]]], ['#45b8ea', 14, [[60, 645], [200, 632], [330, 648], [480, 634]]], ['#2160d0', 7, [[500, 655], [620, 642], [760, 654]]],
  ['#e0322b', 28, [[226, 470], [634, 470], [620, 492], [238, 492], [250, 514], [608, 514], [597, 534], [262, 534], [274, 554], [586, 554]]], [N, 7, [[190, 450], [668, 450], [600, 575], [262, 575], [190, 450]]],
  [N, 7, [[425, 450], [425, 105]]], ['#f7c81e', 14, [[457, 408], [457, 190], [474, 215], [474, 408], [492, 408], [492, 246], [510, 276], [510, 408], [528, 408], [528, 306], [546, 334], [546, 408], [564, 408], [564, 364], [585, 396], [585, 408]]], [N, 7, [[440, 425], [625, 425], [440, 130], [440, 425]]], [N, 7, [[410, 425], [265, 425], [410, 185], [410, 425]]],
  ['#f07f1f', 14, rond(700, 145, 52, 52, 0, 40, 1.1)], ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => ['#f07f1f', 14, [[700 + 78 * Math.cos(i * .785), 145 + 78 * Math.sin(i * .785)], [700 + 104 * Math.cos(i * .785), 145 + 104 * Math.sin(i * .785)]]]),
  ['#7b8794', 7, [[90, 200], [115, 180], [135, 205], [158, 180], [185, 198]]], ['#7b8794', 7, [[200, 140], [220, 125], [236, 144], [255, 125], [276, 138]]],
];
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1180, height: 820 }, deviceScaleFactor: 2 }), fautes = []; p.on('pageerror', e => fautes.push(e.message)); p.on('console', m => m.type() === 'error' && fautes.push(m.text()));
  await p.goto(`${adresse}/dessine/`); await p.evaluate(async () => { const { MOTS } = await import('/dessine/js/mots.js'); localStorage.setItem('dessine-et-devine', JSON.stringify({ vus: MOTS.facile.filter(m => m !== 'bateau') })); }); await p.reload(); await p.screenshot({ path: `${dossier}/menu.png` }); await p.click('[data-do=jouer]'); await p.screenshot({ path: `${dossier}/passe.png` }); await p.click('[data-do=voir]'); await p.screenshot({ path: `${dossier}/mot.png` }); await p.click('[data-do=dessiner]');
  const r = await p.locator('#toile').boundingBox(), x0 = r.x + 30, y0 = r.y + 30;
  for (const [c, t, pts] of S) { await p.click(`[data-encre="${c}"]`); await p.click(`[data-taille="${t}"]`); await p.mouse.move(x0 + pts[0][0], y0 + pts[0][1]); await p.mouse.down(); for (const [x, y] of pts.slice(1)) await p.mouse.move(x0 + x, y0 + y, { steps: 6 }); await p.mouse.up(); }
  await p.screenshot({ path: `${dossier}/partie.png` }); await p.locator('#toile').evaluate(c => c.toDataURL()).then(u => require('fs').writeFileSync(`${dossier}/dessin.png`, Buffer.from(u.split(',')[1], 'base64')));
  await p.click('#trouve'); await p.screenshot({ path: `${dossier}/trouve.png` }); await p.click('[data-do=qui]'); await p.screenshot({ path: `${dossier}/resultat.png` }); console.log('fautes', fautes); await b.close();
})();
