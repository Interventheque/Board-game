// What leaves the iPad for the phones of Quatre, through the real relay: each hand reaches its own phone, and no phone reaches another.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as Relay from '../server/relay.js';
test('a hand goes to one phone only, and a phone only speaks to the iPad', () => {
  const all = [], p = { save() {}, seen: () => Date.now(), players: x => all.filter(s => s !== x && s.at).map(ws => ({ ws, side: ws.at.side })) };
  const plug = () => { const ws = { got: [], send(t) { ws.got.push(JSON.parse(t)); }, close() { ws.closed = true; }, serializeAttachment(a) { ws.at = a; }, deserializeAttachment: () => ws.at }; all.push(ws); return ws; };
  const { token, keys } = Relay.create(p, 'ABCDEFGH'), ipad = plug(), phones = keys.map(plug); Relay.message(p, ipad, { t: 'bonjour', token }); phones.forEach((ws, i) => Relay.message(p, ws, { t: 'bonjour', token: keys[i] }));
  for (const ws of all) ws.got = []; phones.forEach((_, i) => Relay.message(p, ipad, { t: 'dis', to: i, m: { hand: [i] } })); phones.forEach((ws, i) => assert.deepEqual(ws.got.map(m => m.m.hand), [[i]]));
  for (const ws of all) ws.got = []; Relay.message(p, phones[1], { t: 'dis', m: { take: 0, play: 4 } }); assert.equal(ipad.got[0].side, 1); assert.ok(phones.every(ws => !ws.got.length));
  const spy = plug(); Relay.message(p, spy, { t: 'bonjour', token: 'x' }); assert.ok(spy.closed); Relay.message(p, ipad, { t: 'dis', to: 0, m: { hand: [9] } }); assert.ok(!spy.got.some(m => m.m?.hand));
});
