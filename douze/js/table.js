// The phones around the iPad: the room, the codes to scan, and the hand each phone shows. Each hand is sent to its own phone only.
import { Link, newRoom, online } from '../../js/link.js';
import { qr } from '../../js/qr.js';
import { SIDES } from '../../js/seats.js';
const read = at => { try { return JSON.parse(localStorage.getItem(at)); } catch { return null; } }, keep = (at, v) => { try { v ? localStorage.setItem(at, JSON.stringify(v)) : localStorage.removeItem(at); } catch {} };
export const net = { on: false };
export async function look() { const was = net.on; net.on = await online(); return net.on !== was; }
export const slotOf = side => SIDES.indexOf(side);
// take(slot, i, card, m): a phone has touched the card at place i of its hand; m is its whole message.  changed(): a phone or the connection came or went.
// room, page: another game can use the same table, with its own room and its own address for the phones (quatre/).
export class Table {
  constructor(take, changed, { room = 'douze-salle', page = new URL('../', import.meta.url).href } = {}) { Object.assign(this, { take, changed, at: room, page, here: [], link: null, room: null, said: {}, views: {}, closed: false }); this.open(read(this.at)); }
  async open(room) {
    clearTimeout(this.again); room ??= await newRoom(); if (this.closed) return;
    if (!room) { this.again = setTimeout(() => this.open(), 4000); return this.changed(); }
    this.room = room; keep(this.at, room);
    this.link = new Link(room.code, room.token, m => {
      if (m.t === 'inconnu') { keep(this.at, null); this.room = this.link = null; this.here = []; this.open(); return this.changed(); }
      if (m.t === 'ici') { for (const k of m.here) if (!this.here.includes(k)) delete this.said[k]; this.here = m.here; this.send(); this.changed(); }
      if (m.t === 'dis' && Number.isInteger(m.m?.take)) this.take(m.side, m.m.take, m.m.card, m.m);
      if (m.t === 'dis' && m.m?.hello) this.repeat(m.side);
    }, () => { this.said = {}; this.send(); this.changed(); });
    this.changed();
  }
  get on() { return !!this.link?.on; }
  has(slot) { return this.on && this.here.includes(slot); }
  // views: { slot: what its phone shows }. Sent only when it has changed.
  tell(views) { this.views = views; this.send(); }
  send() { if (!this.on) return; for (const [k, v] of Object.entries(this.views)) { const text = JSON.stringify(v); if (text !== this.said[k]) { this.said[k] = text; this.link.whisper(+k, v); } } }
  repeat(slot) { delete this.said[slot]; this.send(); }
  address(slot) { return this.room && new URL(`?tel=${this.room.code}.${this.room.keys[slot]}`, this.page).href; }
  code(slot) { return this.room ? qr(this.address(slot)) : ''; }
  close() { this.closed = true; clearTimeout(this.again); this.link?.close(); this.link = null; }
}
