// La carte d'accueil et l'icône de L’imposteur, avec le verre du jeu. Lancer depuis la racine, avec le site servi : node tools/imposteur/images.cjs http://localhost:8123
const { chromium } = require('playwright'), { execFileSync } = require('node:child_process');
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  for (const [nom, W, H, tuiles] of [['carte', 1200, 900, [[60, 60, 525, 375, '#e8352c', 'Café', 170], [615, 60, 525, 375, '#2266cf', 'Café', 170], [60, 465, 525, 375, '#ffb01f', 'Thé', 190], [615, 465, 525, 375, '#1fa574', 'Café', 170]]], ['icone', 512, 512, [[40, 40, 208, 208, '#2266cf', '', 1], [264, 40, 208, 208, '#2266cf', '', 1], [40, 264, 208, 208, '#2266cf', '', 1], [264, 264, 208, 208, '#e8352c', '?', 180]]]]) {
    await p.setViewportSize({ width: W, height: H }); await p.goto(`${process.argv[2]}/imposteur/`);
    await p.evaluate(async ({ W, H, tuiles }) => {
      const { slab } = await import('/js/glass.js'); await document.fonts.load('800 90px "Alegreya Sans"');
      const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d'); g.fillStyle = '#1b232c'; g.fillRect(0, 0, W, H); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      for (const [x, y, w, h, teinte, mot, t] of tuiles) { const r = slab(w, h, teinte, Math.max(90, h * .36), { radius: Math.min(60, h * .18), spot: 0 }); g.drawImage(r.canvas, x - r.pad, y - r.pad); g.font = `800 ${t}px "Alegreya Sans"`; g.fillStyle = teinte === '#ffb01f' ? '#1b232c' : '#fff'; g.fillText(mot, x + w / 2, y + h / 2 + t * .33); }
      document.body.replaceChildren(c); c.style.cssText = 'position:fixed;left:0;top:0';
    }, { W, H, tuiles });
    await p.screenshot({ path: `imposteur/img/${nom}.png` });
  }
  await b.close(); execFileSync('python3', ['-c', "from PIL import Image; import os; f='imposteur/img/'; Image.open(f+'carte.png').convert('RGB').save(f+'carte.webp', quality=84); os.remove(f+'carte.png')"]);
})();
