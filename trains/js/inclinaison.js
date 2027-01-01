// « Relevez pour voir » : le téléphone relevé vers soi montre la main, le téléphone à plat la cache.
// L'angle vient de la gravité, entre l'écran et la table : il reste le même peu importe de quel côté on tourne l'appareil.
// 0° : à plat, écran vers le haut. 90° : debout. 180° : à plat, écran vers la table. Passé DOS, tout se cache aussi.
// iPhone et Android donnent la même mesure avec des signes contraires : sens la remet à l'endroit.
// Montrer attend un court instant, cacher est immédiat, et les deux angles sont différents pour que l'écran ne clignote pas.
// Baisser un peu le téléphone suffit à cacher : BAISSE degrés sous la position tenue (tenu), même s'il reste bien relevé. Pour revoir la main, on le relève de REMONTE degrés depuis le plus bas (bas).
// La position tenue suit la main : vite en montant (MONTE), lentement en descendant (DESCEND), pour qu'un lent changement de posture ne cache rien.
export const CRANS = [{ nom: 'Peu relevé', montre: 30, cache: 21 }, { nom: 'Normal', montre: 42, cache: 32 }, { nom: 'Bien relevé', montre: 56, cache: 46 }];
const ATTENTE = 260, LISSAGE = 90, SILENCE = 1500, PAS = 30, DOS = 150, BAISSE = 15, REMONTE = 8, MONTE = 700, DESCEND = 6000, CLE = 'trains-inclinaison';
export class Inclinaison {
  // quand() : la main vient de se montrer ou de se cacher. suivre(angle) : chaque lecture, pour le réglage.
  constructor(quand, heure = () => performance.now()) {
    let r = {}; try { r = JSON.parse(localStorage.getItem(CLE)) ?? {}; } catch {}
    Object.assign(this, { quand, heure, actif: r.actif !== false, cran: CRANS[r.cran] ? r.cran : 1, permis: r.permis === true, releve: false, angle: null, g: null, depuis: null, tenu: 0, bas: null, lu: 0, suivre: null });
    const M = globalThis.DeviceMotionEvent; this.demande = typeof M?.requestPermission === 'function'; this.sens = this.demande || /iP(hone|ad|od)/.test(globalThis.navigator?.userAgent ?? '') ? -1 : 1;
    this.etat = !M ? 'absent' : this.demande ? 'demander' : 'attente';   // puis « ok » quand le capteur répond, « refuse » si la personne dit non
    this.lire = e => this.lecture(e.accelerationIncludingGravity); this.garde = setInterval(() => this.verifier(), 500); this.garde.unref?.();
    if (this.etat === 'attente') this.ecouter();
  }
  detruire() { clearInterval(this.garde); removeEventListener('devicemotion', this.lire); }
  noter() { try { localStorage.setItem(CLE, JSON.stringify({ actif: this.actif, cran: this.cran, permis: this.permis })); } catch {} }
  ecouter() { removeEventListener('devicemotion', this.lire); addEventListener('devicemotion', this.lire); }
  // iPhone : la permission se demande pendant un toucher. Sans elle, tout reste caché et le bouton à maintenir sert encore.
  async permission() {
    if (!this.demande || this.enDemande) return; this.enDemande = true; let r = 'denied';
    try { r = await globalThis.DeviceMotionEvent.requestPermission(); } catch { r = 'plus tard'; }
    this.enDemande = false; if (r === 'granted') { this.permis = true; if (this.etat !== 'ok') this.etat = 'attente'; this.ecouter(); } else if (r === 'denied') { this.permis = false; this.etat = 'refuse'; this.cacher(); } this.noter(); this.quand();
  }
  get marche() { return this.actif && this.etat === 'ok'; }
  get voit() { return this.marche && this.releve; }
  regler(k, x) { this[k] = x; this.releve = false; this.depuis = this.bas = null; this.noter(); this.quand(); }
  cacher() { this.depuis = this.bas = null; this.g = null; if (this.releve) { this.releve = false; this.quand(); } }
  verifier() { if (this.etat === 'ok' && this.heure() - this.lu > SILENCE) { this.etat = 'attente'; this.releve = true; this.cacher(); } }   // le capteur se tait : on cache
  lecture(a) {
    if (!a || a.x === null || a.z === null || a.z === undefined || !Number.isFinite(a.x + a.y + a.z)) return; const t = this.heure(), n = Math.hypot(a.x, a.y, a.z); if (n < 3 || this.g && t - this.lu < PAS) return;   // en chute libre, pas de gravité à lire
    const dt = Math.max(1, t - this.lu), k = this.g ? 1 - Math.exp(-dt / LISSAGE) : 1, g = this.g ?? [0, 0, 0]; this.g = [g[0] + (a.x - g[0]) * k, g[1] + (a.y - g[1]) * k, g[2] + (a.z - g[2]) * k]; this.lu = t;
    this.angle = Math.acos(Math.max(-1, Math.min(1, this.sens * this.g[2] / (Math.hypot(...this.g) || 1)))) * 180 / Math.PI; const neuf = this.etat !== 'ok'; this.etat = 'ok';
    const { montre, cache } = CRANS[this.cran], avant = this.releve;
    if (this.releve) {
      const a = Math.min(90, this.angle); this.tenu += (a - this.tenu) * (1 - Math.exp(-dt / (a > this.tenu ? MONTE : DESCEND)));   // au-delà de 90°, on est couché : revenir vers 90° n'est pas baisser
      if (this.angle < cache || a < this.tenu - BAISSE || this.angle > DOS + 8) { this.releve = false; this.depuis = null; this.bas = this.angle; }
    } else {
      if (this.bas !== null) this.bas = Math.min(this.bas, this.angle);
      if (this.angle > montre && this.angle < DOS && (this.bas === null || this.angle > Math.min(90, this.bas + REMONTE))) { this.depuis ??= t; if (t - this.depuis >= ATTENTE) { this.releve = true; this.tenu = Math.min(90, this.angle); } } else this.depuis = null;
    }
    if (this.releve !== avant || neuf) this.quand(); this.suivre?.(this.angle, this.releve);
  }
}
