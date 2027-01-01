"""Le son de victoire de 4 en ligne : quatre notes d'un vrai piano, une par jeton de la ligne (quatre-en-ligne/sons/gagne.mp3).
Lancer depuis la racine : python3 tools/quatre-en-ligne-sons.py DOSSIER   (numpy, ffmpeg)
DOSSIER : « VSCO-2-CE/Keys/Upright Piano » des paquets npm @minicut/music-samples-1 et -2, réunis. Enregistrements VSCO 2 CE, CC0."""
import numpy as np, subprocess, sys
R, PAS = 44100, .13   # PAS : le même temps entre les notes que dans js/app.js
def note(n, ton=1):   # ton : une seule note, trop haute d'un demi-ton, est jouée un peu plus lentement
    d = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{sys.argv[1]}/Player_dyn2_rr1_{n:03}.wav', '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4').astype(float)
    d = d[max(0, np.argmax(abs(d) > .08 * abs(d).max()) - 60):][:int(2 * R)]; d = np.interp(np.arange(0, len(d) - 1, ton), np.arange(len(d)), d); return d / np.sqrt((d[:R // 4] ** 2).mean())
o = np.zeros(int(1.9 * R))
for i, (n, ton, fort) in enumerate([(26, 1, .8), (28, 1, .85), (30, 2 ** (-1 / 12), .85), (32, 1, 1)]): a = int(i * PAS * R); d = note(n, ton)[:len(o) - a] * fort; o[a:a + len(d)] += d
k = int(1.1 * R); o[-k:] *= np.cos(np.linspace(0, np.pi / 2, k)) ** 2; o[:60] *= np.linspace(0, 1, 60); o *= .6 / abs(o).max()
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(R), '-ac', '1', '-i', '-', '-b:a', '96k', '-map_metadata', '-1', 'quatre-en-ligne/sons/gagne.mp3'], input=o.astype('<f4').tobytes(), check=True)
