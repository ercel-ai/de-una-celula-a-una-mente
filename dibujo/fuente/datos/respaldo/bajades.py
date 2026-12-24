# Los descartados: dibujos que el juego de Google NO reconoció. Del principio de cada fichero (la red nunca los ha visto: se quitaron al preparar los datos)
import sys, json, os, urllib.request, urllib.parse

sys.path.insert(0, __file__.rsplit("/", 2)[0])
from clases import EN
from concurrent.futures import ThreadPoolExecutor


def uno(k):
    o = []
    tot = 0
    ini = 0
    while len(o) < 20 and ini < 6_000_000:
        r = urllib.request.Request(
            "https://storage.googleapis.com/quickdraw_dataset/full/simplified/"
            + urllib.parse.quote(EN[k])
            + ".ndjson",
            headers={"Range": f"bytes={ini}-{ini+599999}"},
        )
        b = urllib.request.urlopen(r, timeout=60).read()
        l = b.split(b"\n")[1 if ini else 0 : -1]
        for x in l:
            d = json.loads(x)
            tot += 1
            if not d["recognized"]:
                o.append(d["drawing"])
        ini += 600000
    return k, o[:20], tot, len(o)


with ThreadPoolExecutor(4) as p:
    R = list(p.map(uno, range(256)))
json.dump([r[1] for r in R], open("desc/descartados.json", "w"))
print(
    min(len(r[1]) for r in R),
    sum(r[3] for r in R) / sum(r[2] for r in R),
    "descartados sobre leídos",
    sum(r[2] for r in R),
)
