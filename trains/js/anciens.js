// Pour les téléphones moins récents (Chrome et Samsung Internet avant 93, Safari avant 15.4) : deux fonctions qui leur manquent.
for (const C of [Array, String]) if (!C.prototype.at) Object.defineProperty(C.prototype, 'at', { value(n) { n = Math.trunc(n) || 0; return this[n < 0 ? n + this.length : n]; }, writable: true, configurable: true });
if (!Object.hasOwn) Object.hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
