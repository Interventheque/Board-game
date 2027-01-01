"""Assemble les sons enregistrés du jeu (tous CC0) : coupés, nettoyés, égalisés, en MP3 dans un seul module.
Sources : Casino Audio, Impact Sounds et RPG Audio de Kenney (kenney.nl); sifflet « steam-train-whistle » de gadzooks (freesound 188240);
cloche « EMD Steel Bell » de chungus43A (705377); « single steam train chuff » de birdOfTheNorth (623817); « R20-33-Train Cars Coupling » de craigsmith (480819).
Usage : python3 tools/trains-sons.py dossier-kenney dossier-train-sounds trains/js/enregistres.js"""
import subprocess, base64, sys, os, numpy as np
from scipy import signal
SR = 44100; K, V = sys.argv[1], sys.argv[2]   # dossiers des sources
C, I, R, T = f'{K}/kenney_casinoaudio/Audio/', f'{K}/kenney_impactsounds/Audio/', f'{K}/kenney_rpgaudio/Audio/', f'{V}/public/train-sounds/audio/'
lire = lambda f: np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float)
def filtre(a, bas=None, haut=None):
    if bas: a = signal.sosfilt(signal.butter(2, bas, 'high', fs=SR, output='sos'), a)
    if haut: a = signal.sosfilt(signal.butter(2, haut, 'low', fs=SR, output='sos'), a)
    return a
