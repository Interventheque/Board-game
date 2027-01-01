# Block-S sounds, from real recordings (credits in README): a piece of glass sliding while a piece is held, a plastic chip put down as it lands.
# python3 tools/block-s-sounds.py SLIDE CHIP [DEMO.mp3]   SLIDE: 2-DRAG_LOOP of npm @glassware/sounds-glass. CHIP: chip-lay-3 of Kenney's Casino Audio.
import numpy as np, subprocess, sys, wave, os
R = 44100; GAME = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../block-s/sounds/')
def load(f):
    d = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4').astype(float)
    e = np.abs(d); i = np.argmax(e > .05 * e.max()); return d[max(0, i - 40):] / e.max()
def low(x, f):
    F = np.fft.rfft(x); h = np.fft.rfftfreq(len(x), 1 / R); return np.fft.irfft(F / (1 + (h / f) ** 4) ** .5, len(x))
def save(f, x):
    w = wave.open(f, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(R); w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes()); w.close()
loop, chip = load(sys.argv[1]), load(sys.argv[2])
# The slide: faster and louder until the piece lands, 0.4 s later.
t = np.arange(int(.4 * R)) / R; pos = np.cumsum(.75 * 2 ** (t / .4)) % (len(loop) - 2)
slide = low(np.interp(pos, np.arange(len(loop)), loop), 5200) * (t / .4) ** 1.3 * np.minimum(1, t / .03)
k = int(.03 * R); slide = np.r_[slide, slide[-k:][::-1] * np.linspace(1, 0, k)]; slide *= .3 / np.abs(slide).max()
# The chip: the recording as it is, only cut.
chip = chip[:int(.25 * R)].copy(); k = int(.03 * R); chip[-k:] *= np.linspace(1, 0, k); chip *= .8
if len(sys.argv) > 3:
    o = np.zeros(int(3.4 * R))
    for s in (.2, 1.8):
        i = int(s * R); o[i:i + len(slide)] += slide; j = i + int(.4 * R); o[j:j + len(chip)] += chip
    save('/tmp/demo.wav', o); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/demo.wav', '-b:a', '128k', sys.argv[3]], check=True)
if len(sys.argv) < 5: save(GAME + 'hold.wav', slide); save(GAME + 'place.wav', chip)
