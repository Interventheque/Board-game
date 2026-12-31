// A throw of dice inside any element: they tumble, then land on the given values.
// throwDice(box, values, side, { ms }) returns a promise that ends when they lie still.
const TINT = ['#a3181d', '#1a4a94', '#ece4d2'], EDGE = ['#fff3d6', '#fff3d6', '#33261a'];
const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
const REST = [[-14, 0], [9, -18], [21, 4]];
export const settled = (n, side) => `<svg class="die" viewBox="0 0 34 34" role="img" aria-label="${n}"><rect width="34" height="34" rx="7" fill="${TINT[side]}"/>${PIPS[n].map(k => `<circle cx="${8.5 + (k - 1) % 3 * 8.5}" cy="${8.5 + Math.floor((k - 1) / 3) * 8.5}" r="3" fill="${EDGE[side]}"/>`).join('')}</svg>`;
export async function throwDice(box, values, side, { ms = 1000 } = {}) {
  const put = faces => { box.innerHTML = faces.map((n, i) => `<i style="transform:translateY(${REST[i][1]}px) rotate(${REST[i][0]}deg)">${settled(n, side)}</i>`).join(''); };
  put(values); if (!ms) return;
  const any = () => 1 + Math.floor(Math.random() * 6);
  await Promise.all([...box.children].map(async (die, i) => {
    const spin = setInterval(() => { die.innerHTML = settled(any(), side); }, 90), [turn, y] = REST[i];
    const fall = die.animate([{ transform: `translate(${60 - i * 40}px, 170px) rotate(${-500 - i * 90}deg) scale(1.3)` }, { transform: `translate(0, ${y - 70}px) rotate(${turn - 170}deg) scale(1.15)`, offset: .55 }, { transform: `translate(0, ${y + 6}px) rotate(${turn - 25}deg)`, offset: .82 }, { transform: `translateY(${y}px) rotate(${turn}deg)` }], { duration: ms - 120 * (2 - i), easing: 'ease-out' });
    setTimeout(() => { clearInterval(spin); die.innerHTML = settled(values[i], side); }, ms * .72);
    await fall.finished.catch(() => {});
  }));
}
