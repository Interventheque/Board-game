// La carte d'accueil et l'icône de Longueur d'onde, avec le verre du jeu. Lancer depuis la racine, avec le site servi : node tools/longueur-d-onde/images.cjs http://localhost:8123
const { chromium } = require('playwright'), { execFileSync } = require('node:child_process');
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  for (const [nom, W, H, C, haut, lignes, x0, cible, aiguille, mots] of [['carte', 1200, 900, 100, 290, 4, 0, 5, 4, true], ['icone', 512, 512, 84, 88, 4, 46, 2, 1, false]]) {
    await p.setViewportSize({ width: W, height: H }); await p.goto(`${process.argv[2]}/longueur-d-onde/`);
    await p.evaluate(async a => {
      const { W, H, C, haut, lignes, x0, cible, aiguille, mots } = a, { board, piece, slab } = await import('/js/glass.js'); await document.fonts.load('800 90px "Alegreya Sans"');
      const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d'); g.fillStyle = '#1b232c'; g.fillRect(0, 0, W, H); g.textAlign = 'center';
      const n = mots ? 12 : 5, M = 10, f = board(n, C, M); g.drawImage(f, 0, 0, f.width, lignes * C + M, x0 - M, haut - M, f.width, lignes * C + M); g.fillStyle = '#28323d'; g.fillRect(x0 - M, haut + lignes * C, f.width, M);
      for (let k = -2; k <= 2; k++) { const v = [4, 3, 2][Math.abs(k)], r = piece(Array.from({ length: lignes }, (_, y) => [0, y]), { 4: '#1fa574', 3: '#ffb01f', 2: '#f0742a' }[v], C), x = x0 + (cible + k) * C; g.drawImage(r.canvas, x - r.pad, haut - r.pad); if (mots) { g.font = '800 66px "Alegreya Sans"'; g.fillStyle = '#fff'; g.shadowColor = '#0008'; g.shadowBlur = 6; g.fillText(v, x + C / 2, haut + lignes * C / 2 + 22); g.shadowColor = 'transparent'; } }
      const w = Math.round(C * .36), h = lignes * C + 80, r = slab(w, h, mots ? '#e8352c' : '#2266cf', 76, { radius: w * .45, lift: .3, spot: 0 }); g.drawImage(r.canvas, x0 + Math.round((aiguille + .5) * C - w / 2) - r.pad, haut - 40 - r.pad);
      if (mots) for (const [x, l, t, mot] of [[70, 400, '#2266cf', 'Froid'], [730, 400, '#e8352c', 'Chaud']]) { const s = slab(l, 150, t, 90, { radius: 27, spot: 0 }); g.drawImage(s.canvas, x - s.pad, 75 - s.pad); g.font = '800 92px "Alegreya Sans"'; g.fillStyle = '#fff'; g.fillText(mot, x + l / 2, 180); }
      document.body.replaceChildren(c); c.style.cssText = 'position:fixed;left:0;top:0';
    }, { W, H, C, haut, lignes, x0, cible, aiguille, mots });
    await p.screenshot({ path: `longueur-d-onde/img/${nom}.png` });
  }
  await b.close(); execFileSync('python3', ['-c', "from PIL import Image; import os; f='longueur-d-onde/img/'; Image.open(f+'carte.png').convert('RGB').save(f+'carte.webp', quality=84); os.remove(f+'carte.png')"]);
})();
