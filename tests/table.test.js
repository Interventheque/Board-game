// The table mode of the small games: who sits where, and the messages between the iPad and the phones.
import test from 'node:test';
import assert from 'node:assert/strict';
import { around, shifted, usual, SIDES } from '../js/seats.js';
import { modules } from '../js/qr.js';
import * as Relay from '../server/relay.js';
globalThis.getComputedStyle = () => ({});
const LAND = { clientWidth: 1194, clientHeight: 834 }, UP = { clientWidth: 834, clientHeight: 1194 };

test('only the people at the short ends have a panel on the iPad when the others use their phone', () => {
  for (const [game, away] of [[LAND, ['bas', 'haut']], [UP, ['gauche', 'droite']]]) for (const n of [3, 4]) {
    const sides = [...usual(n, game), null], { panels, board } = around(game, sides, true); assert.equal(new Set(usual(n, game)).size, n);
    sides.forEach((side, i) => { assert.equal(!!panels[i].away, side === null || away.includes(side)); if (!panels[i].away) assert.ok(Math.abs(panels[i].x - board.x) > board.w / 2 || Math.abs(panels[i].y - board.y) > board.h / 2); });
    assert.equal(panels.length, n + 1);
  }
});
test('the panels stay in front of the same people when the picture turns', () => {
  assert.equal(shifted('bas', 0), 'bas'); assert.equal(shifted('bas', 90), 'droite'); assert.equal(shifted('droite', -90), 'bas'); assert.equal(shifted(null, 90), null);
  for (const s of SIDES) { assert.equal(shifted(shifted(s, 270), 90), s); assert.equal(shifted(shifted(s, 180), 180), s); assert.ok(around(LAND, [s], true).panels[0].away === around(UP, [shifted(s, 90)], true).panels[0].away); }
});
test('messages go from the iPad to the phones and back, never between phones, and only with a key', () => {
  const all = [], p = { save() {}, seen: ws => ws.a.at, players: except => all.filter(ws => ws !== except && ws.a).map(ws => ({ ws, side: ws.a.side })) };
  const device = token => { const ws = { got: [], send(t) { this.got.push(JSON.parse(t)); }, close(c) { this.closed = c; }, serializeAttachment(a) { this.a = a; }, deserializeAttachment() { return this.a; } }; all.push(ws); Relay.message(p, ws, { t: 'bonjour', token }); return ws; };
  const { token, keys, side } = Relay.create(p, 'ABCDEFGH'); assert.equal(side, 9); assert.equal(new Set([token, ...keys]).size, 5);
  const ipad = device(token), a = device(keys[0]), b = device(keys[2]), no = device('x'), none = device(undefined);
  assert.equal(no.closed, 4001); assert.equal(none.closed, 4001); assert.deepEqual(ipad.got.at(-1), { t: 'ici', here: [0, 2, 9] }); assert.deepEqual(a.got[0], { t: 'etat', side: 0 });
  for (const ws of all) ws.got = []; Relay.message(p, a, { t: 'dis', m: { take: 3 } }); Relay.message(p, no, { t: 'dis', m: 1 });
  assert.deepEqual(ipad.got, [{ t: 'dis', side: 0, m: { take: 3 } }]); assert.equal(b.got.length, 0); Relay.message(p, ipad, { t: 'dis', m: 5 }); assert.deepEqual([a.got, b.got], [[{ t: 'dis', side: 9, m: 5 }], [{ t: 'dis', side: 9, m: 5 }]]);
});
test('a secret hand goes from the iPad to one phone only, and a phone cannot write to another', () => {
  const all = [], p = { save() {}, seen: () => Date.now(), players: except => all.filter(ws => ws !== except && ws.a).map(ws => ({ ws, side: ws.a.side })) };
  const device = token => { const ws = { got: [], send(t) { this.got.push(JSON.parse(t)); }, close() {}, serializeAttachment(a) { this.a = a; }, deserializeAttachment() { return this.a; } }; all.push(ws); Relay.message(p, ws, { t: 'bonjour', token }); return ws; };
  const { token, keys } = Relay.create(p, 'ABCDEFGH'), ipad = device(token), a = device(keys[0]), b = device(keys[1]); for (const ws of all) ws.got = [];
  Relay.message(p, ipad, { t: 'dis', to: 1, m: { hand: [3] } }); assert.deepEqual([a.got, b.got], [[], [{ t: 'dis', side: 9, m: { hand: [3] } }]]);
  Relay.message(p, a, { t: 'dis', to: 1, m: 1 }); assert.equal(b.got.length, 1); assert.deepEqual(ipad.got, [{ t: 'dis', side: 0, m: 1 }]);
});
test('the address of a phone fits in the code', () => assert.ok(modules('https://d68957bc-board-game.24p5bzpbgs.workers.dev/block-s/?tel=ABCDEFGH.0123456789ab')));
