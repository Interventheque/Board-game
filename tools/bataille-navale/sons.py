# The sounds of Bataille navale, mixed from CC0 recordings: python3 sons.py <game-sound-effects>/public/sounds <@fastmotion/sfx>/sounds
# (two npm packages; the first gathers Kenney and OpenGameArt, the second is the SFX Kit by Wyzowl). Needs numpy and ffmpeg.
import numpy as np, subprocess, sys, os
R = 44100; A, B = sys.argv[1] + '/', sys.argv[2] + '/'; O = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../bataille-navale/sons/')
g = np.random.default_rng(5)
def load(f, rate=1., a=0, b=None):   # rate under 1: slower and deeper, so bigger
    d = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4').astype(float)
    d = d[int(a * R):int(b * R) if b else None]; e = np.abs(d); d = d[max(0, np.argmax(e > .08 * e.max()) - 30):]; d = np.interp(np.arange(0, len(d) - 1, rate), np.arange(len(d)), d); return d / np.abs(d).max()
def band(x, lo, hi):
    F = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / R) + 1e-9; return np.fft.irfft(F / (1 + (lo / f) ** 4) ** .5 / (1 + (f / hi) ** 4) ** .5, len(x))
def blast(n, tau, seed):   # the roar after the blow: noise whose brightness falls as it dies away
    q = np.random.default_rng(seed); t = np.arange(int(n * R)) / R; w = q.normal(size=len(t)); o = 0
    for lo, hi, k, v in ((90, 320, 1, 1.5), (320, 1100, .62, 1.), (1100, 3600, .3, .75), (3600, 11000, .12, .5)): x = band(w, lo, hi); o = o + x / x.std() * v * np.exp(-t / (tau * k))
    bumps = 1 + .35 * np.interp(t, np.arange(0, n + .05, .05), q.normal(size=len(np.arange(0, n + .05, .05)))); return o * bumps * np.minimum(1, t / .003) / 9
def debris(n, count, seed):
    q = np.random.default_rng(seed); o = np.zeros(int(n * R))
    for _ in range(count):
        i = int(q.uniform(.12, .8) ** 1.3 * len(o)); l = int(R * q.uniform(.004, .03)); x = band(q.normal(size=l + 200), q.uniform(500, 1800), 5000)[:l] * np.exp(-np.arange(l) / (l * .25)); o[i:i + l] += (x / np.abs(x).max() * q.uniform(.1, .45) * (1 - i / len(o)))[:len(o) - i]
    return o
def mix(n, parts, drive=1.6, fade=.3, lo=55, level=.92):
    o = np.zeros(int(n * R))
    for d, at, v in parts: i = int(at * R); d = d[:len(o) - i]; o[i:i + len(d)] += d * v
    o = np.tanh(band(o, lo, 15000) * drive); k = int(fade * R); o[-k:] *= np.linspace(1, 0, k) ** 1.5; return o / np.abs(o).max() * level
def save(n, x, rate='96k'):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(R), '-ac', '1', '-i', '-', '-b:a', rate, O + n + '.mp3'], input=x.astype('<f4').tobytes(), check=True)
    F = np.abs(np.fft.rfft(x)) ** 2; f = np.fft.rfftfreq(len(x), 1 / R); c = [0, 80, 200, 500, 1500, 5000, 22050]; e = [np.sqrt(np.mean(y ** 2)) for y in np.array_split(x, 10)]
    print(n.ljust(11), f'{len(x) / R:.2f}s', os.path.getsize(O + n + '.mp3'), 'bands', [round(100 * F[(f >= a) & (f < b)].sum() / F.sum()) for a, b in zip(c, c[1:])], 'level', [round(float(y), 2) for y in e])
S, W, K = A + 'opengameart/', B + 'whooshes/', A + 'sci-fi-sounds/'
shot = lambda rate: load(S + 'gunshot-1.mp3', rate, 0, .45); thunder = load(B + 'cinematic-hits/cinematic-thunder-big.flac', 1.25)
# The gun of a ship: a sharp crack, a heavy body, a short roll over the sea.
save('canon', mix(1.5, [(shot(.5), 0, 1.), (shot(.34), .004, .8), (blast(1.4, .3, 1), 0, 1.), (thunder, 0, .5), (load(S + 'thunder-1.mp3', 1.1, .5), .12, .35)], 2.2))
# The shell in flight: a roar that grows until it lands. The game plays it faster or slower to fit the flight.
t = np.arange(int(1.2 * R)) / R / 1.2; w = g.normal(size=len(t)); roar = sum(x / x.std() * v * e for x, v, e in ((band(w, 130, 520), .9, t ** 1.4), (band(w, 500, 1600), .8, t ** 2), (band(w, 1600, 6000), .5, t ** 3.2)))
fall = np.sin(2 * np.pi * np.cumsum(1500 * .42 ** t) / R) * t ** 1.5 * (1 + .3 * np.sin(2 * np.pi * 31 * t))
save('missile', mix(1.2, [(roar / 5, 0, 1.), (fall, 0, .12), (load(W + 'whoosh-slow-hard.flac', .85), .1, .5)], 1.5, .02, 110))
# A hit: not one low note, but a tearing blast, its echo and falling pieces.
for i, (r, c) in enumerate(((.42, 2), (.36, 1))):
    save(f'explosion{i}', mix(2.3, [(shot(r), 0, 1.), (shot(r * 1.5), .035, .7), (load(K + f'explosionCrunch_00{c}.mp3', .8), 0, .9), (blast(2.2, .5, 11 + i), 0, 1.35), (blast(1.2, .25, 21 + i), .09, .7), (thunder, .02, .55), (debris(2.1, 46, 31 + i), .15, .8)], 2.4, .5))
# A ship goes down: a longer blast, then the sea closes over it.
bubbles = load(S + 'bubbles-1.mp3', .6); wave = load(S + 'ocean_wave-2.mp3', .85)
save('naufrage', mix(3.8, [(shot(.28), 0, 1.), (shot(.45), .12, .7), (load(K + 'explosionCrunch_002.mp3', .6), 0, 1.), (blast(3.2, .8, 41), 0, 1.5), (thunder, 0, .7), (debris(2.6, 60, 42), .2, .8), (wave, 1.5, .42), (bubbles[:int(1.9 * R)], 1.7, .3)], 2.2, .9))
# In the water: a deep slap, the column of water, the drops.
save('plouf', mix(1.7, [(load(S + 'splash-1.mp3', .6), 0, .9), (load(S + 'splash-3.mp3', .9, .45), .03, .8), (load(S + 'splash-5.mp3', .7), .12, .5), (band(blast(.8, .16, 51), 150, 1200), 0, 1.1)], 1.5, .5, 120, .8))
