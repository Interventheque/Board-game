// Le mode solo : la salle du serveur, tenue par l'iPad lui-même. Aucun réseau. La partie est gardée après chaque coup.
// Local a les mêmes gestes que Liaison (jouer, dire, fermer) et envoie les mêmes messages à l'écran.
import * as S from './salle.js';
import { Interdit } from './regles.js';

const CLE = 'trains-solo', MOI = 0;
const ranger = salle => { try { salle ? localStorage.setItem(CLE, JSON.stringify(salle)) : localStorage.removeItem(CLE); return true; } catch { return false; } };
// La partie gardée, ou null. Une partie finie reste là jusqu'à ce qu'on ait vu son résultat.
export function gardee() { try { const s = JSON.parse(localStorage.getItem(CLE)); return s?.jeu === 'trains' && s.version === 1 && s.etat?.J?.length > 1 && s.etat.J.length === s.places?.length ? s : null; } catch { return null; } }
// niveaux : un par robot, de un à trois.
export function preparer(niveaux, duree) {
  const salle = S.creer('SOLO', { places: ['joueur', ...niveaux.map(() => 'robot')], niveaux: ['moyen', ...niveaux], duree });
  S.rejoindre(salle, 'Vous'); S.asseoir(salle); S.commencer(salle); ranger(salle); return salle;
}
export class Local {
  constructor(salle, recevoir) { Object.assign(this, { salle, recevoir, enLigne: true, finie: false, va: false }); }
  ouvrir() { this.recevoir(S.instantane(this.salle, MOI)); this.robots(); }
  passer(E) { this.garde = ranger(this.salle); this.recevoir({ t: 'coups', steps: E.map(e => S.etapePour(e, MOI)) }); }
  jouer(action) {
    if (this.finie) return false;
    try { this.passer(S.coup(this.salle, MOI, action, S.random, true)); } catch (x) { if (!(x instanceof Interdit)) throw x; this.recevoir({ t: 'refus', code: x.code }); return false; }
    this.robots(); return true;
  }
  // Un robot à la fois, avec une pause entre deux : l'écran continue de bouger pendant qu'ils réfléchissent.
  async robots() {
    if (this.va) return; this.va = true;
    for (;;) { await new Promise(ok => setTimeout(ok, 40)); if (this.finie) break; const E = S.avancer(this.salle, S.random, 1); if (!E.length) break; this.passer(E); }
    this.va = false;
  }
  dire(m) {
    const n = (x, sinon) => Number.isInteger(x) ? x : sinon;
    if (m.t === 'touche' || m.t === 'vise') this.recevoir({ t: m.t, i: n(m.i, -1), k: n(m.k, 0), carte: n(m.carte, null) });
    if (m.t === 'revanche' && S.finie(this.salle)) { S.commencer(this.salle); ranger(this.salle); this.ouvrir(); }
    if (m.t === 'vu') ranger(null);
    return true;
  }
  fermer() { this.finie = true; }
}
