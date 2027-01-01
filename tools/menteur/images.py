"""Les images de Menteur : la table de bois, le gobelet de cuir et les dés vus de dessus.
Lancer depuis la racine : python3 tools/menteur/images.py   (numpy, Pillow)
Les dés ont la même lumière que ceux de js/dice.js, pour que l'image prenne la place du dé qui vient de rouler sans que rien ne bouge."""
import numpy as np
from PIL import Image, ImageFilter
alea = np.random.default_rng(7); SORTIE = 'menteur/img/'
def flou(a, sy, sx):
    h, l = a.shape; fy, fx = np.fft.fftfreq(h)[:, None], np.fft.rfftfreq(l)[None]
    return np.fft.irfft2(np.fft.rfft2(a) * np.exp(-2 * np.pi ** 2 * ((fy * sy) ** 2 + (fx * sx) ** 2)), (h, l))
def bruit(h, l, sy, sx): b = flou(alea.standard_normal((h, l)), sy, sx); return b / (b.std() + 1e-9)
img = lambda a: Image.fromarray(np.clip(a, 0, 255).astype('uint8'))
def planche(h, l, sombre, clair):
    y = np.arange(h)[:, None] / 100; veines = alea.uniform(2.2, 4.6)
    c = np.sin(2 * np.pi * (y * veines / 2 + bruit(h, l, h / 5, l / 7) * .7)) * .5 + .5
    t = .47 + .25 * (c ** 2 - .4) + .07 * bruit(h, l, 1, 42) + .05 * bruit(h, l, .7, 10) + .08 * bruit(h, l, h / 3, l / 4) - .15 * (bruit(h, l, .7, 15) > 2.3) + alea.normal(0, .075)
    t = np.clip(t, 0, 1)[..., None]; return np.array(sombre) * (1 - t) + np.array(clair) * t
def table(H=1200, L=1600, N=7):
    o = np.zeros((H, L, 3)); ys = np.round(np.linspace(0, H, N + 1)).astype(int)
    for k in range(N):
        a, b = ys[k], ys[k + 1]; joint = int(L * ([.28, .71, .46, .83, .17, .6, .36][k])); rang = np.concatenate([planche(b - a, joint, (52, 29, 17), (132, 82, 47)), planche(b - a, L - joint, (52, 29, 17), (132, 82, 47))], 1)
        j = np.minimum(np.arange(b - a), np.arange(b - a)[::-1])[:, None].astype(float); i = np.abs(np.arange(L) - joint + .5)[None]
        creux = 1 - .78 * np.exp(-(j / 2.2) ** 2) ; creux = creux * (1 - .72 * np.exp(-(i / 1.7) ** 2)); haut = np.arange(b - a)[:, None]; lueur = 20 * np.exp(-((haut - 6) / 3.) ** 2)
        o[a:b] = rang * creux[..., None] + lueur[..., None] * (creux[..., None] > .6)
    y, x = np.mgrid[-1:1:H * 1j, -1:1:L * 1j]; return img(o * (1.02 - .34 * np.clip(x ** 2 + y ** 2, 0, 1.6) ** 1.2)[..., None])
table().save(SORTIE + 'table.webp', quality=80, method=6)

def etoile(x, y, r, rf=.46):   # la distance au bord d'une étoile à cinq branches, négative dedans (Inigo Quilez, MIT)
    k1, k2 = np.array([.809016994375, -.587785252292]), np.array([-.809016994375, -.587785252292]); x = np.abs(x)
    for k in (k1, k2): d = 2 * np.maximum(k[0] * x + k[1] * y, 0); x, y = x - d * k[0], y - d * k[1]
    x = np.abs(x); y = y - r; bx, by = rf * -k1[1], rf * k1[0] - 1; h = np.clip((x * bx + y * by) / (bx * bx + by * by), 0, r)
    return np.hypot(x - bx * h, y - by * h) * np.sign(y * bx - x * by)

