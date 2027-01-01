// La connexion au serveur : mêmes adresses et même salle d'attente que Conquête, avec les messages de ce jeu.
const API = new URL('../../api/', import.meta.url), essai = new URLSearchParams(location.search).get('essai') ?? '';   // ?essai=2 : un deuxième téléphone dans le même navigateur
const CLES = 'trains-places' + essai;
export const cles = () => { try { const l = JSON.parse(localStorage.getItem(CLES)); return Array.isArray(l) ? l : []; } catch { return []; } };
const ranger = l => { try { localStorage.setItem(CLES, JSON.stringify(l.slice(0, 8))); } catch {} };
// avec : les autres places tenues par ce téléphone, [{ side, token }].
export const garderCle = (code, token, table, avec = [], side) => ranger([{ code, token, table, avec, side }, ...cles().filter(x => x.code !== code)]);
export const oublier = code => ranger(cles().filter(x => x.code !== code));
export const adresse = (plus = '') => location.origin + location.pathname + plus;
export const garderAdresse = code => history.replaceState(null, '', `?partie=${code}${essai && `&essai=${essai}`}`);
export const viderAdresse = () => history.replaceState(null, '', location.pathname + (essai && `?essai=${essai}`));
export async function appeler(chemin, donnees) {
  try { const r = await fetch(new URL(chemin, API), donnees ? { method: 'POST', body: JSON.stringify(donnees) } : {}); return await r.json(); } catch { return { error: 'network' }; }
}
export const ENNUIS = {
  network: 'Le serveur ne répond pas. Vérifiez la connexion Internet et réessayez.', busy: 'Le serveur n’a pas pu préparer la table. Réessayez.',
  used: 'Ce code a déjà servi ou a expiré. Affichez-en un nouveau sur l’iPad : Menu, Joueurs.', unknown: 'Cette partie n’existe pas ou n’existe plus. Vérifiez le code.',
  full: 'Toutes les places sont prises. Si l’une d’elles est la vôtre, l’iPad peut vous la rendre : Menu, Joueurs, puis visez le code.', code: 'Le code a 8 lettres et chiffres.',
};
export function lireLien(texte) {
  const place = /place=([A-Z0-9]{8})\.([0-9a-f]{16})/.exec(texte); if (place) return { code: place[1], cle: place[2] };
  const code = (/partie=([A-Za-z0-9]{8})/.exec(texte)?.[1] ?? texte.replace(/[\s-]/g, '')).toUpperCase();
  return /^[A-Z0-9]{8}$/.test(code) ? { code } : null;
}
// recevoir(message) : tout ce que dit le serveur, sauf les battements. etat(enLigne) : la connexion change.
export class Liaison {
  constructor(code, token, recevoir, etat, avec = []) {
    Object.assign(this, { code, token, recevoir, etat, avec, side: -1, enLigne: false, seq: -1, essais: 0, finie: false });
    this.reveil = () => document.visibilityState === 'visible' && this.verifier();
    document.addEventListener('visibilitychange', this.reveil); addEventListener('online', this.reveil); addEventListener('pageshow', this.reveil);
    this.battement = setInterval(() => { this.reveil(); if (this.enLigne && document.visibilityState === 'visible') this.dire({ t: 'qui' }); }, 25000);
    this.ouvrir();
  }
  ouvrir() {
    clearTimeout(this.encore); clearTimeout(this.pong);
    const u = new URL(`parties/${this.code}/ws`, API); u.protocol = u.protocol.replace('http', 'ws');
    const ws = this.ws = new WebSocket(u);
    ws.onopen = () => this.saluer(ws);
    ws.onclose = e => { if (ws !== this.ws) return; if (e.code === 4001) { this.fermer(); return this.recevoir({ t: e.reason === 'repris' ? 'repris' : 'inconnu' }); } this.tombee(); };
    ws.onmessage = e => {
      if (ws !== this.ws) return; clearTimeout(this.pong); if (e.data === 'pong') return;
      const m = JSON.parse(e.data);
      if (m.t === 'lache') return this.lacher(m.side);
      if (m.t === 'etat') { this.side = m.side; if (m.held && this.side < 9) { this.avec = this.avec.filter(x => m.held.includes(x.side)); this.noter(); } this.seq = m.seq; this.essais = 0; if (!this.enLigne) { this.enLigne = true; this.etat(true); } }
      if (m.t === 'coups') this.seq = m.steps.at(-1).seq;
      this.recevoir(m);
    };
    this.pong = setTimeout(() => this.tombee(), 10000);
  }
  // ---------- un téléphone pour plusieurs : il salue le serveur au nom d'une place, et nomme les autres
  saluer(ws = this.ws) { if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ t: 'bonjour', token: this.token, ...(this.avec.length ? { avec: this.avec.map(x => x.token) } : {}) })); }
  noter() { garderCle(this.code, this.token, false, this.avec, this.side); }
  ajouter(place) { if (place.side === this.side || this.avec.some(x => x.side === place.side)) return; this.avec.push(place); this.noter(); this.saluer(); }
  changer(side) { const x = this.avec.find(y => y.side === side); if (!x || !this.enLigne) return false; this.avec = [...this.avec.filter(y => y !== x), { side: this.side, token: this.token }]; this.token = x.token; this.saluer(); return true; }
  lacher(side) {
    if (side !== this.side) { this.avec = this.avec.filter(x => x.side !== side); this.noter(); return this.recevoir({ t: 'lache', side }); }
    const x = this.avec.shift(); if (!x) { this.fermer(); return this.recevoir({ t: 'repris' }); }
    this.token = x.token; this.saluer(); this.recevoir({ t: 'lache', side });
  }
  tombee() {
    clearTimeout(this.pong); clearTimeout(this.encore); const v = this.ws; this.ws = null; try { v?.close(); } catch {}
    if (this.finie) return;
    if (this.enLigne) { this.enLigne = false; this.etat(false); }
    this.encore = setTimeout(() => this.ouvrir(), Math.min(12000, 800 * 2 ** this.essais++));
  }
  verifier() {   // un appareil qui a dormi tient peut-être une connexion morte
    if (this.finie) return; if (!this.ws) { this.essais = 0; return this.ouvrir(); }
    if (this.ws.readyState !== WebSocket.OPEN) return;
    clearTimeout(this.pong); this.ws.send('ping'); this.pong = setTimeout(() => { this.essais = 0; this.tombee(); }, 5000);
  }
  dire(m) { if (this.ws?.readyState === WebSocket.OPEN) { this.ws.send(JSON.stringify(m)); return true; } return false; }
  jouer(action) { return this.enLigne && this.dire({ t: 'coup', seq: this.seq, action }); }
  fermer() {
    this.finie = true; this.enLigne = false; clearTimeout(this.encore); clearTimeout(this.pong); clearInterval(this.battement);
    document.removeEventListener('visibilitychange', this.reveil); removeEventListener('online', this.reveil); removeEventListener('pageshow', this.reveil);
    const v = this.ws; this.ws = null; try { v?.close(); } catch {}
  }
}
// Garde l'écran allumé pendant la partie, quand l'appareil le permet.
let veille = null;
export async function eveille() { try { if (document.visibilityState === 'visible' && !veille) { veille = await navigator.wakeLock?.request('screen') ?? null; veille?.addEventListener('release', () => { veille = null; }); } } catch {} }
document.addEventListener('visibilitychange', () => veille === null && eveille());
