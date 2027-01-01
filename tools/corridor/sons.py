"""Les bruits de bois de Corridor, tirés de vrais enregistrements CC0 :
python3 tools/corridor/sons.py <@fastmotion/sfx>/sounds/foley <game-sound-effects>/public/sounds/impact-sounds   (paquets npm ; numpy, ffmpeg)
Le premier est le SFX Kit de Wyzowl, le second les « Impact Sounds » de Kenney."""
import subprocess, sys, os
import numpy as np
R, ICI = 44100, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../corridor/sons/')
def lire(f):
    d = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4').astype(float)
    return d / np.abs(d).max()
def ecrire(nom, x, crete):
    x = x * crete / np.abs(x).max(); k = int(.02 * R); x[-k:] *= np.linspace(1, 0, k)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(R), '-ac', '1', '-i', '-', '-b:a', '96k', ICI + nom], input=x.astype('<f4').tobytes(), check=True)
def choc(f, duree=.3):
    d = lire(f); i = np.argmax(np.abs(d) > .05); return d[max(0, i - 40):][:int(duree * R)].copy()
foley, chocs = sys.argv[1] + '/', sys.argv[2] + '/'
# La latte qui glisse pendant qu'on maintient : 0,4 s, de plus en plus fort jusqu'à la pose.
g = lire(foley + 'foley-wood-slide.flac'); t = np.arange(int(.43 * R)) / R; i = int(.08 * R)
ecrire('glisse.mp3', g[i:i + len(t)] * np.clip(t / .4, 0, 1) ** .8 * np.minimum(1, t / .03), .5)
ecrire('pose.mp3', choc(chocs + 'impactWood_medium_000.mp3'), .9)     # un mur
ecrire('pas.mp3', choc(chocs + 'impactWood_light_001.mp3'), .7)       # un pion
ecrire('tourne.mp3', choc(foley + 'foley-wood-touch.flac', .13), .45)  # un mur qu'on tourne
