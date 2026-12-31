// The online server, on Cloudflare. The files of the game are served as they are;
// only /api/ comes here. Each game lives in its own Durable Object, which checks
// every move, rolls the dice and tells each player what they may see.
import { DurableObject } from 'cloudflare:workers';
import * as R from './room.js';
import { RuleError } from '../js/rules.js';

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
    const answer = more === 'rejoindre' && post ? await room.join((await body(request)).name) : !more ? await room.info() : { error: 'notFound' };
    return json(answer, answer.error ? answer.error === 'full' ? 409 : 404 : 200);
  },
};

export class Partie extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => { this.room = await ctx.storage.get('room') ?? null; this.kept = await ctx.storage.getAlarm() ?? 0; });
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

  create(code, options) {
    if (this.room) return null;
    this.room = R.createRoom(code, options);
    const seat = R.join(this.room, options.name);
    this.save();
    return seat;
  }
  info() { return this.room ? { code: this.room.code, seats: R.seats(this.room) } : { error: 'unknown' }; }
  join(name) {
    if (!this.room) return { error: 'unknown' };
    const seat = R.join(this.room, name);
    if (!seat) return { error: 'full' };
    this.save(); this.everyone(side => R.snapshot(this.room, side));
    return { code: this.room.code, ...seat };
  }
  begin() {
    R.start(this.room);
    const empty = [0, 1, 2].map(side => structuredClone(R.snapshot(this.room, side))), steps = R.deal(this.room);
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
      .map(ws => ({ ws, side: ws.deserializeAttachment()?.side ?? -1 })).filter(x => x.side >= 0);
  }
  everyone(message, except) {
    for (const { ws, side } of this.players(except)) try { ws.send(JSON.stringify(message(side))); } catch {}
  }
  show(steps) { if (steps.length) this.everyone(side => ({ t: 'coups', steps: steps.map(x => R.stepFor(x, side)) })); }
  seen(ws) { return Math.max(ws.deserializeAttachment()?.at ?? 0, this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() ?? 0); }
  patience() { return +this.env.PATIENCE || PATIENCE; }
  // Since when a player is away, or null when they are here.
  away(side, except) {
    const last = Math.max(0, ...this.players(except).filter(x => x.side === side).map(x => this.seen(x.ws)));
    if (last > Date.now() - SILENT) return null;
    return this.room.gone[side] ??= last || Date.now();
  }
  presence(except) {
    if (!this.room) return;
    const before = JSON.stringify(this.room.gone);
    // Time left before a robot may play for each player; null for those who are here.
    const left = this.room.seats.map((x, side) => { const t = x.kind === 'human' && x.token ? this.away(side, except) : null; return t === null ? null : Math.max(0, t + this.patience() - Date.now()); });
    if (JSON.stringify(this.room.gone) !== before) this.save();
    this.everyone(() => ({ t: 'presents', left, robots: this.room.seats.map(x => x.robot) }), except);
  }
  webSocketMessage(ws, text) {
    let m; try { m = typeof text === 'string' && text.length < 2000 ? JSON.parse(text) : null; } catch {}
    if (!m) return;
    const send = message => ws.send(JSON.stringify(message)), room = this.room;
    if (m.t === 'bonjour') {
      const side = room ? R.sideOf(room, m.token) : -1;
      if (side < 0) { send({ t: 'inconnu' }); return ws.close(4001, 'unknown'); }
      ws.serializeAttachment({ side, at: Date.now() });
      const seat = room.seats[side], back = seat.robot;
      if (back || room.gone[side] !== null) { seat.robot = false; room.gone[side] = null; this.save(); }
      // The game begins when the last player to join is really connected.
      if (!room.state && R.ready(room)) this.begin(); else send({ ...R.snapshot(room, side), back });
      return this.presence();
    }
    const side = ws.deserializeAttachment()?.side ?? -1;
    if (!room || side < 0) return;
    ws.serializeAttachment({ side, at: Date.now() });
    if (m.t === 'qui') return this.presence();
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
    for (const x of this.players()) if (x.side === side) x.ws.close(4000, 'replaced');
    this.presence(); this.show(steps);
  }
  webSocketClose(ws) { this.presence(ws); }
  webSocketError(ws) { this.presence(ws); }
}
