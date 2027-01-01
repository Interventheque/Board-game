import test from 'node:test';
import assert from 'node:assert/strict';
import { EVENEMENTS, NIVEAUX, THEMES } from '../bonne-annee/js/evenements.js';
import { choisis, commence, exact, gagnants, montrer, nouvelle, passer, suite, toucher, valable } from '../bonne-annee/js/regles.js';
test('events: valid years, all different, the year never in the text, 15 or more per theme and level', () => {
  for (const e of EVENEMENTS) assert.ok(e.an > 0 && e.an <= 2026 && e.texte.length > 8 && !e.texte.includes(e.an) && THEMES[e.theme] && NIVEAUX[e.niveau], JSON.stringify(e));
  assert.equal(new Set(EVENEMENTS.map(e => e.texte)).size, EVENEMENTS.length);
  for (const n in NIVEAUX) for (const t in THEMES) assert.ok(choisis(EVENEMENTS, n, [t]).length >= 15, `${t} ${n}`);
});
test('a game: closest 1 point, exact year 2, ties, skipping, only the chosen themes and level, no repeat', () => {
  let s = nouvelle({ joueurs: 3, nombre: 5, niveau: 'moyen', themes: ['musique', 'quebec'], premier: 2 }, EVENEMENTS); assert.equal(commence(s), 2);
  s = passer(s, EVENEMENTS); assert.equal(s.jouees, 0);
  for (const [qui, pile] of [[[0], false], [[1], true], [[0, 2], false], [[], false], [[1], false]]) {
    assert.ok(['musique', 'quebec'].includes(s.carte.theme) && s.carte.niveau === 'moyen'); s = montrer(s); for (const j of qui) s = toucher(s, j); if (pile) s = exact(s);
    assert.ok(valable(JSON.parse(JSON.stringify(s)), EVENEMENTS)); s = suite(s, EVENEMENTS);
  }
  assert.equal(s.phase, 'fin'); assert.deepEqual(s.points, [2, 3, 1]); assert.deepEqual(gagnants(s), [1]); assert.equal(new Set(s.vus).size, 6);
});
test('when every event was seen, the pile starts again without repeating one of this game', () => {
  const tous = choisis(EVENEMENTS, 'facile', ['sport']); let s = nouvelle({ nombre: 15, themes: ['sport'], servis: tous.slice(3).map(e => e.texte) }, EVENEMENTS);
  while (s.phase !== 'fin') s = suite(toucher(montrer(s), 0), EVENEMENTS);
  assert.equal(new Set(s.vus).size, 15);
});
