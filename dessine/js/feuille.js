// La feuille : on y dessine du doigt, à l'Apple Pencil ou à la souris.
// Pencil : le trait suit la pression, et dès qu'il touche la feuille, la main et les doigts n'écrivent plus jusqu'au dessin suivant.
// Les traits sont gardés en points, pour annuler, et pour redessiner quand la tablette tourne.
export const PAPIER = '#fbfcfd';
export function feuille(toile, rond, change = () => {}) {
  const g = toile.getContext('2d'); let traits = [], L = 0, H = 0, v = { k: 1, x: 0, y: 0 }, r = 1, actif = null, stylo = false, permis = false, outil = { couleur: '#1b232c', taille: 7, gomme: false };
  // Le repère : celui de la feuille au début du dessin. Si la tablette tourne, le dessin entier reste visible.
  function mesurer() {
    const l = toile.clientWidth, h = toile.clientHeight; if (!l || !h) return; r = Math.min(3, devicePixelRatio || 1); toile.width = Math.round(l * r); toile.height = Math.round(h * r);
    if (!traits.length) { L = l; H = h; } const k = Math.min(l / L, h / H); v = { k, x: (l - L * k) / 2, y: (h - H * k) / 2 }; tout();
  }
  const fond = () => { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = PAPIER; g.fillRect(0, 0, toile.width, toile.height); g.setTransform(r * v.k, 0, 0, r * v.k, r * v.x, r * v.y); g.lineCap = g.lineJoin = 'round'; };
  function tout() { fond(); for (const t of traits) tracer(t, 0, true); }
  const milieu = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  // Des courbes d'un milieu à l'autre, en petits bouts dont la largeur change peu à peu.
  function tracer(t, de, fini) {
    const p = t.points; g.strokeStyle = g.fillStyle = t.couleur;
    if (p.length === 1) { g.beginPath(); g.arc(p[0][0], p[0][1], p[0][2] / 2, 0, 7); g.fill(); return; }
    for (let i = Math.max(1, de); i < p.length; i++) {
      const a = i === 1 ? p[0] : milieu(p[i - 2], p[i - 1]), c = p[i - 1], b = milieu(c, p[i]), n = Math.min(12, Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4))); let x = a[0], y = a[1];
      for (let j = 1; j <= n; j++) { const q = j / n, o = 1 - q, X = o * o * a[0] + 2 * o * q * c[0] + q * q * b[0], Y = o * o * a[1] + 2 * o * q * c[1] + q * q * b[1]; g.lineWidth = a[2] + (b[2] - a[2]) * q; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); x = X; y = Y; }
    }
    if (fini) { const b = p.at(-1), a = milieu(p.at(-2), b); g.lineWidth = b[2]; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
  }
  let boite = null;
  const point = (e, avant) => {
    const taille = outil.gomme ? outil.taille * 3.4 : outil.taille; let w = taille / v.k;
    if (e.pointerType === 'pen' && !outil.gomme) { const voulu = w * (.35 + 1.25 * Math.min(1, e.pressure || .3) ** .8); w = avant ? avant[2] + (voulu - avant[2]) * .35 : voulu; }   // lissé, sinon le trait tremble
    return [(e.clientX - boite.left - v.x) / v.k, (e.clientY - boite.top - v.y) / v.k, w];
  };
  const viser = e => { const on = permis && e && (e.pointerType === 'pen' || e.pointerType === 'mouse' || outil.gomme && actif); rond.hidden = !on; if (!on) return; const b = toile.getBoundingClientRect(), d = Math.max(5, outil.gomme ? outil.taille * 3.4 : outil.taille); rond.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - b.left - d / 2}px;top:${e.clientY - b.top - d / 2}px;--trait:${outil.gomme ? 'transparent' : outil.couleur}`; };
  function fermer(garde) {
    if (!actif) return; const t = actif.trait; actif = null;
    if (garde) { tracer(t, t.points.length, true); } else { traits.pop(); tout(); } change();
  }
  toile.addEventListener('pointerdown', e => {
    if (!permis || e.button > 0) return; e.preventDefault();
    if (e.pointerType === 'pen') { stylo = true; if (actif && actif.type !== 'pen') fermer(false); }   // la paume s'était posée avant le Pencil : son trait disparaît
    else if (stylo) return;
    if (actif) return; try { toile.setPointerCapture(e.pointerId); } catch { /* déjà levé */ }
    boite = toile.getBoundingClientRect(); const t = { couleur: outil.gomme ? PAPIER : outil.couleur, points: [point(e)] }; traits.push(t); actif = { id: e.pointerId, type: e.pointerType, trait: t }; tracer(t, 0); viser(e);
  });
  toile.addEventListener('pointermove', e => {
    if (actif?.id !== e.pointerId) { if (e.pointerType !== 'touch') viser(e); return; }
    const t = actif.trait, de = t.points.length, tous = e.getCoalescedEvents?.() ?? [];   // tous les points du Pencil, pas seulement un par image
    for (const q of tous.length ? tous : [e]) { const a = t.points.at(-1), b = point(q, a); if (Math.hypot(b[0] - a[0], b[1] - a[1]) > .7) t.points.push(b); }
    if (t.points.length > de) tracer(t, de); viser(e);
  });
  for (const n of ['pointerup', 'pointercancel']) toile.addEventListener(n, e => { if (actif?.id === e.pointerId) { fermer(true); if (e.pointerType === 'touch') viser(null); } });
  toile.addEventListener('pointerleave', () => { if (!actif) viser(null); });
  // Pas de loupe, de sélection ni de défilement sous le doigt.
  for (const n of ['touchstart', 'touchmove']) toile.addEventListener(n, e => e.preventDefault(), { passive: false });
  new ResizeObserver(() => { fermer(true); mesurer(); }).observe(toile);
  return {
    outil: o => { outil = { ...outil, ...o }; }, permettre: oui => { permis = oui; if (!oui) { fermer(true); viser(null); } },
    vider() { actif = null; traits = []; stylo = false; mesurer(); change(); },   // une nouvelle feuille
    effacer() { fermer(true); if (!traits.length || traits.at(-1).tous) return; traits = [{ tous: traits, couleur: PAPIER, points: [[0, 0, 0]] }]; tout(); change(); },
    annuler() { fermer(true); const t = traits.pop(); if (!t) return; if (t.tous) traits = t.tous; tout(); change(); },
    annulable: () => traits.length > 0, image: () => toile.toDataURL('image/png'),
  };
}
