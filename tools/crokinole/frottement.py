"""Le jeton qui frotte sur le bois : met bout à bout des morceaux d'un vrai enregistrement, pour qu'il dure autant que le lancer.
Depuis la racine : python3 tools/crokinole/frottement.py foley-wood-slide.flac   (npm @fastmotion/sfx, « SFX Kit by Wyzowl », CC0 ; numpy, ffmpeg)"""
import subprocess, sys, wave
import numpy as np
R = 32000; d = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', sys.argv[1], '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4').astype(float)
# Le milieu du geste, à volume égal d'un bout à l'autre.
n = int(.03 * R); env = np.sqrt(np.convolve(d ** 2, np.hanning(n) / np.hanning(n).sum(), 'same')); d = (d / (env + 1e-6))[int(.14 * R):int(.45 * R)]
# Des morceaux de 0,16 s pris au hasard, fondus l'un dans l'autre ; la fin rejoint le début.
alea, pas, k = np.random.default_rng(3), int(.08 * R), 24; o = np.zeros(pas * k); f = np.sin(np.pi * (np.arange(2 * pas) + .5) / (2 * pas))
for i in range(k): a = alea.integers(0, len(d) - 2 * pas); np.add.at(o, np.arange(i * pas, (i + 2) * pas) % len(o), d[a:a + 2 * pas] * f)
o *= .16 / np.sqrt((o ** 2).mean()); o = np.clip(o, -.98, .98)
w = wave.open('crokinole/sons/frotte.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(R); w.writeframes((o * 32767).astype('<i2').tobytes()); w.close()
