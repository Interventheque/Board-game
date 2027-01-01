// The small games at a table: the iPad plays the game, phones around it show a player's panel. Messages go through server/relay.js.
const API = new URL('../api/', import.meta.url);
export const TABLE = 9;
async function call(path, data) { const stop = new AbortController(), t = setTimeout(() => stop.abort(), 5000); try { const r = await fetch(new URL(path, API), { cache: 'no-store', signal: stop.signal, ...data && { method: 'POST', body: JSON.stringify(data) } }); return r.ok ? await r.json() : null; } catch { return null; } finally { clearTimeout(t); } }
export const online = async () => !!(await call('etat'))?.online;
export const newRoom = () => call('parties', { jeu: 'relais' });   // { code, token, keys } or null
// hear(message): { t: 'dis', side, m } something said, { t: 'ici', here } who is connected, { t: 'inconnu' } the room is gone.  state(on): connected or not.
export class Link {
  constructor(code, token, hear, state) {
    Object.assign(this, { code, token, hear, state, on: false, tries: 0, done: false });
    this.wake = () => document.visibilityState === 'visible' && this.check(); this.off = [[document, 'visibilitychange'], [window, 'online'], [window, 'pageshow']]; for (const [o, e] of this.off) o.addEventListener(e, this.wake);
    this.beat = setInterval(() => { this.wake(); if (this.on && document.visibilityState === 'visible') this.send({ t: 'qui' }); }, 25000);
    this.open();
  }
  open() {
    clearTimeout(this.again); clearTimeout(this.pong);
    const u = new URL(`parties/${this.code}/ws`, API); u.protocol = u.protocol.replace('http', 'ws'); const ws = this.ws = new WebSocket(u);
    ws.onopen = () => ws.send(JSON.stringify({ t: 'bonjour', token: this.token }));
    ws.onclose = e => { if (ws !== this.ws) return; if (e.code === 4001) { this.close(); return this.hear({ t: 'inconnu' }); } this.fell(); };
    ws.onmessage = e => {
      if (ws !== this.ws) return; clearTimeout(this.pong); if (e.data === 'pong') return; const m = JSON.parse(e.data);
      if (m.t === 'etat') { this.side = m.side; this.tries = 0; this.on = true; return this.state(true); }
      if (m.t !== 'inconnu') this.hear(m);
    };
    this.pong = setTimeout(() => this.fell(), 10000);
  }
  fell() {
    clearTimeout(this.pong); clearTimeout(this.again); const old = this.ws; this.ws = null; try { old?.close(); } catch {}
    if (this.done) return; if (this.on) { this.on = false; this.state(false); }
    this.again = setTimeout(() => this.open(), Math.min(10000, 700 * 2 ** this.tries++));
  }
  check() {   // a device that slept may hold a dead connection
    if (this.done) return; if (!this.ws) { this.tries = 0; return this.open(); } if (this.ws.readyState !== WebSocket.OPEN) return;
    clearTimeout(this.pong); this.ws.send('ping'); this.pong = setTimeout(() => { this.tries = 0; this.fell(); }, 5000);
  }
  send(m) { if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m)); }
  say(m) { if (this.on) this.send({ t: 'dis', m }); }
  whisper(to, m) { if (this.on) this.send({ t: 'dis', to, m }); }   // from the iPad to one side only
  close() { this.done = true; this.on = false; clearTimeout(this.again); clearTimeout(this.pong); clearInterval(this.beat); for (const [o, e] of this.off) o.removeEventListener(e, this.wake); const old = this.ws; this.ws = null; try { old?.close(); } catch {} }
}
