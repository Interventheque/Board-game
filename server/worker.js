// The online server, on Cloudflare. The files of the game are served as they are;
// only /api/ comes here. Each game lives in its own Durable Object, which checks
// every move, rolls the dice and tells each player what they may see.
import { DurableObject } from 'cloudflare:workers';
import * as R from './room.js';
import { RuleError } from '../js/rules.js';
import * as Trains from '../trains/server/partie.js';   // the train game: same rooms and connections, its own rules
import * as Relay from './relay.js';   // the small games at a table: messages only

// A player is away when the connection closes, or when their device stops saying it is there.
const SILENT = 70e3, PATIENCE = 180e3;
const DAY = 864e5, KEEP = 30 * DAY;   // a game nobody touches for 30 days is deleted
const json = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
async function body(request) {
  const text = await request.text();
  try { return text.length < 2000 && JSON.parse(text) || {}; } catch { return {}; }
}

export default {
  async fetch(request, env) {
    const [, , what, code, more] = new URL(request.url).pathname.split('/'), post = request.method === 'POST';
    if (what === 'etat') return json({ online: true });
    if (what !== 'parties') return json({ error: 'notFound' }, 404);
    if (!code) {
      if (!post) return json({ error: 'notFound' }, 404);
      const options = await body(request);
      for (let i = 0; i < 5; i++) {
        const fresh = R.newCode(), seat = await env.PARTIES.getByName(fresh).create(fresh, options);
        if (seat) return json({ code: fresh, ...seat });
      }
      return json({ error: 'busy' }, 503);
    }
    if (!R.CODE.test(code)) return json({ error: 'unknown' }, 404);
    const room = env.PARTIES.getByName(code);
    if (more === 'ws') return request.headers.get('upgrade') === 'websocket' ? room.fetch(request) : json({ error: 'notFound' }, 426);
    const answer = more === 'place' && post ? await room.redeem((await body(request)).key) : more === 'rejoindre' && post ? await room.join((await body(request)).name) : !more ? await room.info() : { error: 'notFound' };
    return json(answer, answer.error ? answer.error === 'full' ? 409 : 404 : 200);
  },
};

