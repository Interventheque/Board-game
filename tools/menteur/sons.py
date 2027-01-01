"""Les bruits de Menteur, montés à partir de vrais enregistrements déjà dans les autres jeux (Kenney, CC0) : le jeton posé de Block-S et les chocs de bois de Corridor.
Lancer depuis la racine : python3 tools/menteur/sons.py   (numpy, ffmpeg)
des.mp3 : cinq dés secoués dans un gobelet, qui se pose sur la table. Les secousses tombent toutes les 110 ms et le gobelet se pose à 660 ms : ce sont les temps de l'animation (js/sound.js)."""
import subprocess, numpy as np
R = 44100; rnd = np.random.default_rng(5)
def lire(f):
    d = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4').astype(float)
    i = np.argmax(np.abs(d) > .08 * np.abs(d).max()); return d[max(0, i - 20):] / np.abs(d).max()
ton = lambda d, r: np.interp(np.arange(0, len(d) - 1, r), np.arange(len(d)), d)   # r > 1 : plus aigu et plus court
def court(d, ms): n = min(len(d), int(ms * R / 1000)); d = d[:n].copy(); d *= np.exp(-np.arange(n) / (n * .3)); return d
def grave(x, f): F = np.fft.rfft(x); h = np.fft.rfftfreq(len(x), 1 / R); return np.fft.irfft(F / (1 + (h / f) ** 4) ** .5, len(x))
jeton, pas, pose = lire('block-s/sounds/place.wav'), lire('corridor/sons/pas.mp3'), lire('corridor/sons/pose.mp3')
def ecrire(nom, x, crete):
    x = x * crete / np.abs(x).max(); k = int(.03 * R); x[-k:] *= np.linspace(1, 0, k)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(R), '-ac', '1', '-i', '-', '-b:a', '96k', 'menteur/sons/' + nom], input=x.astype('<f4').tobytes(), check=True)
def met(o, d, t, v): i = int(t * R); m = min(len(d), len(o) - i); o[i:i + m] += d[:m] * v
o = np.zeros(int(.9 * R))
for k in range(6):   # une secousse : les dés frappent le cuir presque ensemble, puis se cognent entre eux
    t = k * .11
    for i in range(7): met(o, court(ton(jeton, rnd.uniform(1.1, 1.75)), rnd.uniform(28, 48)), t + (0 if i == 0 else abs(rnd.normal(0, .016)) + rnd.uniform(0, .03)), rnd.uniform(.35, .9) * (1 if i else 1.1))
    met(o, court(ton(pas, rnd.uniform(.8, 1.05)), 55), t, .5)
o = grave(o, 4200)   # le cuir étouffe un peu
met(o, grave(court(ton(pose, .72), 240), 2600), .66, .95)
for i in range(4): met(o, court(ton(jeton, rnd.uniform(1.0, 1.4)), 40), .675 + rnd.uniform(0, .06), rnd.uniform(.25, .5))
ecrire('des.mp3', o, .85)
c = np.zeros(int(.2 * R)); met(c, court(ton(jeton, 1.15), 90), 0, 1); met(c, court(ton(pas, 1.25), 90), .001, .6); ecrire('clac.mp3', c, .7)