# Le gobelet retourné, vu de dessus : un fond de cuir cousu, une étoile frappée.
def gobelet(S=360):
    y, x = np.mgrid[1:-1:S * 1j, -1:1:S * 1j]; r = np.hypot(x, y); R = .97; L = np.array([-.5, .42, .76]); L = L / np.linalg.norm(L)
    grain = bruit(S, S, 1.5, 1.5) * .5 + bruit(S, S, 4, 4) * .5
    haut = np.zeros((S, S)); bord = np.clip((R - r) / .16, 0, 1); haut += .10 * np.sqrt(1 - (1 - bord) ** 2)     # le flanc arrondi
    haut -= .035 * np.exp(-((r - .74) / .018) ** 2)                                   # la rainure autour du fond
    a = np.arctan2(y, x); pts = 44; u = (a / (2 * np.pi) * pts) % 1 - .5; fil = np.exp(-((r - .845) / .016) ** 4) * (np.abs(u) < .33); haut += .022 * fil
    s = etoile(x, y, .46); haut -= .045 / (1 + np.exp(s / .012)); haut += .0035 * grain
    gy, gx = np.gradient(haut, 2 / S); n = np.stack([-gx, gy, np.ones_like(gx)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)   # y monte vers le haut
    n[..., 1] = n[..., 1]; lum = np.clip(n @ L, 0, 1); h = L + [0, 0, 1]; h /= np.linalg.norm(h); eclat = np.clip(n @ h, 0, 1) ** 26
    cuir = np.array([126, 70, 36.]) * (1 + .07 * grain[..., None] + .05 * bruit(S, S, 30, 30)[..., None]); cuir = cuir * (1 - .18 * (s < 0))[..., None]; cuir = np.where((fil > .3)[..., None], np.array([222, 190, 138.]), cuir)
    o = cuir * (.28 + 1.0 * lum)[..., None] + (38 * eclat)[..., None]; alpha = np.clip((R - r) * S / 2 + .5, 0, 1) * 255
    return Image.fromarray(np.dstack([np.clip(o, 0, 255), alpha]).astype('uint8'), 'RGBA')
gobelet().save(SORTIE + 'gobelet.webp', quality=88, method=6)

# Les dés. Une ligne par couleur, une colonne par face. Les points de chaque couleur tranchent sur elle.
COULEURS = [('#a3161c', '#f4ead6'), ('#1d4fa6', '#f4ead6'), ('#d99a12', '#2b1f15'), ('#2b9c80', '#0a231e'), ('#cfc4ad', '#2b1f15'), ('#1c1d22', '#f4ead6')]
G = .235; POINTS = {2: [(G, G), (-G, -G)], 3: [(0, 0), (-G, G), (G, -G)], 4: [(G, G), (G, -G), (-G, G), (-G, -G)], 5: [(0, 0), (G, G), (G, -G), (-G, G), (-G, -G)], 6: [(x, y) for x in (G, -G) for y in (G, 0, -G)]}
rgb = lambda t: np.array([int(t[i:i + 2], 16) / 255 for i in (1, 3, 5)])
def de(corps, points, n, S=300, A=3):
    m = S * A; y, x = np.mgrid[.53:-.53:m * 1j, -.53:.53:m * 1j]; r, c = .13, .37; dx, dy = np.maximum(np.abs(x) - c, 0), np.maximum(np.abs(y) - c, 0); q = np.hypot(dx, dy)
    z = np.sqrt(np.clip(r * r - q * q, 0, None)) / r; N = np.stack([np.sign(x) * dx / r, np.sign(y) * dy / r, z], -1); rp = .088; doux = 1.06 / m * A * .7
    if n == 1: d = etoile(x, y, .33); dedans = np.clip(.5 - d / doux / 2, 0, 1); ax = ay = 0 * x; rp = 1
    else:
        ds = np.stack([np.hypot(x - a, y - b) for a, b in POINTS[n]]); k = ds.argmin(0); P = np.array(POINTS[n]); d = ds.min(0); ax, ay = x - P[k][..., 0], y - P[k][..., 1]; dedans = np.clip(.5 - (d - rp) / doux / 2, 0, 1)
    N = N + (dedans / rp * .75)[..., None] * np.stack([ax, ay, 0 * ax], -1); N /= np.linalg.norm(N, axis=-1, keepdims=True)
    L = np.array([-.5, .42, .76]); L /= np.linalg.norm(L); H = L + [0, 0, 1]; H /= np.linalg.norm(H)
    base = (rgb(corps) * (1 - dedans[..., None]) + rgb(points) * dedans[..., None]) ** 2; lit, ciel = np.clip(N @ L, 0, 1)[..., None], (.5 + .5 * N[..., 2])[..., None]; h = np.clip(N @ H, 0, 1)
    rim = (1 - np.clip(N[..., 2], 0, 1)) ** 4; eclat = (h ** 60 * .55 + h ** 10 * .10 + rim * .16) * (1 - .6 * dedans)
    o = base * (1.55 * lit * np.array([1, .96, .88]) + (.18 + .42 * ciel) * np.array([.88, .95, 1.06])) + eclat[..., None]; o = np.sqrt(o / (1 + .22 * o)) * 255
    a = np.clip((r - q) * m / 1.06 + .5, 0, 1) * 255; return Image.fromarray(np.dstack([np.clip(o, 0, 255), a]).astype('uint8'), 'RGBA').resize((S, S), Image.LANCZOS)
if __name__ == '__main__':
    S = 300; f = Image.new('RGBA', (6 * S, 6 * S))
    for i, (c, p) in enumerate(COULEURS):
        for n in range(1, 7): f.paste(de(c, p, n, S), ((n - 1) * S, i * S))
    f.save(SORTIE + 'des.webp', quality=86, method=6)
    # La carte de l'accueil et l'icône : un gobelet et des dés sur la table.
    bois, coupe = Image.open(SORTIE + 'table.webp').convert('RGBA'), gobelet(900)
    def pose(fond, piece, x, y, taille, angle=0, ombre=.045):
        p = piece.resize((taille, taille), Image.LANCZOS).rotate(angle, Image.BICUBIC, expand=True); l, h = p.size; m = Image.new('L', fond.size); d = int(taille * ombre); m.paste(p.getchannel('A'), (x - l // 2 + d, y - h // 2 + int(d * 1.3)))
        noir = Image.new('RGBA', fond.size, (10, 5, 2, 255)); noir.putalpha(m.filter(ImageFilter.GaussianBlur(taille * ombre * 1.1)).point(lambda v: int(v * .72))); fond.alpha_composite(noir); fond.alpha_composite(p, (x - l // 2, y - h // 2))
    tire = lambda k, n: de(*COULEURS[k], n, 260)
    carte = bois.crop((120, 60, 1480, 1080)).resize((1200, 900), Image.LANCZOS); pose(carte, coupe, 215, 450, 380, 8, .04)   # sur l'accueil, seul le milieu se voit : les dés y sont en rang
    for k, n, x, y, a in ((0, 1, 515, 440, -9), (1, 5, 690, 462, 7), (2, 4, 862, 440, -5), (3, 1, 1040, 458, 11), (4, 6, 560, 205, 24), (5, 3, 905, 190, -16), (1, 2, 330, 120, -26), (2, 6, 1110, 130, 12), (5, 1, 660, 715, -21), (3, 4, 980, 720, 14), (0, 3, 300, 780, 10)): pose(carte, tire(k, n), x, y, 152, a)
    carte.convert('RGB').save(SORTIE + 'carte.webp', quality=84, method=6)
    icone = bois.crop((300, 200, 1000, 900)).resize((512, 512), Image.LANCZOS); pose(icone, coupe, 205, 205, 356, 8, .04); pose(icone, tire(0, 1), 372, 352, 190, 12); pose(icone, tire(2, 5), 168, 408, 138, -14); icone.convert('RGB').save(SORTIE + 'icone.png', optimize=True)
    icone.convert('RGB').save('/tmp/icone.png'); carte.convert('RGB').save('/tmp/carte.png')
