# Dos juegos de hojas a ciegas con las salidas de la red de antes y la nueva: valorar (mezcladas, de 0 a 3) y parejas (mismo comienzo, izquierda y derecha al azar)
import sys, json, random, os

sys.path[:0] = ["trabajo/mejora", "trabajo/"]
from hojas import hoja, celda, F, G
from clases import ES
from PIL import Image, ImageDraw

sal = sys.argv[1]
V = json.load(open(sys.argv[2]))
N = json.load(open(sys.argv[3]))
assert [x["a"] for x in V] == [x["a"] for x in N]
os.makedirs(sal, exist_ok=True)
r = random.Random(7)
M = [
    dict(b=x["b"], p=x["p"], c=ES.index(x["c"]), q=q, a=x["a"])
    for q, L in (("vieja", V), ("nueva", N))
    for x in L
]
r.shuffle(M)
json.dump(M, open(sal + "/clave-valorar.json", "w"))
for h in range(0, len(M), 64):
    hoja(M[h : h + 64], f"{sal}/v{h//64:02d}.png")
P = [(v, n) for v, n in zip(V, N)]
r.shuffle(P)
K = []
L = 230
S = 2
C = 3
H = 6
for h in range(0, len(P), C * H):
    im = Image.new("RGB", (S * (C * (2 * L + 20)), S * (H * (L + 8))), (8, 6, 30))
    d = ImageDraw.Draw(im)
    T = []
    for i, (v, n) in enumerate(P[h : h + C * H]):
        g = r.random() < 0.5
        K.append(dict(a=v["a"], izq="nueva" if g else "vieja"))
        X = (i % C) * (2 * L + 20)
        Y = (i // C) * (L + 8)
        d.rectangle([S * X, S * Y, S * (X + 2 * L), S * (Y + L)], outline=(120, 120, 170))
        d.line([S * (X + L), S * Y, S * (X + L), S * (Y + L)], fill=(60, 60, 100))
        for j, x in enumerate((n, v) if g else (v, n)):
            celda(d, dict(b=x["b"], p=x["p"]), X + j * L, Y, L)
            T.append((X + j * L + (34 if j == 0 else 6), Y + 3, x["c"]))
        T.append((X + 4, Y + 1, str(h + i + 1)))
    im = im.resize((im.width // S, im.height // S), Image.LANCZOS)
    d = ImageDraw.Draw(im)
    for X, Y, t in T:
        d.text((X, Y), t, fill=(255, 170, 90), font=G if t.isdigit() else F)
    im.save(f"{sal}/p{h//(C*H):02d}.png")
json.dump(K, open(sal + "/clave-parejas.json", "w"))
print(len(M), "valorar en", -(-len(M) // 64), "hojas;", len(P), "parejas en", -(-len(P) // (C * H)))
