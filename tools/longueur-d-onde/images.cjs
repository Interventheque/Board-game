// La carte d'accueil et l'icône de Longueur d'onde, avec le verre du jeu. Lancer depuis la racine, avec le site servi : node tools/longueur-d-onde/images.cjs http://localhost:8123
const { chromium } = require('playwright'), { execFileSync } = require('node:child_process');
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  await p.goto(`${process.argv[2]}/longueur-d-onde/`); await p.evaluate(() => document.fonts.load('800 90px "Alegreya Sans"'));
  for (const [nom, W, H, large, haut, mots] of [['carte', 1200, 900, 1040, 150, true], ['icone', 512, 512, 440, 125, false]]) {
    await p.setViewportSize({ width: W, height: H });
    await p.evaluate(async ({ large, haut, mots }) => {
      const { cadran } = await import('/longueur-d-onde/js/cadran.js');
      document.body.innerHTML = `<div style="position:fixed;inset:0;background:#1b232c"><div style="position:absolute;left:50%;top:${haut}px;width:${large}px;transform:translateX(-50%)">${cadran({ cible: mots ? 118 : 90, aiguille: mots ? 104 : 72, couleur: mots ? '#e8352c' : '#2266cf' })}</div></div>`;
      if (!mots) document.querySelectorAll('text').forEach(t => t.remove());
    }, { large, haut, mots });
    await p.screenshot({ path: `longueur-d-onde/img/${nom}.png` });
  }
  await b.close(); execFileSync('python3', ['-c', "from PIL import Image; import os; f='longueur-d-onde/img/'; Image.open(f+'carte.png').convert('RGB').save(f+'carte.webp', quality=84); os.remove(f+'carte.png')"]);
})();
