"""Compose l'image de l'accueil (carte.webp) et l'icône (icone.png) avec les images de bois.py. Depuis la racine : python3 tools/crokinole/carte.py"""
from PIL import Image
I = 'crokinole/img/'; P = Image.open(I + 'plateau.webp').convert('RGBA'); F = Image.open(I + 'fond.webp').convert('RGBA'); M = Image.open(I + 'lustre.webp').convert('RGBA')
ombre = Image.new('RGBA', (192, 192)); ombre.putdata([(26, 11, 4, int(150 * max(0, min(1, (88 - ((x - 102) ** 2 + (y - 108) ** 2) ** .5) / 26)))) for y in range(192) for x in range(192)])
def scene(z, w, h, cx, cy, jetons):
    """z : pixels par unité ; (cx, cy) : le point du plateau au milieu de l'image."""
    im = F.resize((max(w, h) * 2,) * 2).crop((0, 0, w, h)); n = round(968 * z); im.alpha_composite(P.resize((n, n), Image.LANCZOS).crop((a := round(n / 2 + cx * z - w / 2), b := round(n / 2 + cy * z - h / 2), a + w, b + h)))
    d = round(48 * z)
    for c, x, y, r in jetons:
        px, py = round(w / 2 + (x - cx) * z - d / 2), round(h / 2 + (y - cy) * z - d / 2); g = Image.new('RGBA', im.size)
        for t in (ombre, Image.open(I + f'jeton-{c}.webp').convert('RGBA').rotate(r, Image.BICUBIC), M): g.paste(t.resize((d, d), Image.LANCZOS), (px, py)); im.alpha_composite(g); g.paste((0, 0, 0, 0), (0, 0, *im.size))
    return im.convert('RGB')
J = [(0, 42, -22, 20), (1, -58, 36, 70), (1, 98, 72, 130), (0, -128, -84, 200), (0, -20, 128, 250), (1, 30, -150, 15), (1, -215, 60, 95), (0, 190, -70, 310)]
scene(2.1, 1200, 900, 0, 0, J).save(I + 'carte.webp', quality=84, method=6)
scene(2.3, 512, 512, 0, 0, [(0, 52, -26, 20), (1, -48, 40, 70)]).save(I + 'icone.png', optimize=True)
