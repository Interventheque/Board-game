// TEMPORARY test bench: the page talks to a server held by its parent window instead of the real one.
(() => {
  addEventListener('DOMContentLoaded', () => document.body.setAttribute('aria-hidden', 'true'));
  if (navigator.serviceWorker) navigator.serviceWorker.register = () => Promise.reject(new Error('banc'));
  const P = parent, F = P.FAST || 1, me = window.frameElement, log = e => P.trouble(`${me.id}: ${e}`);
  addEventListener('error', e => log(e.message + ' ' + (e.error?.stack ?? '').split('\n')[1])); addEventListener('unhandledrejection', e => log('promise ' + (e.reason?.stack ?? e.reason)));
  const st = window.setTimeout; window.setTimeout = (f, ms = 0, ...a) => st(f, ms / F, ...a); const an = Element.prototype.animate; Element.prototype.animate = function (k, o) { return an.call(this, k, { ...o, duration: (o.duration ?? 0) / F, delay: (o.delay ?? 0) / F }); };
  const real = window.fetch; window.fetch = async (u, o) => { const p = new URL(u, location).pathname; if (!p.includes('/api/')) return real(u, o); if (P.OFFLINE) throw new Error('offline'); const r = p.endsWith('/etat') ? { online: true } : P.room(); return new Response(JSON.stringify(r)); };
  window.WebSocket = class { static OPEN = 1; constructor() { this.readyState = 0; this.got = []; st(() => { if (P.OFFLINE) return this.onclose?.({ code: 1006 }); this.readyState = 1; P.connect(this, me.id); this.onopen?.(); }, 10); } send(t) { if (t === 'ping') return st(() => this.onmessage?.({ data: 'pong' }), 5); P.hear(this, JSON.parse(t)); } close() { if (this.readyState === 3) return; this.readyState = 3; P.gone(this); } };
})();
