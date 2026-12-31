// The music behind the game: one tune for each map, composed for it and played note by note by the
// browser's synthesizer. There is nothing to download, and it starts over without a gap.
// Every line is written as pairs: step of the scale (null: silence), length in beats.
const pairs = text => text.trim().split(/\s+/).map(x => { const [n, l] = x.split(':'); return [n === '-' ? null : +n, +l]; });
const step = (scale, base) => n => base * 2 ** ((scale[((n % scale.length) + scale.length) % scale.length] + 12 * Math.floor(n / scale.length)) / 12);

const DYNASTIE = {
  // Five notes: do ré mi sol la. A flute over a zither, 4 beats to a bar.
  note: step([0, 2, 4, 7, 9], 261.6), beat: .84, bar: 4, half: 2,
  parts: {
    A: pairs('7:1.5 8:.5 7:1 5:1  6:3 -:1  5:1 4:1 5:.5 6:.5 7:1  4:3 -:1  3:1 4:.5 5:.5 6:1 7:1  8:2 7:1 6:1  5:1.5 6:.5 4:1 3:1  5:3 -:1'),
    B: pairs('9:2 8:1 7:1  8:3 -:1  7:1 6:1 7:.5 8:.5 9:1  8:2 6:2  7:1.5 6:.5 5:1 4:1  6:2 4:1 3:1  4:1 5:1 6:.5 5:.5 4:1  5:3 -:1'),
  },
  roots: { I: [-5, -4, -6, -5], A: [-5, -4, -6, -6, -7, -7, -6, -5], B: [-6, -7, -5, -4, -5, -4, -7, -5] },
  strum: [0, 3, 5, null, 7, 5, 3, null],
  // [accompaniment, melody, who plays it]
  form: [['I'], ['A', 'A', 'flute'], ['B', 'B', 'flute'], ['I'], ['A', 'A', 'strings'], ['B', 'B', 'flute']],
};
const SPQR = {
  // An old mode on ré, open fifths on a lyre, a low pipe and a frame drum, 6 beats to a bar.
  note: step([0, 2, 3, 5, 7, 9, 10], 293.7), beat: .32, bar: 6, half: 1,
  parts: {
    A: pairs('4:3 5:1 4:2  3:2 2:1 3:3  4:2 5:1 6:2 5:1  4:5 -:1  7:3 6:1 5:2  4:2 3:1 4:3  2:2 3:1 2:2 1:1  0:5 -:1'),
    B: pairs('7:2 8:1 9:3  8:2 7:1 6:3  7:2 6:1 5:2 4:1  5:5 -:1  4:2 5:1 6:3  5:2 4:1 3:3  4:1 3:1 2:1 1:2 2:1  0:5 -:1'),
  },
  roots: { I: [-7, -7, -8, -7], A: [-7, -8, -7, -7, -4, -7, -8, -7], B: [-7, -8, -5, -4, -7, -4, -8, -7] },
  strum: [0, 4, 7, 9, 7, 4],
  form: [['I'], ['A', 'A', 'flute'], ['B', 'B', 'flute'], ['A', 'A', 'strings'], ['B', 'B', 'flute'], ['I']],
};
export const TUNES = { rome: SPQR, china: DYNASTIE };

// A tune as a list of notes in the order of time, once through: { at, who, f, length, level }, in seconds.
export function score(tune) {
  const list = [], { note, beat, bar } = tune; let from = 0;
  const add = (at, who, n, length, level) => list.push({ at: at * beat, who, f: n === null ? 0 : note(n), length: length * beat, level });
  for (const [chords, melody, who] of tune.form) {
    tune.roots[chords].forEach((root, k) => {
      const t = from + k * bar;
      tune.strum.forEach((n, i) => n !== null && add(t + i / tune.half, 'pluck', root + n, 2.4 * tune.half, i ? .085 : .13));
      if (tune === DYNASTIE) { if (k % 2 === 0) add(t, 'drum', null, 1, .11); if (k === 0) add(t, 'gong', null, 1, .02); }
      else { add(t, 'drum', null, 1, .12); add(t + 3, 'drum', null, 1, .055); if (k % 2) add(t + 5, 'tap', null, 1, .035); }
    });
    if (melody) {
      let t = from;
      for (const [n, l] of tune.parts[melody]) { if (n !== null) add(t, who === 'flute' ? 'flute' : 'pluck', n, who === 'flute' ? l * .94 : Math.max(2.4 * tune.half, l), who === 'flute' ? .075 : .17); t += l; }
    }
    from += tune.roots[chords].length * bar;
  }
  list.sort((a, b) => a.at - b.at);
  return { list, length: from * beat };
}

// Plays the tune of a map until it is told otherwise. players: how each voice sounds (sound.js).
export function musician(players) {
  let bus = null, now = null, timer = 0, back = 0;
  const LEVEL = .42, ramp = (c, to, s) => { const g = bus.gain, t = c.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(to, t, s); };
  function feed(c) {
    if (!now || c.state !== 'running') return;
    // After a pause of the device the notes that were missed are let go.
    while (now.start + now.list[now.k].at < c.currentTime - .1) next();
    while (now.start + now.list[now.k].at < c.currentTime + 1.6) { const n = now.list[now.k]; players[n.who](c, now.bus, now.start + n.at + Math.random() * .012, n); next(); }
  }
  function next() { if (++now.k === now.list.length) { now.k = 0; now.start += now.length; } }
  // A little echo, as in a large room.
  function room(c, out) { const g = c.createGain(), d = c.createDelay(1), again = c.createGain(), wet = c.createGain(); d.delayTime.value = .31; again.gain.value = .34; wet.gain.value = .26; g.connect(out); g.connect(d); d.connect(again); again.connect(d); d.connect(wet); wet.connect(out); g.tail = wet; return g; }
  return {
    // map: 'rome', 'china' or null for silence.
    play(c, out, map) {
      if ((now?.map ?? null) === map) return;
      clearInterval(timer);
      if (now) { const old = now.bus, t = c.currentTime; old.gain.cancelScheduledValues(t); old.gain.setTargetAtTime(0, t, .25); setTimeout(() => { old.disconnect(); old.tail.disconnect(); }, 2500); now = bus = null; }
      if (!map) return;
      bus = room(c, out); bus.gain.value = 0; ramp(c, LEVEL, .8);
      now = { map, bus, ...score(TUNES[map]), k: 0, start: c.currentTime + .15 }; feed(c); timer = setInterval(() => feed(c), 500);
    },
    // The whole tune at once, for checking it without speakers.
    all(c, out, map, seconds) { const g = room(c, out); g.gain.value = LEVEL; for (const n of score(TUNES[map]).list) if (n.at < seconds) players[n.who](c, g, n.at, n); },
    // Steps back while something important is heard, for that many seconds.
    duck(c, seconds, to = .3) {
      if (!bus) return;
      const until = c.currentTime + seconds; if (until < back) return; back = until;
      const g = bus.gain, t = c.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(LEVEL * to, t, .12); g.setTargetAtTime(LEVEL, until, .9);
    },
  };
}
