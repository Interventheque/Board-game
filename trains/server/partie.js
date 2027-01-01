// Le lien entre une salle et les appareils connectés. La classe Partie de server/worker.js garde
// la partie et les connexions ; quand le jeu est « trains », elle passe la main à ces fonctions.
import * as S from '../js/salle.js';
import { Interdit } from '../js/regles.js';
const SILENCE = 70e3;
const envoyer = (ws, m) => { try { ws.send(JSON.stringify(m)); } catch {} };
const tous = (p, message, sauf) => { for (const x of p.players(sauf)) envoyer(x.ws, message(x.side)); };
const montrer = (p, etapes) => { if (etapes.length) tous(p, side => ({ t: 'coups', steps: etapes.map(e => S.etapePour(e, side)) })); };

// Un téléphone partagé rend une place : son joueur l'a reprise sur son propre téléphone.
function lacher(x, side) { const a = x.ws.deserializeAttachment(); x.ws.serializeAttachment({ ...a, held: a.held.filter(k => k !== side) }); envoyer(x.ws, { t: 'lache', side }); }

export function creer(p, code, options) { p.room = S.creer(code, options); p.save(); return { side: S.TABLE, token: p.room.table }; }
export const info = p => ({ jeu: 'trains', code: p.room.code, table: true, seats: S.places(p.room) });
export function rejoindre(p, nom) {
  const place = S.rejoindre(p.room, nom); if (!place) return { error: 'full' };
  p.save(); tous(p, side => S.instantane(p.room, side)); return { code: p.room.code, ...place };
}
export function reprendre(p, cle) {
  const place = S.reprendre(p.room, cle); if (!place) return { error: 'used' };
  p.save(); for (const x of p.players()) if (x.side === place.side && !x.held.length) x.ws.close(4001, 'repris'); else if (x.side === place.side || x.held.includes(place.side)) lacher(x, place.side); else if (x.side === S.TABLE) envoyer(x.ws, { t: 'place', side: place.side, key: null });
  return { code: p.room.code, ...place };
}
function commencer(p) {
  const etapes = S.commencer(p.room); p.save();
  tous(p, side => S.instantane(p.room, side));   // les robots ont choisi leurs trajets : rien à montrer
}
export function presence(p, sauf) {
  const avant = JSON.stringify(p.room.parti), la = p.players(sauf);
  const absents = p.room.places.map((x, j) => {
    if (x.genre !== 'joueur' || !x.jeton) return false;
    const vu = Math.max(0, ...la.filter(y => y.side === j || y.held.includes(j)).map(y => p.seen(y.ws)));
    p.room.parti[j] = vu > Date.now() - SILENCE ? null : p.room.parti[j] ?? Date.now();
    return p.room.parti[j] !== null;
  });
  if (JSON.stringify(p.room.parti) !== avant) p.save();
  const table = la.some(y => y.side === S.TABLE && p.seen(y.ws) > Date.now() - SILENCE);
  tous(p, () => ({ t: 'presents', absents, seats: S.places(p.room), table }), sauf);
}
export function message(p, ws, m) {
  const salle = p.room;
  if (m.t === 'bonjour') {
    const side = S.placeDe(salle, m.token);
    if (side < 0) { envoyer(ws, { t: 'inconnu' }); return ws.close(4001, 'unknown'); }
    // Un téléphone peut tenir plusieurs places. Il en joue une à la fois, et ne reçoit que la main de celle-là.
    const held = side !== S.TABLE && Array.isArray(m.avec) ? [...new Set(m.avec.slice(0, 3).map(t => S.placeDe(salle, t)).filter(k => k >= 0 && k !== S.TABLE && k !== side))] : [];
    ws.serializeAttachment({ side, held, at: Date.now() });
    if (!held.length && side !== S.TABLE) for (const x of p.players(ws)) if (x.held.length && (x.side === side || x.held.includes(side))) lacher(x, side);
    let retour = false;
    for (const k of [side, ...held]) if (salle.places[k]?.relais === 'temp') { salle.places[k].relais = null; retour = true; p.save(); }
    if (!salle.etat && S.complete(salle) && salle.assis) commencer(p); else envoyer(ws, { ...S.instantane(salle, side), retour, held });
    return presence(p);
  }
  const side = ws.deserializeAttachment()?.side ?? -1; if (side < 0) return;
  ws.serializeAttachment({ ...ws.deserializeAttachment(), at: Date.now() });
  const surTable = side === S.TABLE;
  const essai = f => { try { const e = f(); p.save(); montrer(p, e); return true; } catch (x) { if (!(x instanceof Interdit)) throw x; envoyer(ws, { t: 'refus', code: x.code }); return false; } };
  if (m.t === 'qui') return presence(p);
  if (m.t === 'assis' && surTable) { S.asseoir(salle, m.cotes); if (!salle.etat && S.complete(salle)) commencer(p); else { p.save(); tous(p, k => S.instantane(salle, k)); } return; }
  if (m.t === 'place' && surTable) { const key = S.billet(salle, m.side); p.save(); return envoyer(ws, { t: 'place', side: m.side, key }); }
  // L'iPad met un robot à une place, ou la rend. Un joueur peut reprendre la sienne, ou la laisser pour de bon.
  if (m.t === 'relais') {
    const j = surTable ? m.side : side, comment = surTable ? m.comment : m.comment === 'fin' ? 'fin' : null;
    if (essai(() => S.relayer(salle, j, comment, m.niveau))) presence(p); return;
  }
  if (m.t === 'partage' && !surTable) { presence(p); const jeton = S.partager(salle, m.side); return envoyer(ws, jeton ? { t: 'partage', side: m.side, jeton } : { t: 'refus', code: 'encoreLa' }); }
  // L'iPad a fini de compter les points : les téléphones peuvent montrer le gagnant.
  if (m.t === 'devoile') { if (surTable && S.finie(salle) && !salle.devoile) { salle.devoile = true; p.save(); tous(p, () => ({ t: 'devoile' })); } return; }
  if (m.t === 'revanche') return S.finie(salle) ? commencer(p) : undefined;
  // Un endroit touché sur l'iPad va seulement au téléphone du joueur dont c'est le tour.
  if (m.t === 'touche' && surTable) { const j = salle.etat?.tour; for (const x of p.players()) if (x.side === j || x.held.includes(j)) envoyer(x.ws, { t: 'touche', i: Number.isInteger(m.i) ? m.i : -1, k: Number.isInteger(m.k) ? m.k : 0, carte: Number.isInteger(m.carte) ? m.carte : null }); return; }
  // Le téléphone dit à l'iPad quelle voie ou quelle carte il regarde.
  if (m.t === 'vise' && !surTable) { if (salle.etat?.tour === side) for (const x of p.players()) if (x.side === S.TABLE) envoyer(x.ws, { t: 'vise', i: Number.isInteger(m.i) ? m.i : -1, k: Number.isInteger(m.k) ? m.k : 0, carte: Number.isInteger(m.carte) ? m.carte : null }); return; }
  if (m.t !== 'coup') return;
  // Un coup fait sur une ancienne image de la partie est refusé, comme un double toucher. Au début, chacun choisit ses trajets en même temps.
  if (m.seq !== salle.seq && !(salle.etat?.phase === 'choix' && m.action?.type === 'garder')) return envoyer(ws, S.instantane(salle, side));
  essai(() => S.coup(salle, side, m.action));
}
