// What each side did during the game, for the victory screen. Plain JSON, saved with the game.
const each = () => [0, 0, 0, 0];   // the last one only counts in a game with four sides
// since: the round when counting began. Later than 1 only for games saved before this existed.
export const blank = (since = 1) => ({ since, last: '', conquests: each(), fights: each(), wins: each(), killed: each(), lost: each(), dice: each(), pips: each() });

// A battle is one side attacking one province from another, however many rolls it takes.
// The attacker wins it by conquering the province, otherwise the defender does.
export function record(stats, event, attacker, round) {
  if (event.type !== 'battle') return;
  const { from, to, defender } = event, key = `${round}/${attacker}/${from}/${to}`;
  if (stats.last !== key) { stats.last = key; stats.fights[attacker]++; stats.fights[defender]++; stats.wins[defender]++; }
  if (event.conquered) { stats.conquests[attacker]++; stats.wins[attacker]++; stats.wins[defender]--; stats.last = ''; }
  stats.killed[attacker] += event.lostD; stats.lost[defender] += event.lostD;
  stats.killed[defender] += event.lostA; stats.lost[attacker] += event.lostA;
  for (const roll of event.history) for (const [side, dice] of [[attacker, roll.attack], [defender, roll.defend]])
    for (const n of dice) { stats.dice[side]++; stats.pips[side] += n; }
}
// Average die, and how unusual it is: 1 lucky, -1 unlucky, 0 ordinary (within one standard deviation).
export function luck(stats, side) {
  const n = stats.dice[side]; if (!n) return { average: null, sign: 0 };
  const z = (stats.pips[side] - 3.5 * n) / Math.sqrt(n * 35 / 12);
  return { average: stats.pips[side] / n, sign: z > 1 ? 1 : z < -1 ? -1 : 0 };
}
