import json, sys
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, __file__.rsplit("/", 2)[0])
from clases import ES

F = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 9)


def hoja(l, sal, W=20, T=76):
    im = Image.new("RGB", (W * T, -(-len(l) // W) * (T + 10)), (255, 255, 255))
    d = ImageDraw.Draw(im)
    for k, (t, n) in enumerate(l):
        ox, oy = k % W * T + 3, k // W * (T + 10) + 2
        for s in t:
            p = [
                (ox + s[i] * (T - 6) / 256, oy + s[i + 1] * (T - 6) / 256)
                for i in range(0, len(s), 2)
            ]
            if len(p) > 1:
                d.line(p, fill=(0, 0, 0), width=1)
        d.text((ox, oy + T - 6), n[:14], fill=(180, 0, 0), font=F)
    im.save(sal)


def tr(x, p):
    o = []
    for (a, b), q in zip(x, p):
        if q == 1 or not o:
            o.append([])
        o[-1] += [a, b]
    return o


if __name__ == "__main__":
    M = json.load(open("muestra.json"))
    hoja([(tr(*M[k][0]), ES[k]) for k in range(256)], "h_apr.png")
    m = json.load(open("m240.json"))
    hoja([(x["t"], ES[x["c"]]) for x in m["m"]], "h_exa.png")
    hoja([(x["t"], ES[x["c"]] + ">" + ES[x["r"][4][0]]) for x in m["fa"]], "h_fa.png", 8, 140)
