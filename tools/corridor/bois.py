"""Peint le bois de Corridor : corridor/img/plateau.webp, mur.webp, fond.webp et carte.webp viennent d'ici et de js/plateau.js.
Lancer depuis la racine : python3 tools/corridor/bois.py   (numpy, scipy, Pillow)"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter as flou
N, CASE, JOINT, BORD = 9, 78, 18, 44          # les mêmes mesures que corridor/js/plateau.js
PAS, TAILLE, K = CASE + JOINT, 2 * BORD + N * (CASE + JOINT) - JOINT, 1.6
alea = np.random.default_rng(12)

def bois(h, l, sombre, clair, veines=9, force=1.0):
    """Une planche, le fil à l'horizontale : des cernes ondulés, des fibres fines et quelques pores."""
    bruit = lambda sy, sx: (lambda b: b / (b.std() + 1e-9))(flou(alea.standard_normal((h, l)), (sy, sx), mode='reflect'))
    y = np.linspace(0, 1, h)[:, None] * h / 100
    cernes = np.sin(2 * np.pi * (y * veines / 4 + bruit(h / 7 + 4, l / 5 + 8) * .55)) * .5 + .5
    t = .5 + force * (.26 * (cernes ** 2 - .4) + .07 * bruit(1, 38) + .05 * bruit(.6, 9) + .07 * bruit(h / 4 + 2, l / 3 + 2))
    t -= force * .16 * (bruit(.6, 13) > 2.3)
    t = np.clip(t, 0, 1)[..., None]
    return np.array(sombre) * (1 - t) + np.array(clair) * t
img = lambda a: Image.fromarray(np.clip(a, 0, 255).astype('uint8'))
def masque(taille, boite, r, f=0):
    m = Image.new('L', (taille[0] * 2, taille[1] * 2)); ImageDraw.Draw(m).rounded_rectangle([v * 2 for v in boite], r * 2, fill=255); m = m.resize(taille, Image.LANCZOS); return m.filter(ImageFilter.GaussianBlur(f)) if f else m
def relief(piece, r, e=3):
    """Arrondit les bords : lumière en haut à gauche, ombre en bas à droite."""
    l, h = piece.size; a = np.asarray(masque((l, h), (e, e, l - e, h - e), r, e), float) / 255
    gy, gx = np.gradient(a); lum = (gx + gy) * e * 62; return img(np.asarray(piece, float) + lum[..., None])

def plateau():
    S = round(TAILLE * K); base = img(bois(S, S, (52, 31, 20), (98, 62, 40), 5)); base = relief(base, 26 * K, 7)
    creux = masque((S, S), ((BORD - 7) * K, (BORD - 7) * K, S - (BORD - 7) * K, S - (BORD - 7) * K), 14 * K, 3)
    base = Image.composite(img(np.asarray(base, float) * .62), base, creux)
    c = round(CASE * K)
    for i in range(N):
        for j in range(N):
            x, y = round((BORD + j * PAS) * K), round((BORD + i * PAS) * K); ton = alea.normal(0, 5)
            p = bois(c, c, (176 + ton, 121 + ton, 68 + ton), (222 + ton, 173 + ton, 112 + ton), alea.uniform(4, 9), .9)
            if alea.random() < .5: p = p[::-1, ::-1]
            p = relief(img(p), 10 * K)
            o = masque((S, S), (x, y + 4, x + c, y + c + 6), 10 * K, 4).point(lambda v: v * .6); base.paste((18, 9, 5), (0, 0), o)
            base.paste(p, (x, y), masque((c, c), (0, 0, c, c), 10 * K))
    return base
plateau().save('corridor/img/plateau.webp', quality=86, method=6)
relief(img(bois(40, 348, (219, 200, 166), (250, 240, 216), 6, .8)), 12, 4).save('corridor/img/mur.webp', quality=90, method=6)
# Le dessus de la table, derrière tout.
f = bois(700, 1000, (34, 22, 16), (58, 38, 27), 3, .8); img(f).save('corridor/img/fond.webp', quality=78, method=6)
