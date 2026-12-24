# Dibuja las láminas de comprobación
import json, sys
from PIL import Image, ImageDraw, ImageFont

L = json.load(open(sys.argv[1]))
f = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 13)
for l, n in zip(L, sys.argv[2:]):
    im = Image.new("RGB", (8 * 170, 8 * 186), "white")
    d = ImageDraw.Draw(im)
    for i, t in enumerate(l):
        x0, y0 = (i % 8) * 170, (i // 8) * 186
        e = 165 / 256
        p = t["p"]
        d.rectangle([x0, y0, x0 + 169, y0 + 185], outline="#ddd")
        for k in range(len(p) // 3):
            if p[3 * k + 2] == 0 and k:
                d.line(
                    [
                        x0 + p[3 * k - 3] * e,
                        y0 + p[3 * k - 2] * e,
                        x0 + p[3 * k] * e,
                        y0 + p[3 * k + 1] * e,
                    ],
                    fill="#999" if k < t["n"] else "black",
                    width=2,
                )
        d.text((x0 + 4, y0 + 168), t["clase"], fill="#b00", font=f)
    im.save(n)
