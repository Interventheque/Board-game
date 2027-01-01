// Three or four people around the tablet: those on its long sides use their phone. The room, the codes to scan, and what each phone shows.
import { Link, newRoom, online } from '../../js/link.js';
import { qr } from '../../js/qr.js';
import { SIDES } from '../../js/seats.js';
const ROOM = 'block-s-salle', read = () => { try { return JSON.parse(localStorage.getItem(ROOM)); } catch { return null; } }, keep = v => { try { v ? localStorage.setItem(ROOM, JSON.stringify(v)) : localStorage.removeItem(ROOM); } catch {} };
export const net = { on: false };   // does a server answer? Not without Internet, nor where the game is only files.
export async function look() { const was = net.on; net.on = await online(); return net.on !== was; }
// take(slot, piece, n): a phone has touched a piece.  changed(): a phone or the connection came or went.  A slot is a side of the tablet, as a number in SIDES.
export class Table {
  constructor(take, changed) { Object.assign(this, { take, changed, here: [], link: null, room: null, said: '', closed: false }); this.open(read()); }
  async open(room) {
    clearTimeout(this.again); room ??= await newRoom(); if (this.closed) return;
    if (!room) { this.again = setTimeout(() => this.open(), 4000); return this.changed(); }
    this.room = room; keep(room);
    this.link = new Link(room.code, room.token, m => {
      if (m.t === 'inconnu') { keep(null); this.room = this.link = null; this.here = []; this.open(); return this.changed(); }
      if (m.t === 'ici') { if (m.here.some(k => !this.here.includes(k))) this.repeat(); this.here = m.here; this.changed(); }
      if (m.t === 'dis' && Number.isInteger(m.m?.take)) this.take(m.side, m.m.take, m.m.n);
    }, () => { this.repeat(); this.changed(); });
    this.changed();
  }
  get on() { return !!this.link?.on; }
  has(slot) { return this.on && this.here.includes(slot); }
  // Says to the phones what to show, only when it has changed.
  tell(view) { this.view = view; const text = JSON.stringify(view); if (text === this.said || !this.on) return; this.said = text; this.link.say(view); }
  repeat() { this.said = ''; if (this.view) this.tell(this.view); }
  code(slot) { return this.room ? qr(new URL(`../?tel=${this.room.code}.${this.room.keys[slot]}`, import.meta.url).href) : ''; }
  address(slot) { return this.room && new URL(`../?tel=${this.room.code}.${this.room.keys[slot]}`, import.meta.url).href; }
  close() { this.closed = true; clearTimeout(this.again); this.link?.close(); this.link = null; }
}
export const slotOf = side => SIDES.indexOf(side);