def coupe(a, seuil=.03, avant=.006, queue=.05):
    f = np.flatnonzero(abs(a) > seuil * abs(a).max()); a = a[max(0, f[0] - int(avant * SR)):f[-1] + int(queue * SR)].copy()
    n = min(int(.003 * SR), len(a)); a[:n] *= np.linspace(0, 1, n); m = min(int(.05 * SR), len(a) // 3); a[-m:] *= np.cos(np.linspace(0, np.pi / 2, m)) ** 2; return a
ton = lambda a, r: signal.resample(a, int(len(a) / r))   # r > 1 : plus aigu et plus court
def mixe(l, duree=None):
    n = max(int(t * SR) + len(a) for t, a, g in l); o = np.zeros(n)
    for t, a, g in l: i = int(t * SR); o[i:i + len(a)] += a * g
    return o
# Le niveau perçu : la plus forte moyenne sur 60 ms, avec les graves comptés moins fort, comme l'oreille.
def niveau(a):
    b = filtre(a, 250); w = int(.06 * SR); e = np.sqrt(np.convolve(b ** 2, np.ones(w) / w)[:len(b) + w]).max(); return e
def egal(a, db):
    a = a * 10 ** (db / 20) / niveau(a); p = abs(a).max()
    if p > .9: a = np.tanh(a / .9) * .9   # arrondit les pointes, sans casser
    return a
piece = lambda a: signal.sosfilt(signal.butter(1, [120, 5200], 'band', fs=SR, output='sos'), a)
def salle(a, t=.16, g=.16):   # un peu de pièce autour, pour que tout sonne posé sur la même table
    n = int(t * 2 * SR); r = np.random.RandomState(4).randn(n) * np.exp(-np.arange(n) / (t * SR / 4)); r[:int(.004 * SR)] = 0; r /= np.sqrt((r ** 2).sum()); w = np.convolve(a, piece(r)); o = np.concatenate([a, np.zeros(len(w) - len(a))]); return o + w * g
S = {}
carte = lambda f, **k: coupe(filtre(lire(C + f + '.ogg'), 90, 11000), **k)
S['glisse'] = [(salle(carte(f'cardSlide{i}'), .1, .1), -25) for i in (4, 6, 7)]
S['tourne'] = [(salle(carte(f), .1, .1), -24) for f in ('cardPlace2', 'cardPlace4', 'cardShove3')]
S['eventail'] = [(salle(carte(f), .1, .1), -24) for f in ('cardFan2', 'cardShove1')]
S['melange'] = [(coupe(filtre(lire(C + 'cardShuffle.ogg'), 110, 10000)), -26)]
bois = lambda n, i: filtre(lire(f'{I}{n}_00{i}.ogg'), 70, 9000)
# Un wagon de bois sur du carton : le choc du bois, et un corps plus doux dessous.
S['toc'] = [(salle(coupe(mixe([(0, ton(bois('impactWood_medium', a), r), 1), (.001, ton(bois('impactWood_light', b), r * 1.1), .7), (.002, filtre(bois('impactPlank_medium', a), 120), .35)])), .09, .22), -24) for a, b, r in ((0, 0, 1.5), (2, 2, 1.62), (4, 1, 1.42), (3, 0, 1.7), (1, 2, 1.36))]
ch = coupe(filtre(lire(T + 'steam-chuff.ogg'), 130, 6500)); court = lambda r, g: ton(ch, r)[:int(.2 * SR)] * np.linspace(1, 0, int(.2 * SR)) ** 1.3 * g
S['tchou'] = [(mixe([(i * p, court(r * (1 + .03 * (i % 2)), g * (1 if i % 4 == 0 else .72)), 1) for i, g in enumerate((.7, .8, .9, 1, .8, .6)[:n])]), -28) for n, p, r in ((5, .15, 1.5), (6, .14, 1.6))]
cl = lire(T + 'steam-bell.ogg'); cl = coupe(filtre(cl, 300, 9000))
S['cloche'] = [(salle(mixe([(0, cl, 1), (.26, cl, .7)]), .5, .3), -27)]
S['tour'] = [(salle(cl, .5, .3), -31)]
si = coupe(filtre(lire(T + 'steam-whistle.ogg'), 180, 5200), .05)
S['sifflet'] = [(salle(si, .6, .35), -25)]
S['accroche'] = [(salle(coupe(filtre(lire(T + 'coupler-clank.ogg'), 120, 7000)), .2, .2), -27)]
# Coup de tampon : le manche, puis le caoutchouc sur la table.
tampon = lambda i, r: mixe([(0, ton(filtre(lire(f'{I}impactSoft_medium_00{i}.ogg'), 50), r), .9), (.004, ton(bois('impactPlank_medium', i), r), .9), (.008, filtre(lire(f'{R}bookPlace{1 + i % 3}.ogg'), 200, 7000), .45)])
S['tampon'] = [(salle(coupe(mixe([(0, tampon(i, r), 1), (.17, filtre(lire(C + 'cardSlide4.ogg'), 800, 9000), .12)])), .12, .2), -22) for i, r in ((0, 1.05), (2, .96))]
pa = [lire(f'{R}bookFlip{i}.ogg') for i in (1, 2, 3)]; cr = lambda g: mixe([(t, ton(pa[k][:int(.3 * SR)] if k else pa[0][int(.45 * SR):], r), v) for t, k, r, v in g])
S['froisse'] = [(salle(coupe(filtre(cr(g), 350, 9500), .05), .1, .12), -27) for g in (((0, 1, 1.15, 1.2), (.09, 2, .9, 1), (.17, 0, 1.2, .6), (.26, 2, 1.25, .9), (.36, 1, 1.4, .7)),)]
S['touche'] = [(coupe(ton(bois('impactWood_light', i), 2.1)), -33) for i in (0, 2)]
# Confettis de papier et jetons qui retombent, pour la victoire.
S['pluie'] = [(salle(mixe([(np.random.RandomState(7 + i).rand() * 1.1, ton(carte(f'cardSlide{1 + i % 8}'), 1.3 + .05 * (i % 5)), .2 + .5 * np.random.RandomState(i).rand()) for i in range(14)]), .2, .2), -30)]
out, total, os_ = {}, 0, '/tmp/sons'; os.makedirs(os_, exist_ok=True)
for n, l in S.items():
    out[n] = []
    for i, (a, db) in enumerate(l):
        a = egal(np.concatenate([a, np.zeros(200)]), db); p = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-ar', '32000', '-c:a', 'libmp3lame', '-b:a', '56k', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', '-'], input=a.astype(np.float32).tobytes(), capture_output=True, check=True).stdout
        open(f'{os_}/{n}{i}.mp3', 'wb').write(p); out[n].append(base64.b64encode(p).decode()); total += len(p); print(f'{n}{i} {len(a) / SR:.2f}s pic {abs(a).max():.2f} niveau {20 * np.log10(niveau(a)):.1f} dB {len(p)}')
print(total)
with open(sys.argv[3], 'w') as f:
    f.write("// Les sons enregistrés du jeu, en MP3 (base64), tous CC0. Montés par tools/trains-sons.py : coupés, adoucis et ramenés au même volume.\n//   cartes, bois, papier, tampon : « Casino Audio », « Impact Sounds » et « RPG Audio » de Kenney (kenney.nl)\n//   sifflet : « steam-train-whistle » de gadzooks, freesound.org/s/188240 · cloche : « EMD Steel Bell » de chungus43A, freesound.org/s/705377\n//   vapeur : « single steam train chuff » de birdOfTheNorth, freesound.org/s/623817 · attelage : « Train Cars Coupling » de craigsmith, freesound.org/s/480819\nexport const ENREGISTRES = {\n")
    for n, l in out.items(): f.write(f"  {n}: [\n" + ''.join(f"    '{x}',\n" for x in l) + '  ],\n')
    f.write('};\n')
