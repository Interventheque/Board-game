// Les tirs : départ du coup, obus, plouf, explosion, naufrage, et les feux qui restent. Tout est dessiné sur une toile par-dessus la mer.
// Les places sont en pixels de la toile. tirer() rend une promesse, tenue quand l'obus arrive ; le reste continue tout seul.
const IMAGES = ['feu0', 'feu1', 'feu2', 'fumee', 'embrun', 'avion'], VENT = [.55, -.85], TAU = Math.PI * 2;
const entre = (a, b) => a + Math.random() * (b - a), doux = t => 1 - (1 - t) ** 3;
export function effets(toile, dossier = 'img/', son = () => {}) {
  const g = toile.getContext('2d'), img = {}; let gens = [], feux = [], tourne = 0, avant = 0, k = 1, L = 0, H = 0;
  const pret = Promise.all(IMAGES.map(n => { const i = img[n] = new Image(); i.src = `${dossier}${n}.webp`; return i.decode().catch(() => {}); }));
  const ombre = document.createElement('canvas');   // l'ombre de l'avion, sur l'eau
  pret.then(() => { if (!img.avion.width) return; ombre.width = ombre.height = 150; const o = ombre.getContext('2d'); o.drawImage(img.avion, 0, 0, 150, 150); o.globalCompositeOperation = 'source-in'; o.fillStyle = '#001522'; o.fillRect(0, 0, 150, 150); reveiller(); });
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function tailler() { k = Math.min(2, devicePixelRatio || 1); L = toile.clientWidth; H = toile.clientHeight; toile.width = L * k; toile.height = H * k; reveiller(); }

  // Une chose qui vit « vie » secondes après « dans » secondes ; dessine(t de 0 à 1, âge en secondes). Les plans hauts passent par-dessus.
  const ajoute = (plan, vie, dessine, dans = 0) => { gens.push({ plan, vie, dessine, age: -dans }); reveiller(); };
  const pose = (i, x, y, taille, angle, a) => { if (a <= 0 || !i?.width) return; g.globalAlpha = Math.min(1, a); g.translate(x, y); g.rotate(angle); g.drawImage(i, -taille / 2, -taille / 2, taille, taille); g.rotate(-angle); g.translate(-x, -y); };
  const bouffee = (nom, plan, x, y, de, a, { vie = 1, fort = 1, vx = 0, vy = 0, dans = 0, entree = .12 } = {}) => { const r = entre(0, TAU), vr = entre(-.5, .5); ajoute(plan, vie, (t, s) => pose(img[nom], x + vx * s, y + vy * s, de + (a - de) * doux(t), r + vr * s, fort * Math.min(1, t / entree) * (1 - t) ** .8), dans); };
  const anneau = (x, y, r0, r1, vie, large, couleur, dans = 0) => ajoute(1, vie, t => { g.globalAlpha = (1 - t) ** 1.5 * .8; g.strokeStyle = couleur; g.lineWidth = Math.max(.5, large * (1 - t)); g.beginPath(); g.arc(x, y, r0 + (r1 - r0) * doux(t), 0, TAU); g.stroke(); }, dans);
  const lueur = (x, y, r, vie, couleur, dans = 0) => ajoute(7, vie, t => { const c = g.createRadialGradient(x, y, 0, x, y, r); c.addColorStop(0, `rgba(${couleur},1)`); c.addColorStop(.3, `rgba(${couleur},.55)`); c.addColorStop(1, `rgba(${couleur},0)`); g.globalAlpha = (1 - t) ** 1.6; g.globalCompositeOperation = 'lighter'; g.fillStyle = c; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.globalCompositeOperation = 'source-over'; }, dans);
  // Des gouttes ou des éclats lancés en l'air : vus du ciel, ils grossissent en montant puis retombent.
  const jet = (x, y, u, nombre, portee, couleurs, vie, plan, dans = 0) => { const P = Array.from({ length: nombre }, () => ({ a: entre(0, TAU), d: entre(.25, 1) ** .8 * portee * u, r: entre(.015, .05) * u, v: entre(.6, 1), c: couleurs[Math.floor(Math.random() * couleurs.length)] }));
    ajoute(plan, vie, t => { for (const p of P) { const q = Math.min(1, t / p.v); if (q >= 1) continue; const d = p.d * (1 - (1 - q) ** 1.7), h = Math.sin(Math.PI * q), X = x + Math.cos(p.a) * d, Y = y + Math.sin(p.a) * d, c = Math.cos(p.a), s = Math.sin(p.a), long = p.r * (.4 + 1.6 * (1 - q));
      g.globalAlpha = Math.min(1, (1 - q) * 2.5); g.strokeStyle = p.c; g.lineWidth = p.r * (.55 + .7 * h); g.lineCap = 'round'; g.beginPath(); g.moveTo(X - c * long, Y - s * long); g.lineTo(X + c * long * .4, Y + s * long * .4); g.stroke(); } }, dans); };

  function depart(x, y, a, u) { son('canon'); const c = Math.cos(a), s = Math.sin(a); lueur(x, y, u * 1.1, .22, '255,205,120'); bouffee('feu0', 5, x + c * u * .2, y + s * u * .2, u * .2, u * .75, { vie: .28, vx: c * u, vy: s * u });
    for (let i = 0; i < 4; i++) bouffee('fumee', 4, x + c * u * .15 * i, y + s * u * .15 * i, u * .2, u * entre(.7, 1.1), { vie: entre(.9, 1.5), fort: .45, vx: c * u * entre(.3, .9) + VENT[0] * u * .2, vy: s * u * entre(.3, .9) + VENT[1] * u * .2 }); }
  // L'obus monte vers nous puis retombe : il grossit au milieu du trajet, et son ombre s'éloigne de lui.
  function obus(de, a, u, duree) { const dx = a.x - de.x, dy = a.y - de.y, r = Math.atan2(dy, dx), traine = [];
    ajoute(8, duree, t => { const h = Math.sin(Math.PI * t), x = de.x + dx * t, y = de.y + dy * t, T = u * (.16 + .2 * h);
      g.globalAlpha = .35; g.fillStyle = '#001522'; g.beginPath(); g.ellipse(x + h * u * .55, y + h * u * .75, T * .9, T * .36, r, 0, TAU); g.fill();
      traine.push([x, y, T]); if (traine.length > 14) traine.shift(); traine.forEach(([X, Y, w], i) => { g.globalAlpha = (i / traine.length) ** 2 * .6; g.fillStyle = i > 9 ? '#ffd9a0' : '#e9eef2'; g.beginPath(); g.arc(X, Y, w * .32 * (i / traine.length), 0, TAU); g.fill(); });
      g.globalAlpha = 1; g.translate(x, y); g.rotate(r); const c = g.createLinearGradient(0, -T * .34, 0, T * .34); c.addColorStop(0, '#aab4bb'); c.addColorStop(.5, '#4a5259'); c.addColorStop(1, '#15191c'); g.fillStyle = c; g.beginPath(); g.moveTo(-T * .85, -T * .32); g.lineTo(T * .2, -T * .32); g.quadraticCurveTo(T * .85, -T * .2, T, 0); g.quadraticCurveTo(T * .85, T * .2, T * .2, T * .32); g.lineTo(-T * .85, T * .32); g.closePath(); g.fill(); g.fillStyle = '#c8913a'; g.fillRect(-T * .6, -T * .32, T * .14, T * .64); g.rotate(-r); g.translate(-x, -y); }); }
  function avion(de, a, u, duree) { const r = Math.atan2(a.y - de.y, a.x - de.x), c = Math.cos(r), s = Math.sin(r), vol = Math.hypot(a.x - de.x, a.y - de.y) / duree, lacher = .55, T = u * 2.3;
    ajoute(9, duree * 2.2, (t, age) => { const x = de.x + c * vol * age, y = de.y + s * vol * age; pose(ombre, x + u * .8, y + u * 1.1, T * .9, r, .3); pose(img.avion, x, y, T, r, 1); });
    // La bombe quitte l'avion, garde son élan et rapetisse en tombant.
    ajoute(8, lacher, t => { const q = 1 - (1 - t) * 1, x = a.x - c * vol * lacher * (1 - q), y = a.y - s * vol * lacher * (1 - q), w = u * (.3 - .16 * t); g.globalAlpha = .3; g.fillStyle = '#001522'; g.beginPath(); g.ellipse(x + u * .6 * (1 - t), y + u * .8 * (1 - t), w, w * .4, r, 0, TAU); g.fill(); g.globalAlpha = 1; g.fillStyle = '#22282c'; g.beginPath(); g.ellipse(x, y, w, w * .42, r, 0, TAU); g.fill(); g.fillStyle = '#c8913a'; g.beginPath(); g.arc(x + c * w * .7, y + s * w * .7, w * .22, 0, TAU); g.fill(); }, duree - lacher); }
  function plouf({ x, y }, u) { son('plouf'); ajoute(0, 2.6, t => pose(img.embrun, x, y, u * (.5 + .9 * doux(t)), .6, .5 * (1 - t)));
    for (let i = 0; i < 3; i++) anneau(x, y, u * .2, u * (1.15 + i * .35), 1.5, u * .09, '#e8f8ff', .08 + i * .22);
    // La colonne d'eau : elle jaillit vers nous, s'ouvre, puis retombe.
    for (let i = 0; i < 5; i++) { const a = entre(0, TAU); bouffee('embrun', 3, x + Math.cos(a) * u * .1, y + Math.sin(a) * u * .1, u * .15, u * entre(.9, 1.35), { vie: entre(.55, .9), fort: .85, dans: i * .035, vx: Math.cos(a) * u * .35, vy: Math.sin(a) * u * .35, entree: .08 }); }
    jet(x, y, u, 46, 1.25, ['#ffffff', '#dff4ff', '#a9dcf2'], .95, 6); jet(x, y, u, 22, .7, ['#ffffff', '#dff4ff'], .7, 6, .12); }
  function boum({ x, y }, u, force = 1, muet = false) { if (!muet) son('boum', force); const v = u * force; lueur(x, y, v * 2.3, .38, '255,225,160'); anneau(x, y, v * .3, v * 1.9, .55, v * .1, '#fff2d8'); secouer(force);
    for (let i = 0; i < 7; i++) { const a = entre(0, TAU), d = entre(0, .32) * v; bouffee(`feu${i % 3}`, 5, x + Math.cos(a) * d, y + Math.sin(a) * d, v * .25, v * entre(.9, 1.6), { vie: entre(.45, .95), dans: i * .045, vx: Math.cos(a) * v * .35, vy: Math.sin(a) * v * .35, entree: .06 }); }
    for (let i = 0; i < 6; i++) bouffee('fumee', 4, x + entre(-.2, .2) * v, y + entre(-.2, .2) * v, v * .5, v * entre(1.3, 2.1), { vie: entre(1.5, 2.6), dans: .18 + i * .09, fort: .6, vx: VENT[0] * v * entre(.3, .7), vy: VENT[1] * v * entre(.3, .7), entree: .25 });
    jet(x, y, v, 20, 1.7, ['#2b2522', '#57483d', '#15110f'], .95, 6); jet(x, y, v, 22, 1.5, ['#ffe2a0', '#ffb04a', '#ff8a2a'], .6, 7); }
  // Le navire saute d'un bout à l'autre, puis l'eau bouillonne autour de lui.
  function naufrage(cases, u) { setTimeout(() => son('naufrage'), 260); cases.forEach((c, i) => setTimeout(() => boum(c, u, i === cases.length - 1 ? 1.35 : .85, true), 260 + i * 170));
    for (let i = 0; i < 26; i++) { const c = cases[i % cases.length]; anneau(c.x + entre(-.5, .5) * u, c.y + entre(-.45, .45) * u, 1, u * entre(.12, .32), entre(.5, 1), u * .05, '#e8f8ff', 1 + i * .07); } }
  function secouer(force) { if (calme) return; const t = 3.5 * force; toile.parentElement.animate([[0, 0], [t, -t], [-t, t * .6], [t * .6, t * .4], [-t * .3, -t * .3], [0, 0]].map(([x, y]) => ({ transform: `translate(${x}px, ${y}px)` })), { duration: 320, composite: 'add' }); }

  function image(t) { const pas = Math.min(.05, (t - avant) / 1000); avant = t; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, L, H);
    for (const f of feux) { const q = t / 1000 + f.n, u = f.u * (f.petit ? .62 : 1), b = 1 + .07 * Math.sin(q * 7.3) + .05 * Math.sin(q * 12.1);
      for (let i = 0; i < 3; i++) { const v = (q * .33 + i / 3) % 1; pose(img.fumee, f.x + VENT[0] * u * v * .85, f.y + VENT[1] * u * v * .85 - u * .1, u * (.45 + .75 * v), f.n + v, .55 * Math.sin(Math.PI * v)); }
      pose(img[`feu${Math.floor(f.n) % 3}`], f.x, f.y, u * .98 * b, f.n + Math.sin(q * 1.7) * .12, 1); pose(img[`feu${Math.floor(f.n + 1) % 3}`], f.x, f.y, u * .62 * (2 - b), f.n * 2 - Math.sin(q * 2.3) * .2, .85); }
    for (const p of gens) p.age += pas; gens = gens.filter(p => p.age < p.vie); for (const p of [...gens].sort((a, b) => a.plan - b.plan)) if (p.age >= 0) p.dessine(p.age / p.vie, p.age);
    g.globalAlpha = 1; tourne = gens.length || feux.length && !calme ? requestAnimationFrame(image) : 0; }
  function reveiller() { if (!tourne) { avant = performance.now(); tourne = requestAnimationFrame(image); } }
  const attendre = s => new Promise(r => setTimeout(r, s * 1000));
  return {
    pret, tailler, plouf, boum, naufrage,
    feux(liste) { feux = liste.map(f => ({ n: (f.x * 7 + f.y * 13) % 97 / 9, ...f })); reveiller(); },
    // de : { x, y } ; par : 'obus' ou 'avion'.
    async tirer({ de, a, u, par = 'obus', eclair = true }) { const d = Math.hypot(a.x - de.x, a.y - de.y), duree = par === 'avion' ? Math.max(.9, d / (u * 13)) : .55 + d / (u * 34); son('missile', duree); if (par === 'avion') avion(de, a, u, duree); else { if (eclair) depart(de.x, de.y, Math.atan2(a.y - de.y, a.x - de.x), u); obus(de, a, u, duree); } await attendre(duree); },
  };
}
