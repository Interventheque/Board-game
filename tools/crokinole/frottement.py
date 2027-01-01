"""Le jeton qui glisse sur le bois, entre le frottement et le roulement. Rien que de vrais enregistrements : du bois qui glisse, joué plus grave,
et de petits coups de bois serrés les uns contre les autres, comme un jeton qui roulerait.
Depuis la racine : python3 tools/crokinole/frottement.py foley-wood-slide.flac part sortie.wav [essai.mp3]   (numpy, ffmpeg)
part : la place du roulement, de 0 à 1. essai.mp3 : un lancer complet, pour écouter. Source : npm @fastmotion/sfx, « SFX Kit by Wyzowl », CC0."""
import subprocess, sys, wave
import numpy as np
R = 32000; alea = np.random.default_rng(3); part = float(sys.argv[2])
def lire(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4').astype(float)
def ecrire(f, x):
    w = wave.open(f, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(R); w.writeframes((np.clip(x, -.98, .98) * 32767).astype('<i2').tobytes()); w.close()
def jouer(d, v): return np.interp(np.arange(0, len(d) - 1, v), np.arange(len(d)), d)
egal = lambda x: x / np.sqrt((x ** 2).mean())
N = int(1.92 * R)
# Le frottement : le milieu du geste, à volume égal, en morceaux fondus l'un dans l'autre. La fin rejoint le début.
d = lire(sys.argv[1]); n = int(.03 * R); env = np.sqrt(np.convolve(d ** 2, np.hanning(n) / np.hanning(n).sum(), 'same')); d = jouer((d / (env + 1e-6))[int(.14 * R):int(.45 * R)], .62)
pas = int(.08 * R); k = N // pas; frotte = np.zeros(N); f = np.sin(np.pi * (np.arange(2 * pas) + .5) / (2 * pas))
for i in range(k): a = alea.integers(0, len(d) - 2 * pas); np.add.at(frotte, np.arange(i * pas, (i + 2) * pas) % N, d[a:a + 2 * pas] * f)
# Le roulement : environ 45 petits coups par seconde, jamais pareils, un peu plus forts une fois par tour.
coups = [lire(f'crokinole/sons/clac-{i}.mp3')[:int(.09 * R)] for i in range(3)]; roule = np.zeros(N); t = 0.
while t < N:
    c = jouer(coups[alea.integers(3)], alea.uniform(.75, 1.25)); c = c * np.linspace(1, 0, len(c)) ** 1.5; fort = alea.uniform(.35, 1) * (1 + .35 * np.sin(2 * np.pi * 16 * t / N))
    np.add.at(roule, (int(t) + np.arange(len(c))) % N, c * fort); t += R / 45 * alea.uniform(.55, 1.45)
o = egal(np.sqrt(1 - part) * egal(frotte) + np.sqrt(part) * egal(roule)) * .15; o = np.tanh(o * 1.3) / 1.3; ecrire(sys.argv[3], o)
if len(sys.argv) > 4:
    # Le même calcul que js/son.js : un lancer de 1500 unités par seconde, un choc, puis l'autre jeton qui part.
    T = np.arange(int(1.9 * R)) / R; v = np.where(T < .3, 0, np.where(T < .62, 1500 - 1100 * (T - .3), np.maximum(0, 1030 - 1100 * (T - .62)))); v[T > 1.56] = 0
    g = .55 * np.minimum(1, v / 1500) ** .8; l = int(.02 * R); g = np.convolve(g, np.ones(l) / l, 'same'); pos = np.cumsum(.75 + np.minimum(1, v / 2200) * .5) % (N - 1); x = np.interp(pos, np.arange(N), o) * g
    c = lire('crokinole/sons/clac-1.mp3') * .9; i = int(.62 * R); x[i:i + len(c)] += c; x = np.r_[x, x]; ecrire('/tmp/essai.wav', x * 1.3); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/essai.wav', '-b:a', '160k', sys.argv[4]], check=True)
