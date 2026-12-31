import test from 'node:test';
import assert from 'node:assert/strict';
import { TUNES, score } from '../js/music.js';
test('each map has a tune whose melodies fill their bars and that starts over without a gap', () => {
  for (const [map, tune] of Object.entries(TUNES)) {
    for (const [name, part] of Object.entries(tune.parts)) assert.equal(part.reduce((t, [, l]) => t + l, 0), tune.roots[name].length * tune.bar, `${map} ${name}`);
    const { list, length } = score(tune);
    assert.equal(list[0].at, 0); assert.ok(length > 60 && list.every((n, i) => n.at < length && (!i || n.at >= list[i - 1].at)));
  }
});
