// The music behind the game: one tune for each map, composed for it and played note by note by the
// browser. The strings are computed as real ones move, from a pluck that runs along them and dies away. There is nothing to download, and it starts over without a gap.
// Every line is written as pairs: step of the scale (null: silence), length in beats.
const pairs = text => text.trim().split(/\s+/).map(x => { const [n, l] = x.split(':'); return [n === '-' ? null : +n, +l]; });
const step = (scale, base) => n => base * 2 ** ((scale[((n % scale.length) + scale.length) % scale.length] + 12 * Math.floor(n / scale.length)) / 12);

const DYNASTIE = {
  // Five notes: do ré mi sol la. A flute over a zither, 4 beats to a bar.
  note: step([0, 2, 4, 7, 9], 261.6), beat: .84, bar: 4, half: 2, plain: true,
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
  // An old mode on ré: open fifths on a lyre with gut strings, a pipe and a frame drum, 6 beats to a bar.
  note: step([0, 2, 3, 5, 7, 9, 10], 293.7), beat: .37, bar: 6, half: 1, octave: 7, rest: .22, echo: .6,
  string: { soft: .26, ring: 2.8, pick: .31, open: 2600 }, flute: { parts: [.22, .07, .03, .01], level: .06 },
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
// The flute gets whole phrases, sung in one breath: { who: 'song', notes: [{ at, f, length }] }.
// Nobody plays like a clock: each note is a little early or late, and the loudness breathes with the phrases.
export function score(tune) {
  if (tune.plain) return plainly(tune);
  const list = [], { note, beat, bar } = tune; let from = 0, seed = 7;
  const chance = () => (seed = seed * 16807 % 2147483647) / 2147483647, loose = k => (chance() + chance() - 1) * k;
  const add = (at, who, n, length, level) => list.push({ at: Math.max(0, at * beat + loose(at ? .022 : 0)), who, f: n === null ? 0 : note(n), length: length * beat, level: level * (1 + loose(.16)) });
  for (const [chords, melody, who] of tune.form) {
    const roots = tune.roots[chords];
    roots.forEach((root, k) => {
      const t = from + k * bar, swell = .82 + .28 * Math.sin((k % 4 + .5) / 4 * Math.PI);
      tune.strum.forEach((n, i) => n !== null && (i === 0 || !melody || chance() > tune.rest) && add(t + i / tune.half, 'string', root + n, 1, (i ? .5 : .8) * swell * (melody ? .8 : 1)));
      if (k % 2 === 0) add(t, 'pad', root, bar * 2.15, .5);
      add(t, 'drum', null, 1, k % 2 ? .35 : .6);
      if (k % 4 === 3) add(t + 3, 'drum', null, 1, .3);
    });
    if (melody) {
      let t = from, song = null;
      for (const [n, l] of tune.parts[melody]) {
        if (n === null) song = null;
        else if (who === 'flute') {
          if (!song) list.push(song = { at: Math.max(0, t * beat - .02), who: 'song', level: 1, notes: [] });
          song.notes.push({ at: t * beat - song.at + (song.notes.length ? loose(.03) : 0), f: note(n), length: l * beat });
          if (l * beat > 1.6) song = null;   // after a long note, a breath
        } else { add(t, 'string', n, 1, 1.05); if (l >= bar / 2) add(t + .06, 'string', n - tune.octave, 1, .5); }
        t += l;
      }
    }
    from += roots.length * bar;
  }
  list.sort((a, b) => a.at - b.at);
  return { list, length: from * beat };
}

// The tune of Dynastie keeps the clear voices of the synthesizer and an even beat: Jay preferred it so.
function plainly({ note, beat, bar, form, roots, strum, half, parts }) {
  const list = []; let from = 0;
  const add = (at, who, n, length, level) => list.push({ at: at * beat, who, f: n === null ? 0 : note(n), length: length * beat, level });
  for (const [chords, melody, who] of form) {
    roots[chords].forEach((root, k) => {
      const t = from + k * bar;
      strum.forEach((n, i) => n !== null && add(t + i / half, 'pluck', root + n, 2.4 * half, i ? .085 : .13));
      if (k % 2 === 0) add(t, 'drum', null, 1, .11); if (k === 0) add(t, 'gong', null, 1, .02);
    });
    if (melody) { let t = from; for (const [n, l] of parts[melody]) { if (n !== null) who === 'flute' ? add(t, 'flute', n, l * .94, .075) : add(t, 'pluck', n, Math.max(2.4 * half, l), .17); t += l; } }
    from += roots[chords].length * bar;
  }
  list.sort((a, b) => a.at - b.at);
  return { list, length: from * beat };
}

// ---------- the instruments
const filter = (c, type, f, q = .7, gain = 0) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.gain.value = gain; return n; };
const chain = (...nodes) => { nodes.reduce((a, b) => (a.connect(b), b)); return nodes[0]; };
// One string, plucked: noise as long as one wave goes round and round, and loses its brightness on the way.
const strings = new Map();
function string(c, f, { soft, ring, pick }) {
  const key = `${c.sampleRate}/${f.toFixed(1)}/${soft}`; if (strings.has(key)) return strings.get(key);
  const rate = c.sampleRate, n = Math.floor(rate * ring), buffer = c.createBuffer(1, n, rate), y = buffer.getChannelData(0);
  const turn = rate / f - .5, N = Math.floor(turn), part = turn - N, keep = 10 ** (-3 / (f * ring * 1.1)), wave = new Float32Array(N + 2), away = Math.max(1, Math.round(N * pick));
  let low = 0, seed = 11; for (let i = 0; i < N; i++) { seed = seed * 16807 % 2147483647; low += (seed / 1073741823 - 1 - low) * soft; wave[i] = low; }
  const mean = wave.reduce((a, b) => a + b, 0) / N;
  let last = 0, before = 0, most = 0;
  for (let i = 0; i < n; i++) {
    const x = i < N ? wave[i] - mean : 0, comb = i >= away && i - away < N ? wave[i - away] - mean : 0, a = i > N ? y[i - N] : 0, b = i > N + 1 ? y[i - N - 1] : 0, back = .5 * ((1 - part) * a + part * b + last);
    last = (1 - part) * a + part * b; y[i] = x - comb * .8 + keep * back; before = Math.abs(y[i]); if (before > most) most = before;
  }
  for (let i = 0; i < n; i++) y[i] *= Math.min(1, i / (rate * .002)) * Math.min(1, (n - i) / (rate * .3)) / most;
  strings.set(key, buffer); return buffer;
}
// The echo of a large stone room: a noise that dies away, darker and darker.
function hall(c, seconds) {
  const n = Math.floor(c.sampleRate * seconds), b = c.createBuffer(2, n, c.sampleRate);
  for (const k of [0, 1]) { const d = b.getChannelData(k); let low = 0; for (let i = 0; i < n; i++) { const t = i / n; low += (Math.random() * 2 - 1 - low) * (.55 * (1 - t) ** 2 + .05); d[i] = low * (1 - t) ** 3 * Math.min(1, i / 500); } }
  const v = c.createConvolver(); v.buffer = b; return v;
}
let air = null;
function breath(c) { if (air?.sampleRate !== c.sampleRate) { air = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = air.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const n = c.createBufferSource(); n.buffer = air; n.loop = true; return n; }
const PLAY = {
  string(c, to, t, { f, level }, tune) {
    const n = c.createBufferSource(), g = c.createGain(); n.buffer = string(c, f, tune.string); g.gain.value = level * .15 * Math.min(1, (330 / f) ** .3);
    n.connect(g); g.connect(to.body); n.start(t);
  },
  // One breath: a single tone that slides from note to note, swells on the long ones and only then trembles.
  song(c, to, t, { notes }, tune) {
    const o = c.createOscillator(), g = c.createGain(), shake = c.createOscillator(), depth = c.createGain(), wind = breath(c), hush = filter(c, 'bandpass', notes[0].f * 2, 2.5), soft = c.createGain(), end = notes.at(-1).at + notes.at(-1).length;
    o.setPeriodicWave(c.createPeriodicWave(new Float32Array(6), new Float32Array([0, 1, ...tune.flute.parts]))); shake.frequency.value = 4.7; shake.connect(depth); depth.connect(o.detune);
    g.gain.setValueAtTime(0, t); depth.gain.setValueAtTime(0, t);
    notes.forEach((n, i) => {
      const at = t + n.at, k = tune.flute.level * (.86 + .1 * Math.sin(i * 1.7)), stop = i + 1 < notes.length ? t + notes[i + 1].at : t + end;
      i ? o.frequency.setTargetAtTime(n.f, at, .016) : o.frequency.setValueAtTime(n.f, at); hush.frequency.setTargetAtTime(n.f * 2, at, .02);
      if (i) g.gain.setTargetAtTime(k * .72, at - .03, .018);
      g.gain.setTargetAtTime(k, at + .015, i ? .05 : .075); if (stop - at > .7) g.gain.setTargetAtTime(k * 1.16, at + .3, .3);
      depth.gain.setTargetAtTime(0, at, .03); if (stop - at > .55) depth.gain.setTargetAtTime(13, at + .32, .25);
    });
    g.gain.setTargetAtTime(0, t + end - .16, .11);
    chain(o, filter(c, 'lowpass', 3200), g, to.air); soft.gain.value = .11; chain(wind, hush, soft, g);
    for (const n of [o, shake, wind]) { n.start(t); n.stop(t + end + .7); }
  },
  // Low strings held under the rest, that melt into each other.
  pad(c, to, t, { f, length, level }) {
    const g = c.createGain(), low = filter(c, 'lowpass', 520); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level * .034, t + length * .4); g.gain.linearRampToValueAtTime(0, t + length); low.connect(g); g.connect(to.air);
    for (const [k, cents] of [[1, -5], [1, 5], [1.5, 3]]) { const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = f * k; o.detune.value = cents; o.connect(low); o.start(t); o.stop(t + length + .05); }
  },
  // A skin struck with the flat of the hand.
  drum(c, to, t, { level }) {
    for (const [f, l, k] of [[84, .5, .16], [133, .26, .06]]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(f * 1.18, t); o.frequency.exponentialRampToValueAtTime(f, t + .06); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(k * level, t + .006); g.gain.exponentialRampToValueAtTime(.0002, t + l); o.connect(g); g.connect(to.body); o.start(t); o.stop(t + l + .02); }
    const n = breath(c), g = c.createGain(); g.gain.setValueAtTime(.05 * level, t); g.gain.exponentialRampToValueAtTime(.0002, t + .07); chain(n, filter(c, 'lowpass', 420), g, to.body); n.start(t, .3); n.stop(t + .1);
  },
};
// The place where they play: out is where it is heard.
function stage(c, out, tune) {
  if (tune.plain) { const g = c.createGain(), d = c.createDelay(1), again = c.createGain(), wet = c.createGain(); d.delayTime.value = .31; again.gain.value = .34; wet.gain.value = .26; g.connect(out); g.connect(d); d.connect(again); again.connect(d); d.connect(wet); wet.connect(out); return { gain: g.gain, plain: g, close() { g.disconnect(); wet.disconnect(); } }; }
  const all = c.createGain(), body = c.createGain(), far = hall(c, 2.6), wet = c.createGain(); wet.gain.value = tune.echo;
  chain(body, filter(c, 'peaking', 230, 1.1, 4), filter(c, 'peaking', 480, 1.4, 2), filter(c, 'lowpass', tune.string.open), all); all.connect(out); chain(all, far, wet, out);
  return { gain: all.gain, body, air: all, close() { all.disconnect(); wet.disconnect(); } };
}

