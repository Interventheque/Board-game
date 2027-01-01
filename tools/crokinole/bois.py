"""Peint le bois du crokinole : plateau.webp, jeton-0.webp, jeton-1.webp, lustre.webp, fond.webp dans crokinole/img/.
Lancer depuis la racine : python3 tools/crokinole/bois.py   (numpy, scipy, Pillow)"""
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as flou
# Les mêmes mesures que crokinole/js/physique.js : 32 unités par pouce d'un vrai plateau.
T, SURF, L5, L10, L15, TROU, FOSSE, POTEAU, K = 968, 416, 384, 256, 128, 22, 462, 6, 2
alea = np.random.default_rng(7); OUT = 'crokinole/img/'
def bruit(h, l, sy, sx): b = flou(alea.standard_normal((h, l)), (sy, sx), mode='reflect'); return b / (b.std() + 1e-9)
def bois(h, l, sombre, clair, cerne=90, force=1.0):
    """Une planche, le fil à l'horizontale : des cernes ondulés, des fibres fines et quelques pores."""
    y = np.arange(h)[:, None] / cerne
    c = np.sin(2 * np.pi * (y + bruit(h, l, cerne * .9, cerne * 5) * .55)) * .5 + .5
    t = .5 + force * (.24 * (c ** 2 - .4) + .07 * bruit(h, l, 1, 42) + .045 * bruit(h, l, .6, 10) + .07 * bruit(h, l, cerne, cerne * 3)) - force * .1 * (bruit(h, l, .6, 15) > 2.4)
    t = np.clip(t, 0, 1)[..., None]; return np.array(sombre) * (1 - t) + np.array(clair) * t
sauve = lambda a, nom, q=86: Image.fromarray(np.clip(a, 0, 255).round().astype('uint8')).save(OUT + nom, quality=q, method=6)
lisse = lambda d, e=1.0: np.clip(.5 - d / (2 * e), 0, 1)[..., None]          # 1 à l'intérieur (d < 0), bord adouci
S = T * K; yy, xx = (np.mgrid[:S, :S] + .5) / K - T / 2; r = np.hypot(xx, yy); ang = np.arctan2(yy, xx)
oct_ = np.max([np.abs(xx), np.abs(yy), np.abs(xx + yy) / 2 ** .5, np.abs(xx - yy) / 2 ** .5], 0) - (T / 2 - 8)
mix = lambda a, b, m: a * (1 - m) + b * m
lum = (xx + yy) / (r + 1e-6) / 2 ** .5                                        # 1 vers le bas à droite, -1 vers le haut à gauche

