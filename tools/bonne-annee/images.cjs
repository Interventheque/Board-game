// La carte d'accueil et l'icône de La bonne année, avec le verre du jeu. Lancer depuis la racine, avec le site servi : node tools/bonne-annee/images.cjs http://localhost:8123
const { chromium } = require('playwright'), { execFileSync } = require('node:child_process');
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  for (const [nom, W, H, L, h, ecart, tuiles] of [['carte', 1200, 900, 250, 360, 26, '1969'], ['icone', 512, 512, 196, 196, 20, '1969']]) {
    await p.setViewportSize({ width: W, height: H }); await p.goto(`${process.argv[2]}/bonne-annee/`);
    await p.evaluate(async ({ W, H, L, h, ecart, tuiles }) => {
      const { slab } = await import('/js/glass.js'); await document.fonts.load('800 90px "Alegreya Sans"');
      const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d'); g.fillStyle = '#1b232c'; g.fillRect(0, 0, W, H); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      const large = W > H, n = large ? 4 : 2, r = 4 / n, x0 = (W - n * L - (n - 1) * ecart) / 2, y0 = (H - r * h - (r - 1) * ecart) / 2;
      [...tuiles].forEach((t, i) => { const s = slab(L, h, ['#e8352c', '#2266cf', '#ffb01f', '#1fa574'][i], 110, { radius: 30, spot: 0 }), x = x0 + (i % n) * (L + ecart), y = y0 + Math.floor(i / n) * (h + ecart); g.drawImage(s.canvas, x - s.pad, y - s.pad); g.font = `800 ${large ? 320 : 190}px "Alegreya Sans"`; g.fillStyle = i === 2 ? '#1b232c' : '#fff'; const m = g.measureText(t); g.fillText(t, x + L / 2, y + h / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); });
      document.body.replaceChildren(c); c.style.cssText = 'position:fixed;left:0;top:0';
    }, { W, H, L, h, ecart, tuiles });
    await p.screenshot({ path: `bonne-annee/img/${nom}.png` });
  }
  await b.close(); execFileSync('python3', ['-c', "from PIL import Image; import os; f='bonne-annee/img/'; Image.open(f+'carte.png').convert('RGB').save(f+'carte.webp', quality=84); os.remove(f+'carte.png')"]);
})();
