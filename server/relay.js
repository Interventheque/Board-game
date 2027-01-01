// The table mode of the small games: the iPad plays the game by itself, and this only carries messages between it and the phones around it.
// One key per side of the iPad. Anyone holding the key of a side is the player sitting there; nothing in these games is secret.
export const TABLE = 9;
const key = (n = 16) => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, '0')).join('');
const send = (ws, m) => { try { ws.send(JSON.stringify(m)); } catch {} };

export function create(p, code) {
  p.room = { jeu: 'relais', code, table: key(), keys: [0, 1, 2, 3].map(() => key(6)) }; p.save();
  return { side: TABLE, token: p.room.table, keys: p.room.keys };
}
// Which sides have a device that still answers.
export function presence(p, except) {
  const here = [...new Set(p.players(except).filter(x => Date.now() - p.seen(x.ws) < 70e3).map(x => x.side))].sort();
  for (const x of p.players(except)) send(x.ws, { t: 'ici', here });
}
export function message(p, ws, m) {
  const { room } = p;
  if (m.t === 'bonjour') {
    const side = typeof m.token !== 'string' ? -1 : m.token === room.table ? TABLE : room.keys.indexOf(m.token);
    if (side < 0) { send(ws, { t: 'inconnu' }); return ws.close(4001, 'unknown'); }
    ws.serializeAttachment({ side, held: [], at: Date.now() }); if (side === TABLE) p.save();
    send(ws, { t: 'etat', side }); return presence(p);
  }
  const side = ws.deserializeAttachment()?.side ?? -1; if (side < 0) return;
  ws.serializeAttachment({ side, held: [], at: Date.now() });
  if (m.t === 'qui') return presence(p);
  if (m.t === 'dis') for (const x of p.players(ws)) if ((side === TABLE) !== (x.side === TABLE)) send(x.ws, { t: 'dis', side, m: m.m });
}
