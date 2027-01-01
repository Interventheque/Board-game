"""Peint Pivot : pivot/img/socle.webp, quart-0 à 3.webp, relief.webp, bille-0 et 1.webp. Le bois est celui de Corridor.
Lancer depuis la racine : python3 tools/pivot/bois.py   (numpy, scipy, Pillow)"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter as flou
MARGE, Q, JOINT, K = 62, 310, 16, 2          # les mêmes mesures que pivot/css/pivot.css
TAILLE, TROU, D = 2 * MARGE + 2 * Q + JOINT, 36, 96
alea = np.random.default_rng(7); O = 'pivot/img/'
def bois(h, l, sombre, clair, veines=9, force=1.0):   # comme dans tools/corridor/bois.py
    bruit = lambda sy, sx: (lambda b: b / (b.std() + 1e-9))(flou(alea.standard_normal((h, l)), (sy, sx), mode='reflect'))
    y = np.linspace(0, 1, h)[:, None] * h / 100; cernes = np.sin(2 * np.pi * (y * veines / 4 + bruit(h / 7 + 4, l / 5 + 8) * .55)) * .5 + .5
    t = .5 + force * (.26 * (cernes ** 2 - .4) + .07 * bruit(1, 38) + .05 * bruit(.6, 9) + .07 * bruit(h / 4 + 2, l / 3 + 2)); t -= force * .16 * (bruit(.6, 13) > 2.3)
    t = np.clip(t, 0, 1)[..., None]; return np.array(sombre) * (1 - t) + np.array(clair) * t
img = lambda a: Image.fromarray(np.clip(a, 0, 255).astype('uint8'))
def masque(n, boites, r, f=0):
    m = Image.new('L', (n * 2, n * 2)); d = ImageDraw.Draw(m)
    for b in boites: d.rounded_rectangle([v * 2 for v in b], r * 2, fill=255)
    m = m.resize((n, n), Image.LANCZOS); return m.filter(ImageFilter.GaussianBlur(f)) if f else m
def lumiere(m, e, force):   # claire en haut à gauche, sombre en bas à droite
    gy, gx = np.gradient(flou(np.asarray(m, float) / 255, e)); return (gx + gy) * e * force

# Le socle sombre, creusé sous les quatre quarts.
S = TAILLE * K; base = bois(S, S, (52, 31, 20), (98, 62, 40), 5); base += lumiere(masque(S, [(8, 8, S - 8, S - 8)], 26 * K), 6, 62)[..., None]
c = masque(S, [((MARGE - 6) * K,) * 2 + (S - (MARGE - 6) * K,) * 2], 32 * K); a = flou(np.asarray(c, float) / 255, 2)[..., None]
base = base * (1 - .5 * a) - lumiere(c, 4, 45)[..., None]; coins = masque(S, [(0, 0, S, S)], 26 * K); im = img(base).convert('RGBA'); im.putalpha(coins); im.save(O + 'socle.webp', quality=84, method=6)
# Quatre planches, sans lumière : elles tournent, pas la lampe.
n = Q * K
for i in range(4):
    t = alea.normal(0, 4); img(bois(n, n, (176 + t, 121 + t, 68 + t), (222 + t, 173 + t, 112 + t), alea.uniform(4, 6), .9)).save(O + f'quart-{i}.webp', quality=82, method=6)
# Le relief : les bords arrondis et les neuf creux, en noir et blanc transparents.
y, x = np.mgrid[:n, :n] + .5; r = TROU * K; lum = lumiere(masque(n, [(3, 3, n - 3, n - 3)], 28 * K), 6, 85)
for l in range(3):
    for k in range(3):
        cx, cy = (55 + 100 * k) * K, (55 + 100 * l) * K; dx, dy = (x - cx) / r, (y - cy) / r; d = np.hypot(dx, dy); dans = np.clip((1 - d) * r / 1.5, 0, 1)
        fond = -78 - 75 * np.clip(-(dx + dy) * .8, -.55, 1) * d ** 1.5 - 26 * np.clip(1 - d, 0, 1)   # un creux rond : sombre du côté de la lampe
        arete = np.exp(-((d - 1.04) * r / (2.6 * K)) ** 2) * (dx + dy) * 45
        lum = lum * (1 - dans) + fond * dans + arete
al = np.clip(abs(lum) / 190, 0, .85); px = np.zeros((n, n, 4)); px[..., :3] = np.where(lum[..., None] > 0, (255, 240, 214), (30, 12, 3)); px[..., 3] = al * 255
Image.fromarray(px.astype('uint8'), 'RGBA').save(O + 'relief.webp', quality=88, method=6)
# Les billes de verre, avec leur ombre. L'image fait D unités, la bille 80.
n = D * 3; y, x = (np.mgrid[:n, :n] + .5 - n / 2) / 3 / 40; d = np.hypot(x, y); z = np.sqrt(np.clip(1 - d * d, 0, 1)); dans = np.clip((1 - d) * 120 / 1.3, 0, 1)
tache = lambda cx, cy, sx, sy, p=2: np.exp(-(np.abs((x + y) / 1.414 - cx) / sx) ** p - (np.abs((x - y) / 1.414 - cy) / sy) ** p)
ombre = np.clip(1 - np.hypot(x - .07, y - .11) / 1.16, 0, 1) ** .55 * .75
for i, (creux, coeur, vif) in enumerate([((74, 8, 6), (196, 40, 26), (255, 138, 96)), ((8, 26, 66), (30, 92, 176), (120, 196, 255))]):
    f = np.clip(z, 0, 1)[..., None]; c = np.array(creux) * (1 - f) + np.array(coeur) * f
    bas = np.clip((x + y) / 1.414, 0, 1) ** 1.5 * np.clip((1 - d) * 5, 0, 1) * np.exp(-((d - .62) / .27) ** 2)   # la lumière qui traverse le verre et sort en bas
    c += (np.array(vif) - c) * (bas * .95)[..., None]
    c += (255 - c) * (tache(-.56, 0, .15, .3, 2.6) * .92 + tache(-.3, 0, .38, .5) * .2)[..., None] + (np.exp(-((d - .95) / .035) ** 2) * np.clip((x + y) * .8, 0, 1) * 60)[..., None]
    al = dans + ombre * (1 - dans); px = np.dstack([np.clip(c * dans[..., None] + np.array((26, 11, 4)) * (ombre * (1 - dans))[..., None], 0, 255) / np.clip(al, .01, 1)[..., None], al * 255])
    Image.fromarray(np.clip(px, 0, 255).astype('uint8'), 'RGBA').save(O + f'bille-{i}.webp', quality=92, method=6)
