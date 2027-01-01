// A drawer with the pieces a player has left. Used by the iPad (app.js) and by the phones (phone.js).
import * as glass from '../../js/glass.js';
export const COLOURS = [{ name: 'Rouge', c: '#d8392f' }, { name: 'Bleu', c: '#2468c4' }, { name: 'Jaune', c: '#f5ab1c', on: '#33230a' }, { name: 'Vert', c: '#1fa27c' }];
export const style = k => `--c:${COLOURS[k].c}${COLOURS[k].on ? `;--on:${COLOURS[k].on}` : ''}`, count = n => `${n}&nbsp;carré${n > 1 ? 's' : ''}`, esc = t => t.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
export const wide = c => 1 + Math.max(...c.map(p => p[0])), tall = c => 1 + Math.max(...c.map(p => p[1]));
const made = new Map(); export const forget = () => made.clear();
export function glassPiece(cells, colour, size, lift = 0) {
  const key = `${colour}${size}${lift}${cells}`; let p = made.get(key);
  if (!p) { if (made.size > 400) made.clear(); made.set(key, p = glass.piece(cells, colour, size, lift)); }
  return p;
}
export function copy({ canvas }, dpr) { const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height; c.getContext('2d').drawImage(canvas, 0, 0); c.style.width = c.width / dpr + 'px'; return c; }
// own: the pieces left. shape(i): how piece i is held. active: whether it is this player's turn. no: pieces without a place. sel, out: the piece in hand, and whether it is on the board.
// The biggest size at which every piece fits, up to `top` pixels a square. Nothing is done when the drawer already shows the same thing.
export function fill(drawer, { own, shape, colour, active, no = new Set(), sel, out, angle = 0, top, dpr }) {
  const list = [...own].sort((a, b) => shape(b).length - shape(a).length || b - a), across = Math.abs(angle) === 90, W = drawer.clientWidth - 4, H = drawer.clientHeight - 4;
  const state = [colour, active, list, W, H, top, sel, out, sel !== undefined && shape(sel), [...no]].join('|'); if (drawer.state === state) return; drawer.state = state;
  const least = Math.min(52, W / 5.2, H / 3.2); let k = top + .5, boxes = [], total;
  do {
    k -= .5; let x = 0, line = 0; total = 0;
    boxes = list.map(i => { const now = shape(i), w = Math.max(least, (across ? tall : wide)(now) * k + 7), h = Math.max(Math.min(least, 32), (across ? wide : tall)(now) * k + 7); return { i, w, h, now }; });
    for (const b of boxes) { if (x + b.w > W) { total += line; x = line = 0; } x += b.w; line = Math.max(line, b.h); }
    total += line;
  } while (total > H && k > 6);
  const size = Math.max(6, Math.round(k * dpr));
  drawer.replaceChildren(...boxes.map(({ i, w, h, now }) => {
    const b = document.createElement('button'), c = copy(glassPiece(now, colour, size), dpr); b.className = `slot${no.has(i) ? ' no' : ''}${sel === i ? ` sel${out ? ' out' : ''}` : ''}`; b.dataset.piece = i; b.tabIndex = active ? 0 : -1; b.style.cssText = `width:${w}px;height:${h}px`;
    b.setAttribute('aria-label', `Pièce de ${now.length} ${now.length > 1 ? 'carrés' : 'carré'}${no.has(i) ? ', aucune place' : ''}`); c.style.margin = '-60px'; c.style.transform = `rotate(${-angle}deg)`; b.append(c); return b;
  }));
}
