# Le cœur qui casse : un verre frappé et trois éclats qui retombent, de vrais enregistrements de Kenney (Impact Sounds, CC0), sans filtre ni effet.
# python3 tools/sept/sons.py <game-sound-effects>/public/sounds/impact-sounds   (paquet npm qui rassemble ces sons ; il faut numpy et ffmpeg)
import numpy as np, subprocess, sys, os
R = 44100; A = sys.argv[1] + '/impactGlass_'; O = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../sept/sons/casse.mp3')
def lire(f):
    d = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', A + f + '.mp3', '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4').astype(float)
    return d[max(0, np.argmax(abs(d) > .08 * abs(d).max()) - 30):]
o = np.zeros(int(.8 * R))
for f, t, v in (('medium_004', 0, 1), ('light_002', .085, .5), ('light_001', .17, .32), ('light_003', .235, .2)):
    d = lire(f); i = int(t * R); o[i:i + len(d)] += d * v
o *= .8 / abs(o).max(); o[-4000:] *= np.linspace(1, 0, 4000)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(R), '-ac', '1', '-i', '-', '-b:a', '96k', O], input=o.astype('<f4').tobytes(), check=True)