export class Partie extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => { this.room = await ctx.storage.get('room') ?? null; this.kept = await ctx.storage.getAlarm() ?? 0;
      // The server stopped while a hard robot was thinking: too much computing for it. The move is lost and can be played again, against a normal robot.
      if (await ctx.storage.get('pense')) { if (this.room) { R.soften(this.room); ctx.storage.put('room', this.room); } ctx.storage.delete('pense'); console.warn('hard robot cut off'); }
    });
  }
  // Messages sent after this wait until the game is really stored.
  save() {
    this.ctx.storage.put('room', this.room);
    if (this.kept < Date.now() + KEEP - DAY) this.ctx.storage.setAlarm(this.kept = Date.now() + KEEP);
  }
  async alarm() {
    for (const ws of this.ctx.getWebSockets()) ws.close(4001, 'expired');
    this.room = null; this.kept = 0;
    await this.ctx.storage.deleteAll();
  }

  get trains() { return this.room?.jeu === 'trains'; }
  get small() { return this.room?.jeu === 'relais'; }
  create(code, options) {
    if (this.room) return null;
    if (options.jeu === 'trains') return Trains.creer(this, code, options);
    if (options.jeu === 'relais') return Relay.create(this, code);
    this.room = R.createRoom(code, options);
    const seat = this.room.board ? { side: R.boardOf(this.room), token: this.room.board } : R.join(this.room, options.name);
    this.save();
    return seat;
  }
  info() { if (this.small) return { error: 'unknown' }; if (this.trains) return Trains.info(this); return this.room ? { code: this.room.code, map: this.room.map, table: !!this.room.board, seats: R.seats(this.room) } : { error: 'unknown' }; }
  join(name) {
    if (!this.room || this.small) return { error: 'unknown' };
    if (this.trains) return Trains.rejoindre(this, name);
    const seat = R.join(this.room, name);
    if (!seat) return { error: 'full' };
    this.save(); this.everyone(side => R.snapshot(this.room, side));
    return { code: this.room.code, ...seat };
  }
  redeem(key) {
    if (this.small) return { error: 'used' };
    if (this.trains) return Trains.reprendre(this, key);
    const seat = this.room && R.redeem(this.room, key); if (!seat) return { error: 'used' };
    this.save(); for (const x of this.players()) if (x.side === R.boardOf(this.room)) try { x.ws.send(JSON.stringify({ t: 'place', side: seat.side, key: null })); } catch {}
    return { code: this.room.code, ...seat };
  }
  begin() {
    R.start(this.room);
    for (const x of this.players()) if (x.held.length) R.share(this.room, [x.side, ...x.held]);
    const empty = [...this.room.seats.keys(), R.boardOf(this.room)].map(side => structuredClone(R.snapshot(this.room, side))), steps = R.deal(this.room);
    this.save();
    this.everyone(side => empty[side]); this.show(steps);
  }

  // ---------- connections
  fetch() {
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client });
  }
  players(except) {
    return this.ctx.getWebSockets().filter(ws => ws !== except && ws.readyState === WebSocket.OPEN)
      .map(ws => { const { side = -1, held = [] } = ws.deserializeAttachment() ?? {}; return { ws, side, held }; }).filter(x => x.side >= 0);
  }
  everyone(message, except) {
    for (const { ws, side } of this.players(except)) try { ws.send(JSON.stringify(message(side))); } catch {}
  }
  show(steps) { if (steps.length) this.everyone(side => ({ t: 'coups', steps: steps.map(x => R.stepFor(x, side)) })); }
  seen(ws) { return Math.max(ws.deserializeAttachment()?.at ?? 0, this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() ?? 0); }
  patience() { return +this.env.PATIENCE || PATIENCE; }
  // Since when a player is away, or null when they are here.
  away(side, except) {
    const last = Math.max(0, ...this.players(except).filter(x => x.side === side || x.held.includes(side)).map(x => this.seen(x.ws)));
    if (last > Date.now() - SILENT) return null;
    return this.room.gone[side] ??= last || Date.now();
  }
  presence(except) {
    if (!this.room) return;
    if (this.trains) return Trains.presence(this, except);
    if (this.small) return Relay.presence(this, except);
    const before = JSON.stringify(this.room.gone);
    // Time left before a robot may play for each player; null for those who are here.
    const left = this.room.seats.map((x, side) => { const t = x.kind === 'human' && x.token ? this.away(side, except) : null; return t === null ? null : Math.max(0, t + this.patience() - Date.now()); });
    if (JSON.stringify(this.room.gone) !== before) this.save();
    this.everyone(() => ({ t: 'presents', left, robots: this.room.seats.map(x => x.robot), kept: this.room.seats.map(x => x.kept ?? null), board: !this.room.board || this.players(except).some(x => x.side === R.boardOf(this.room) && this.seen(x.ws) > Date.now() - SILENT) }), except);
  }
  async webSocketMessage(ws, text) {
    let m; try { m = typeof text === 'string' && text.length < (this.small ? 6000 : 2000) ? JSON.parse(text) : null; } catch {}
    if (!m) return;
    if (this.trains) return Trains.message(this, ws, m);
    if (this.small) return Relay.message(this, ws, m);
    if (!R.thinks(this.room) || !(['coup', 'robot', 'revanche', 'relaie', 'rend', 'assis'].includes(m.t) || m.t === 'bonjour' && !this.room.state)) return this.hear(ws, m);
    // A mark kept until the hard robots have played, see the constructor.
    await this.ctx.blockConcurrencyWhile(async () => { this.ctx.storage.put('pense', true); await this.ctx.storage.sync(); });
    try { this.hear(ws, m); } finally { this.ctx.storage.delete('pense'); }
  }
  hear(ws, m) {
    const send = message => ws.send(JSON.stringify(message)), room = this.room;
    if (m.t === 'bonjour') {
      const side = room ? R.sideOf(room, m.token) : -1;
      if (side < 0) { send({ t: 'inconnu' }); return ws.close(4001, 'unknown'); }
      // Around a table a phone may hold several seats: it plays one of them at a time, and only sees that hand.
      const held = room.board && side !== R.boardOf(room) && Array.isArray(m.avec) ? m.avec.slice(0, 3).map(t => R.sideOf(room, t)).filter(k => k >= 0 && k !== R.boardOf(room) && k !== side) : [];
      ws.serializeAttachment({ side, held, at: Date.now() });
      const back = !!room.seats[side]?.robot && !room.seats[side].kept;
      for (const k of [side, ...held]) if (room.seats[k] && (room.seats[k].robot || room.gone[k] !== null)) { if (!room.seats[k].kept) room.seats[k].robot = false; room.gone[k] = null; this.save(); }
      if (held.length) R.share(room, [side, ...held]);
      // Someone back on their own phone takes their seat back from the one who shared.
      if (!held.length) for (const x of this.players(ws)) if (x.held.length && (x.side === side || x.held.includes(side))) try { x.ws.send(JSON.stringify({ t: 'repris', side })); } catch {}
      // The game begins when the last player to join is really connected.
      // At a table it waits until each player has shown where they sit.
      if (!room.state && R.ready(room) && (!room.board || room.placed)) this.begin(); else send({ ...R.snapshot(room, side), held, back });
      return this.presence();
    }
    const side = ws.deserializeAttachment()?.side ?? -1;
    if (!room || side < 0) return;
    ws.serializeAttachment({ ...ws.deserializeAttachment(), at: Date.now() });
    if (m.t === 'qui') return this.presence();
    if (room.board && this.relay(side, m, ws)) return;
    if (m.t === 'revanche' && R.finished(room)) return this.begin();
    if (m.t !== 'coup' && m.t !== 'robot') return;
    // A move made on an old picture of the game is refused, for instance a double tap.
    if (m.seq !== room.seq) return send(R.snapshot(room, side));
    if (m.t === 'robot') return this.replace(side);
    try {
      const steps = R.act(room, side, m.action);
      this.save(); this.show(steps);
    } catch (e) {
      if (!(e instanceof RuleError)) throw e;
      send({ t: 'refus', code: e.code });
    }
  }
  // At a table, the board and the phones talk to each other. Nothing here changes the game.
  relay(side, m, ws) {
    const pass = (to, message) => { for (const x of this.players()) if (to(x.side)) try { x.ws.send(JSON.stringify(message)); } catch {} };
    const BOARD = R.boardOf(this.room), turn = this.room.state?.turn, onBoard = side === BOARD;
    // A touch on the map goes to one phone only: the one of the player to move, heard last if they have two.
    if (m.t === 'assis' && onBoard) { this.room.placed = true; if (!this.room.state && R.ready(this.room)) this.begin(); return true; }
    // Taking over the seat of someone whose phone is off: allowed once that phone is really gone.
    if (m.t === 'partage' && !onBoard) {
      const seat = this.room.seats[m.side], free = seat?.kind === 'human' && seat.token && m.side !== side && this.away(m.side) !== null;
      ws.send(JSON.stringify(free ? { t: 'partage', side: m.side, token: seat.token } : { t: 'partage', side: m.side, token: null })); return true;
    }
    if (m.t === 'place' && onBoard) { const key = R.ticket(this.room, m.side); this.save(); ws.send(JSON.stringify({ t: 'place', side: m.side, key })); return true; }
    // Only the board puts a robot on a seat. The player may take back a seat that was only lent.
    if (m.t === 'relaie') {
      const how = onBoard ? m.how : null, mine = onBoard || side === m.side;
      if (mine) try { const steps = R.relieve(this.room, m.side, how, m.level); this.save(); this.presence(); if (steps.length) this.show(steps); } catch (e) { if (!(e instanceof RuleError)) throw e; }
      return true;
    }
    // Giving up: only for a player this phone holds.
    if (m.t === 'rend') {
      const { held = [] } = ws.deserializeAttachment() ?? {};
      if (!onBoard && (m.side === side || held.includes(m.side))) try { const steps = R.surrender(this.room, m.side); this.save(); this.presence(); this.show(steps); } catch (e) { if (!(e instanceof RuleError)) throw e; }
      return true;
    }
    if (m.t === 'touche' && onBoard) {
      const phone = this.players().filter(x => x.side === turn).sort((a, b) => this.seen(b.ws) - this.seen(a.ws))[0];
      phone?.ws.send(JSON.stringify({ t: 'touche', p: Number.isInteger(m.p) ? m.p : null, at: Number.isInteger(m.at) ? m.at : -1 }));
    } else if (m.t === 'passe' && onBoard) pass(to => to !== BOARD, { t: 'passe' });
    else if (m.t === 'allure' && onBoard) pass(to => to !== BOARD, { t: 'allure', v: [0, .5, 1].includes(m.v) ? m.v : 1, d: [0, 3, 5].includes(m.d) ? m.d : 5, c: m.c === true });
    else if (m.t === 'juge' && onBoard) pass(to => to !== BOARD, { t: 'juge', at: Number.isInteger(m.at) ? m.at : -1, k: Number.isInteger(m.k) ? m.k : 0 });
    else if (m.t === 'lance' && !onBoard) pass(() => true, { t: 'lance', at: Number.isInteger(m.at) ? m.at : -1 });
    else if (m.t === 'vise' && side === turn) pass(to => to === BOARD, R.aim(m));
    else return ['assis', 'touche', 'passe', 'allure', 'vise', 'lance', 'juge'].includes(m.t);
    return true;
  }
  // One player asks a robot to play for the absent one whose turn it is.
  replace(asker) {
    if (!this.room.state || R.finished(this.room)) return;
    const side = this.room.state.turn;
    if (side === asker || this.room.seats[side].kind !== 'human') return;
    const since = this.away(side);
    if (since === null || Date.now() - since < this.patience()) return this.presence();
    this.room.gone[side] = since;
    const steps = R.replace(this.room);
    this.save();
    // A device that wakes up must say hello again to take its place back.
    for (const x of this.players()) if (x.side === side || x.held.includes(side)) x.ws.close(4000, 'replaced');
    this.presence(); this.show(steps);
  }
  webSocketClose(ws) { this.presence(ws); }
  webSocketError(ws) { this.presence(ws); }
}