def plateau():
    # Le cadre : huit planches de noyer, le fil le long de chaque côté.
    a = np.zeros((S, S, 3)); cote = np.round(ang / (np.pi / 4)).astype(int) % 8; planche = bois(360, S, (58, 33, 20), (112, 70, 43), 60)
    for k in range(8):
        t = k * np.pi / 4; u = -xx * np.sin(t) + yy * np.cos(t); v = xx * np.cos(t) + yy * np.sin(t); m = cote == k
        a[m] = planche[np.clip(((v[m] - 395) * K).astype(int) + k * 5, 0, 359), np.clip(((u[m] + T / 2) * K).astype(int), 0, S - 1)] * (1 + .05 * (-1) ** k)
    joint = np.abs(((ang / (np.pi / 4) + .5) % 1) - .5); joint = np.minimum(1, (.5 - joint) * r * np.pi / 4 / 1.3); a *= (.62 + .38 * joint)[..., None]
    a *= (1 - .32 * np.exp(-((oct_ + 3.5) / 5) ** 2) * lum)[..., None]
    a *= (1 + .34 * np.exp(-((r - FOSSE - 3) / 3) ** 2) * lum)[..., None]
    # La fosse, un cran plus bas : sombre sous le cadre en haut à gauche, et l'ombre du plateau de l'autre côté.
    f = bois(S, S, (40, 23, 15), (72, 44, 28), 70); o = np.exp(-(FOSSE - r) / 15) * (.45 - .35 * lum) + np.exp(-np.maximum(0, r - SURF) / 13) * (.5 + .4 * lum)
    a = mix(a, f * (1 - np.clip(o, 0, .85))[..., None], lisse(r - FOSSE, .6))
    # Le plateau : des lames d'érable, et un cœur de merisier.
    e = np.zeros((S, S, 3)); n = 6; h = S // n + 1
    for i in range(n): ton = alea.normal(0, 4); e[i * h:(i + 1) * h] = bois(h, S, (203 + ton, 156 + ton, 98 + ton), (238 + ton, 202 + ton, 149 + ton), alea.uniform(70, 120), .8)[:min(h, S - i * h)]
    e[h::h] *= .9; m = bois(S, S, (166, 92, 48), (205, 130, 76), 60, .9); e = mix(e, m, lisse(r - L15, .5))
    for R, w in ((L5, 1.5), (L10, 1.5), (L15, 2)): e = mix(e, np.array([64, 32, 18]), .88 * lisse(np.abs(r - R) - w, .5))
    d = np.minimum(np.abs(xx - yy), np.abs(xx + yy)) / 2 ** .5; e = mix(e, np.array([64, 32, 18]), .88 * lisse(np.maximum(d - 1.2, np.maximum(L10 - r, r - L5)), .5))
    e *= (1.05 - .1 * (xx + yy) / T)[..., None]; e += (26 * np.exp(-(((xx + 130) ** 2 + (yy + 170) ** 2) / 250 ** 2)))[..., None]   # le vernis
    e *= (1 - .32 * np.exp(-((r - SURF) / 3.5) ** 2) * lum)[..., None]
    # Le trou du centre.
    creux = np.array([92, 46, 24]) * (1 - .5 * np.exp(-(TROU - r) / 6) * (1 - .6 * lum))[..., None]; e = mix(e, creux, lisse(r - TROU, .6)); e *= (1 + .3 * np.exp(-((r - TROU - 1.5) / 1.5) ** 2) * lum)[..., None]
    a = mix(a, e, lisse(r - SURF, .6))
    # Les huit poteaux : une bague de caoutchouc, une tête de laiton.
    for k in range(8):
        t = (k + .5) * np.pi / 4; px, py = xx - L15 * np.cos(t), yy - L15 * np.sin(t); q = np.hypot(px, py)
        a *= (1 - .5 * np.exp(-np.maximum(0, np.hypot(px - 4, py - 5) - POTEAU) / 3) * (q > POTEAU - 1))[..., None]
        tete = np.array([222, 176, 92]) * (1.05 - .09 * (px + py) / 2)[..., None] + 90 * np.exp(-((px + 1.5) ** 2 + (py + 1.5) ** 2) / 2.2)[..., None]
        a = mix(a, np.array([38, 28, 24]), lisse(q - POTEAU, .5)); a = mix(a, tete, lisse(q - POTEAU + 1.8, .5))
    al = np.clip(.5 - oct_, 0, 1) * 255; return np.dstack([a, al])
sauve(plateau(), 'plateau.webp', 88)

# Les jetons : 20 unités de rayon dans une image de 48 unités. Le bois tourne avec le jeton, le lustre reste en place.
J = 192; k = J / 48; jy, jx = (np.mgrid[:J, :J] + .5) / k - 24; q = np.hypot(jx, jy); al = np.clip((20 - q) * k + .5, 0, 1) * 255
for i, (s, c, rainures) in enumerate((((150, 30, 20), (214, 66, 44), (12,)), ((22, 56, 104), (52, 108, 172), (13.5, 9)))):
    w = bois(J, J, s, c, 34, 1.15)
    for R in rainures: w = mix(w, np.array([250, 226, 184]), .85 * lisse(np.abs(q - R) - .8, .3))
    sauve(np.dstack([w, al]), f'jeton-{i}.webp', 90)
jl = (jx + jy) / (q + 1e-6) / 2 ** .5; bord = np.exp(-((q - 18.6) / 1.7) ** 2)
v = -bord * jl * .75 - .25 * np.exp(-((q - 20) / .8) ** 2) + .3 * np.exp(-((jx + 7) ** 2 + (jy + 8) ** 2) / 60)
sauve(np.dstack([np.where(v > 0, 255, 0)] * 3 + [np.clip(np.abs(v), 0, 1) * al]), 'lustre.webp', 90)
sauve(bois(700, 1000, (24, 30, 30), (44, 54, 52), 120, .7), 'fond.webp', 78)
