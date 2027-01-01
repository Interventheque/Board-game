# Dessine les cartes de Mémoire à partir des images des autres jeux : python3 tools/memoire/images.py
# Écrit dans memoire/img/ : 0 à 23 (les faces), dos, table, icone et carte (celle de l'accueil).
import math, os, colorsys
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../'); OUT = R + 'memoire/img/'; N = 320; K = 3
# nom, fichier, découpe (ou None), teinte du fond, taille, rotation
P = [
 ('cesar', 'img/chef-0.webp', None, '#f3c64b', .92, 0), ('locomotive', 'trains/img/wagon-locomotive.webp', None, '#f08a7a', .96, 0),
 ('porte-avions', 'bataille-navale/img/porte-h.webp', None, '#2b86b5', 1.12, 45), ('des', 'DES', None, '#8f1420', 1, 0),
 ('wagon-vert', 'trains/img/wagon-vert.webp', None, '#a5d98c', .96, 0), ('montagne', 'img/china/mont-0.webp', None, '#9fd3f2', .92, 0),
 ('cleopatre', 'img/chef-3.webp', None, '#f2a25c', .92, 0), ('feu', 'img/pot.webp', None, '#3b3f6e', .96, 0),
 ('bateau', 'img/bateau-0.webp', (0, 0, 280, 272), '#8fd6d0', .94, 0), ('wagon-rose', 'trains/img/wagon-rose.webp', None, '#c9a7ee', .96, 0),
 ('catapulte', 'img/catapulte-0.webp', (0, 0, 260, 236), '#e6d3a3', .9, 0), ('avion', 'bataille-navale/img/avion.webp', None, '#5aa9e6', .84, 45),
 ('pompee', 'img/chef-1.webp', None, '#f7d9a8', .92, 0), ('roue', 'img/roue.webp', None, '#8cc7a1', .74, 0),
 ('wagon-jaune', 'trains/img/wagon-jaune.webp', None, '#6f9fd8', .96, 0), ('feuille', 'FEUILLE', None, '#0f5a4c', 1, 0),
 ('jonque', 'img/china/galere-1.webp', (0, 0, 320, 300), '#f4b6c2', .94, 0), ('sous-marin', 'bataille-navale/img/sous-h.webp', None, '#f0d37a', 1.1, -45),
 ('crassus', 'img/chef-2.webp', None, '#8d78c9', .92, 0), ('wagon-orange', 'trains/img/wagon-orange.webp', None, '#7cc4c9', .96, 0),
 ('soldat', 'img/soldat-0.webp', (60, 0, 360, 264), '#b9cf7a', .92, 0), ('wagon-turquoise', 'trains/img/wagon-turquoise.webp', None, '#f7ead0', .96, 0),
 ('wagon-brun', 'trains/img/wagon-brun.webp', None, '#e9b04a', .96, 0), ('wagon-mauve', 'trains/img/wagon-mauve.webp', None, '#f6d84f', .96, 0),
]
rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
mix = lambda a, b, t: tuple(round(x + (y - x) * t) for x, y in zip(a, b))
def halo(n, c, clair=.45, sombre=.22):   # un fond plus clair au milieu
    m = Image.radial_gradient('L').resize((n, n)); return Image.composite(Image.new('RGB', (n, n), mix(c, (20, 20, 40), sombre)), Image.new('RGB', (n, n), mix(c, (255, 255, 255), clair)), m)
def objet(im, decoupe):
    im = im.convert('RGBA'); im = im.crop(decoupe) if decoupe else im
    a = im.getchannel('A').point(lambda v: 255 if v > 150 else 0); return im, a.getbbox()
def face(f, decoupe, teinte, taille, tourne):
    n = N * 2; im = halo(n, rgb(teinte)).convert('RGBA')
    if f == 'DES': i = Image.open(R + 'img/app.png').convert('RGBA').resize((n, n), Image.LANCZOS); return i.resize((N, N), Image.LANCZOS)
    if f == 'FEUILLE': i = Image.open(R + 'trains/img/carte-dos.webp').convert('RGBA'); return i.crop((240 - 104, 168 - 104, 240 + 104, 168 + 104)).resize((N, N), Image.LANCZOS)
    i = Image.open(R + f).convert('RGBA')
    if tourne:
        i = i.rotate(tourne, expand=True, resample=Image.BICUBIC)
    i, b = objet(i, decoupe); w, h = b[2] - b[0], b[3] - b[1]; place = n * .8 * taille; s = min(place / w, place / h)
    if tourne: s = n * .8 * taille / max(w, h)
    i = i.resize((round(i.width * s), round(i.height * s)), Image.LANCZOS); im.alpha_composite(Image.new('RGBA', (n, n)))
    c = Image.new('RGBA', (n, n)); c.paste(i, (round(n / 2 - (b[0] + b[2]) / 2 * s), round(n / 2 - (b[1] + b[3]) / 2 * s))); im = Image.alpha_composite(im, c)
    return im.resize((N, N), Image.LANCZOS)
