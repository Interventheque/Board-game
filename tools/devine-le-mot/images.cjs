// La carte d'accueil et l'icône de Devine le mot, avec le verre du jeu. Lancer depuis la racine, avec le site servi : node tools/devine-le-mot/images.cjs http://localhost:8123
const { chromium } = require('playwright'), { execFileSync } = require('node:child_process');
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  for (const [nom, W, H, tuiles] of [['carte', 1200, 900, [[90, 250, 1020, 400, '#2266cf', 'Pingouin', 220], [-60, 40, 560, 165, '#ffb01f', 'Oiseau', 92], [550, 40, 720, 165, '#e8352c', 'Glace !', 92], [-60, 695, 720, 165, '#1fa574', 'Noir et blanc', 92], [710, 695, 560, 165, '#8a4fd0', 'Froid', 92]]], ['icone', 512, 512, [[46, 46, 420, 420, '#2266cf', '?', 350]]]]) {
    await p.setViewportSize({ width: W, height: H }); await p.goto(`${process.argv[2]}/devine-le-mot/`);
    await p.evaluate(async ({ W, H, tuiles }) => {
      const { slab } = await import('/js/glass.js'); await document.fonts.load('800 90px "Alegreya Sans"');
      const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d'); g.fillStyle = '#1b232c'; g.fillRect(0, 0, W, H); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      for (const [x, y, w, h, teinte, mot, t] of tuiles) { const r = slab(w, h, teinte, Math.max(90, h * .36), { radius: Math.min(60, h * .18), spot: 0 }); g.drawImage(r.canvas, x - r.pad, y - r.pad); g.font = `800 ${t}px "Alegreya Sans"`; g.fillStyle = teinte === '#ffb01f' ? '#1b232c' : '#fff'; g.fillText(mot, x + w / 2, y + h / 2 + t * .33); }
      document.body.replaceChildren(c); c.style.cssText = 'position:fixed;left:0;top:0';
    }, { W, H, tuiles });
    await p.screenshot({ path: `devine-le-mot/img/${nom}.png` });
  }
  await b.close(); execFileSync('python3', ['-c', "from PIL import Image; import os; f='devine-le-mot/img/'; Image.open(f+'carte.png').convert('RGB').save(f+'carte.webp', quality=84); os.remove(f+'carte.png')"]);
})();
