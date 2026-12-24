# Hojas de 8x8 para puntuar a ciegas: blanco lo que había, azul lo que se añadió. Las de personas y las de la red van mezcladas
import sys, json, random

sys.path.insert(0, "trabajo/")
from clases import ES
from PIL import Image, ImageDraw, ImageFont
import os

F = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 15)
G = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 18)


def celda(d, x, ox, oy, L=200, S=2):
    P = x["b"] + x["p"]
    n = len(x["b"])
    xs = [q[0] for q in P]
    ys = [q[1] for q in P]
    e = min(1.05, (L - 26) / max(max(xs) - min(xs), max(ys) - min(ys), 1))
    cx = (min(xs) + max(xs)) / 2
    cy = (min(ys) + max(ys)) / 2
    a0 = None
    for j, q in enumerate(P):
        a = (S * (ox + L / 2 + (q[0] - cx) * e), S * (oy + 18 + (L - 18) / 2 + (q[1] - cy) * e))
        c = (240, 240, 240) if j < n else (90, 170, 255)
        if a0 and not q[2]:
            d.line([a0, a], fill=c, width=2 * S)
        else:
            d.ellipse([a[0] - S, a[1] - S, a[0] + S, a[1] + S], fill=c)
        a0 = a


def hoja(l, sal, L=200, C=8, rot=True):
    S = 2
    f = -(-len(l) // C)
    H = L + 4
    im = Image.new("RGB", (S * (26 + C * H), S * (4 + f * H)), (8, 6, 30))
    d = ImageDraw.Draw(im)
    pon = []
    for i, x in enumerate(l):
        ox, oy = 26 + (i % C) * H, 2 + (i // C) * H
        d.rectangle([S * ox, S * oy, S * (ox + L), S * (oy + L)], outline=(70, 70, 120))
        celda(d, x, ox, oy, L)
        pon.append((ox, oy, x))
    im = im.resize((im.width // S, im.height // S), Image.LANCZOS)
    d = ImageDraw.Draw(im)
    for ox, oy, x in pon:
        if rot:
            d.text((ox + 5, oy + 2), ES[x["c"]] if x["c"] >= 0 else "", fill=(255, 170, 90), font=F)
    for i in range(f):
        d.text((6, 2 + i * H + L // 2 - 8), str(i + 1), fill=(255, 170, 90), font=G)
    im.save(sal)


if __name__ == "__main__":
    sal, sem = sys.argv[1], int(sys.argv[2])
    D = []
    for f in sys.argv[3:]:
        D += [x for x in json.load(open(f)) if x["t"] == "persona" or "k" in x]
    random.Random(sem).shuffle(D)
    D = D[: len(D) // 64 * 64]
    os.makedirs(sal, exist_ok=True)
    json.dump(D, open(sal + "/clave.json", "w"))
    for h in range(0, len(D), 64):
        hoja(D[h : h + 64], f"{sal}/h{h//64:03d}.png")
    print(len(D), len(D) // 64)
