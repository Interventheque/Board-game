// Plays whole games against a running server, through real connections:
//   npm run online          (in another window)
//   node tests/server-check.mjs [address]
import assert from 'node:assert/strict';
import { botMove } from '../js/bot.js';
const base = process.argv[2] ?? 'http://localhost:8787';
const post = async (path, data) => { const r = await fetch(base + path, { method: 'POST', body: JSON.stringify(data) }); return { status: r.status, ...await r.json() }; };

// One player. It reconnects every `drop` moves, as an iPad that goes to sleep would.
class Player {
  constructor(code, seat, drop) { Object.assign(this, { code, ...seat, drop, moves: 0, back: 0 }); this.done = new Promise((ok, no) => { this.ok = ok; this.no = no; }); this.connect(); }
  connect() {
    const ws = this.ws = new WebSocket(`${base.replace('http', 'ws')}/api/parties/${this.code}/ws`);
    ws.onopen = () => ws.send(JSON.stringify({ t: 'bonjour', token: this.token }));
    ws.onmessage = e => { if (ws === this.ws) try { this.receive(JSON.parse(e.data)); } catch (x) { this.no(x); } };
    ws.onerror = () => ws === this.ws && this.no(new Error('connection'));
  }
  receive(m) {
    if (m.t === 'refus') throw new Error('refused: ' + m.code);
    const last = m.t === 'coups' ? m.steps.at(-1) : m; if (!last.state) return;
    if (m.t === 'coups') assert.equal(m.steps[0].seq, this.seq + 1, 'no move is missing');
    this.seq = last.seq; const s = this.state = last.state;
    s.hands.forEach((h, i) => i !== this.side && assert.ok(h.every(c => c === null), 'cards leaked'));
    assert.ok(s.deck.every(c => c === null) && s.discard.every(c => c === null));
    if (s.phase === 'deal') return;
    if (s.phase === 'over' || !s.sides.some((k, i) => k === 'human' && s.owner.includes(i))) return this.ok();
    if (s.turn !== this.side) return;
    if (this.drop && ++this.moves % this.drop === 0) { this.back++; this.ws.close(); return this.connect(); }
    this.ws.send(JSON.stringify({ t: 'coup', seq: this.seq, action: s.phase === 'setup' ? { type: 'autoSetup' } : botMove(s) }));
  }
}
await Promise.all(['rome', 'china'].flatMap(map => ['neutral', 'bot', 'human', 'four'].map(third => [map, third])).map(async ([map, third]) => {
  const { code, ...host } = await post('/api/parties', { name: 'A', ...(third === 'four' ? { third: 'human', fourth: 'human' } : { third }), map }), seats = [host], people = { human: 3, four: 4 }[third] ?? 2;
  const early = new Player(code, host, 7);   // the host waits in the lobby
  while (seats.length < people) { const r = await post(`/api/parties/${code}/rejoindre`, { name: 'B' }); assert.equal(r.status, 200); seats.push(r); }
  assert.equal((await post(`/api/parties/${code}/rejoindre`, {})).status, 409);
  const players = [early, ...seats.slice(1).map(x => new Player(code, x, 0))];
  await Promise.all(players.map(p => p.done)); assert.equal(early.state.map, map); assert.equal((await (await fetch(`${base}/api/parties/${code}`)).json()).map, map);
  for (const p of players) assert.deepEqual(p.state.armies, early.state.armies);
  console.log(`${map}, ${third}: finished at move ${early.seq}, winner ${early.state.winner}, ${early.back} reconnections`);
  players.forEach(p => p.ws.close());
}));
// Around a table with four people: the board comes after the seats and sees every move.
{
  const { code, side, token } = await post('/api/parties', { table: true, map: 'china', sides: ['human', 'human', 'human', 'human'] }), seats = []; assert.equal(side, 4);
  for (const name of ['A', 'B', 'C', 'D']) seats.push(await post(`/api/parties/${code}/rejoindre`, { name }));
  const board = new WebSocket(`${base.replace('http', 'ws')}/api/parties/${code}/ws`); let last; const greet = () => { board.send(JSON.stringify({ t: 'bonjour', token })); board.send(JSON.stringify({ t: 'assis' })); };
  board.onopen = greet; board.onmessage = e => { const m = JSON.parse(e.data); if (m.state || m.steps) last = m.steps?.at(-1).state ?? m.state; };
  const players = seats.map(x => new Player(code, x, 0)); await Promise.all(players.map(p => p.done));
  assert.ok(last.hands.every(h => h.every(c => c === null)), 'the board sees no cards'); assert.equal(last.sides.length, 4);
  console.log(`table of four: finished at move ${players[0].seq}, winner ${players[0].state.winner}`); board.close(); players.forEach(p => p.ws.close());
}
// Around a table: one person against an easy and a hard robot. Should the server cut the hard one off, it would go on as a normal one: see server/worker.js.
await Promise.all(['rome', 'china'].map(async map => {
  const { code, token } = await post('/api/parties', { table: true, map, sides: ['human', 'bot', 'bot'], levels: ['normal', 'easy', 'hard'] }), seat = await post(`/api/parties/${code}/rejoindre`, { name: 'A' });
  const board = new WebSocket(`${base.replace('http', 'ws')}/api/parties/${code}/ws`); let levels, slow = 0, sent = 0;
  board.onopen = () => { board.send(JSON.stringify({ t: 'bonjour', token })); board.send(JSON.stringify({ t: 'assis' })); };
  const player = new Player(code, seat, 9), { receive } = player;
  player.receive = function (m) { if (sent && m.t === 'coups') slow = Math.max(slow, Date.now() - sent); if (m.levels) levels = m.levels; receive.call(this, m); sent = Date.now(); };
  await player.done; assert.deepEqual(levels, ['normal', 'easy', 'hard'], 'the hard robot stays hard');
  console.log(`${map}, table with a hard robot: finished at move ${player.seq}, ${player.back} reconnections, slowest answer ${slow} ms`); player.ws.close(); board.close();
}));
assert.equal((await fetch(base + '/api/parties/ZZZZZZZZ')).status, 404);
for (const path of ['/server/room.js', '/package.json', '/wrangler.jsonc', '/node_modules/wrangler/package.json', '/.git/config', '/tests/room.test.js']) assert.equal((await fetch(base + path)).status, 404, path);
for (const path of ['/', '/js/rules.js', '/img/icon.png', '/manifest.json']) assert.equal((await fetch(base + path)).status, 200, path);
console.log('ok'); process.exit(0);
