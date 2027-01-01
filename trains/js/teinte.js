// La couleur de la page autour de l'écran de jeu : barres du navigateur, encoche, et ce qu'on voit quand on tire la page.
// Selon la version, Safari lit theme-color, le fond de la page, ou les bandes fixes du haut et du bas (trains.css).
export const TEINTES = [['#8a1d22', '#4b0d11'], ['#41434d', '#1a1b20'], ['#7d828c', '#43474f'], ['#86208a', '#480d4b']], REPOS = ['#26241f', '#171613'];
let avant = '';
export function teindre(haut, bas = haut) {
  if (avant === haut + bas) return; avant = haut + bas;
  const r = document.documentElement; r.style.setProperty('--haut', haut); r.style.setProperty('--bas', bas); r.style.backgroundColor = document.body.style.backgroundColor = bas;
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = haut;
}