def dos():
    n = N * K; c = n / 2; im = halo(n, rgb('#1b2f63'), .14, .35); d = ImageDraw.Draw(im); pale = (52, 78, 138); o = (230, 189, 96)
    for k in range(-n, 2 * n, n // 10): d.line([(k, 0), (k + n, n)], fill=pale, width=4); d.line([(k, n), (k + n, 0)], fill=pale, width=4)
    for m, e in ((.055, 9), (.085, 4)): d.rounded_rectangle((n * m, n * m, n * (1 - m), n * (1 - m)), n * (.11 - m * .5), outline=o, width=e)
    r = n * .27; d.ellipse((c - r, c - r, c + r, c + r), fill=(20, 34, 76), outline=o, width=10); r *= .87; d.ellipse((c - r, c - r, c + r, c + r), outline=o, width=3)
    for j, (L, l, t) in enumerate(((.15, .045, o), (.2, .055, (246, 214, 134)))):   # une rose des vents
        for q in range(4):
            a = q * math.pi / 2 + (math.pi / 4 if j == 0 else 0); p = lambda r, b: (c + n * r * math.sin(b), c - n * r * math.cos(b))
            d.polygon([(c, c), p(l, a - math.pi / 4), p(L, a)], fill=t); d.polygon([(c, c), p(l, a + math.pi / 4), p(L, a)], fill=mix(t, (90, 55, 10), .45))
    return im.resize((N, N), Image.LANCZOS)
def table():
    b = Image.open(R + 'corridor/img/fond.webp').convert('RGB'); b = b.resize((1400, 980), Image.LANCZOS)
    g = b.convert('L'); m = sum(g.resize((40, 28)).tobytes()) / 1120
    return Image.merge('RGB', [g.point(lambda v, k=k: max(0, min(255, round(k + (v - m) * 1.7)))) for k in (126, 76, 42)])
def carte(im, n, e):   # une carte posée, avec son bord crème et son épaisseur
    S = n * 2; c = Image.new('RGBA', (S, S)); d = ImageDraw.Draw(c); r = S * .1; h = e * 2
    d.rounded_rectangle((0, h, S - 1, S - 1), r, fill=(188, 164, 122)); d.rounded_rectangle((0, 0, S - 1, S - 1 - h), r, fill=(252, 244, 226))
    m = round(S * .045); w = S - 2 * m; k = Image.new('L', (w, w), 0); ImageDraw.Draw(k).rounded_rectangle((0, 0, w - 1, w - 1), r * .7, fill=255); c.paste(im.convert('RGB').resize((w, w), Image.LANCZOS), (m, m - h // 2), k); return c
def poser(fond, im, n, x, y, a):
    c = carte(im, n, n // 34).rotate(a, expand=True, resample=Image.BICUBIC); c = c.resize((c.width // 2, c.height // 2), Image.LANCZOS)
    o = Image.new('RGBA', fond.size); o.paste((20, 8, 0, 150), (x - c.width // 2 + n // 30, y - c.height // 2 + n // 16), c.getchannel('A')); fond.alpha_composite(o.filter(ImageFilter.GaussianBlur(n / 26))); fond.alpha_composite(c, (x - c.width // 2, y - c.height // 2)) if x - c.width // 2 >= 0 and y - c.height // 2 >= 0 else fond.paste(c, (x - c.width // 2, y - c.height // 2), c)
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); F = [face(*p[1:]) for p in P]; D = dos(); T = table()
    for i, f in enumerate(F): f.convert('RGB').save(f'{OUT}{i}.webp', quality=86)
    D.save(OUT + 'dos.webp', quality=88); T.save(OUT + 'table.webp', quality=72)
    a = T.resize((1286, 900)).crop((0, 0, 1200, 900)).convert('RGBA'); g = [[D, F[1], D, D], [D, F[0], F[0], D], [F[11], D, D, F[8]]]
    for y in range(3):
        for x in range(4): poser(a, g[y][x], 272, 150 + 300 * x, 150 + 300 * y, 0)
    a.convert('RGB').save(OUT + 'carte.webp', quality=84)
    i = T.crop((100, 100, 612, 612)).convert('RGBA'); poser(i, D, 300, 190, 220, 10); poser(i, F[0], 300, 318, 292, -8); i.convert('RGB').save(OUT + 'icone.png')