// Plays the tune of a map until it is told otherwise. plain: the voices of the synthesizer (sound.js).
export function musician(plain) {
  let bus = null, now = null, timer = 0, back = 0;
  const LEVEL = .5, voice = (c, to, t, n, tune) => tune.plain ? plain[n.who](c, to.plain, t + Math.random() * .012, n) : PLAY[n.who](c, to, t, n, tune);
  function feed(c) {
    if (!now || c.state !== 'running') return;
    // After a pause of the device the notes that were missed are let go.
    while (now.start + now.list[now.k].at < c.currentTime - .1) next();
    while (now.start + now.list[now.k].at < c.currentTime + 1.6) { const n = now.list[now.k]; voice(c, now.bus, Math.max(c.currentTime, now.start + n.at), n, now.tune); next(); }
  }
  function next() { if (++now.k === now.list.length) { now.k = 0; now.start += now.length; } }
  return {
    // map: 'rome', 'china' or null for silence.
    play(c, out, map) {
      if ((now?.map ?? null) === map) return;
      clearInterval(timer);
      if (now) { const old = now.bus, t = c.currentTime; old.gain.cancelScheduledValues(t); old.gain.setTargetAtTime(0, t, .25); setTimeout(() => old.close(), 4000); now = bus = null; }
      if (!map) return;
      const tune = TUNES[map]; bus = stage(c, out, tune); bus.gain.value = 0; bus.gain.setTargetAtTime(LEVEL, c.currentTime, .8); back = 0;
      now = { map, tune, bus, ...score(tune), k: 0, start: c.currentTime + .15 }; feed(c); timer = setInterval(() => feed(c), 500);
    },
    // The whole tune at once, for checking it without speakers.
    all(c, out, map, seconds) { const tune = TUNES[map], to = stage(c, out, tune); to.gain.value = LEVEL; for (const n of score(tune).list) if (n.at < seconds) voice(c, to, n.at, n, tune); },
    // Steps back while something important is heard, for that many seconds.
    duck(c, seconds, to = .3) {
      if (!bus) return;
      const until = c.currentTime + seconds; if (until < back) return; back = until;
      const g = bus.gain, t = c.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(LEVEL * to, t, .12); g.setTargetAtTime(LEVEL, until, .9);
    },
  };
}
