# Lo que se miró después de dar el resultado, contado desde los mismos votos. Solo mide: no cambia las condiciones.
# uso: python3 despues.py   (en esta carpeta; con la biblioteca de Python basta)
import json
import random
from collections import Counter, defaultdict

DE = "resultado/"
abre = lambda f: json.load(open(DE + f, encoding="utf8"))
# lo que la página nueva multiplica por 2,5: la lista de dibujo/fuente/noche/visitante.js
JS = open("../../dibujo/fuente/noche/visitante.js", encoding="utf8").read()
FRECUENTE = JS[JS.index("new Set(") :].split("'")[1].split()
jurado = abre("jurado.json")["result"]
parejas = {c["n"]: c for c in abre("clave-parejas.json")}
sueltos = {x["num"]: x for x in abre("clave-sueltos.json")}
votos = {n: Counter() for n in parejas}
for revisor in jurado["parejas"]:
    for f in revisor["filas"]:
        izq = parejas[f["n"]]["izq"]
        votos[f["n"]][izq if f["e"] == "izq" else "nueva" if izq == "vieja" else "vieja"] += 1
notas = defaultdict(list)
for revisor in jurado["notas"]:
    for f in revisor["filas"]:
        notas[f["n"]].append(f["q"])
P = {tuple(c["k"]): votos[n] for n, c in parejas.items()}
S = {(x["red"], x["a"], x["s"]): x for x in sueltos.values()}
flojo = {k: sum(notas[x["num"]]) / len(notas[x["num"]]) < 1.5 for k, x in S.items()}
claves = sorted({k[1:] for k in S})
semilla0 = min(s for _, s in claves)


def cuenta(ks):
    nueva = sum(P[a, s - desfase]["nueva"] for a, s in ks)
    todos = sum(sum(P[a, s - desfase].values()) for a, s in ks)
    malo = lambda red: 100 * sum(flojo[red, a, s] for a, s in ks) / len(ks)
    return nueva, todos, malo("vieja"), malo("nueva")


def di(que, ks):
    n, t, v, h = cuenta(ks)
    print(f"{que}: {len(ks)} parejas, eligen la nueva {n} de {t}, flojos del {v:.0f} al {h:.0f} %")


desfase = semilla0 - min(s for _, s in P)
di("Todos", claves)
di("Sin persona-caracol", [k for k in claves if k[0] != "persona-caracol"])
cosa = {a: a.split("-", 1)[1] for a, _ in claves}
frecuentes = sorted(a for a in cosa if cosa[a] in FRECUENTE)
print(f"Comienzos de cosas que la página nueva multiplica por 2,5: {len(frecuentes)} de {len(cosa)}")
misma = [k for k in claves if S["vieja", *k]["c"] == S["nueva", *k]["c"]]
print(f"Parejas en que las dos redes dibujan cosas distintas: {len(claves) - len(misma)} de {len(claves)}")
di("Las que dibujan la misma cosa", misma)
sin = {(x["a"], x["s"] - min(y["s"] for y in abre("sin-favoritos.json")) + semilla0): x["c"] for x in abre("sin-favoritos.json")}
otra = [k for k in claves if sin[k] != S["nueva", *k]["c"]]
n, t, _, h = cuenta([k for k in claves if k not in otra])
print(f"Sin multiplicar nada a mano, la nueva dibujaría otra cosa en {len(otra)} de {len(claves)}. Dando por perdidas esas parejas y por flojos esos dibujos: {n} de {cuenta(claves)[1]}, flojos el {100 * (len(otra) + round(h * (len(claves) - len(otra)) / 100)) / len(claves):.0f} %")
malos = Counter(cosa[k[1]] for k, f in flojo.items() if f and k[0] == "nueva")
print("Los flojos de la nueva:", ", ".join(f"{c} {n}" for c, n in malos.most_common()))
unanimes = sum(max(v.values()) == 3 for v in P.values())
print(f"Parejas en que los tres revisores dicen lo mismo: {unanimes} de {len(P)}")
azar, rep = random.Random(1), []
for _ in range(10000):
    ks = [(a, s) for a in azar.choices(sorted(cosa), k=len(cosa)) for b, s in claves if a == b]
    n, t, _, h = cuenta(ks)
    rep.append((100 * n / t, h))
rango = lambda i: "entre el {:.0f} y el {:.0f} %".format(*(sorted(r[i] for r in rep)[q] for q in (250, 9749)))
print(f"Sorteando otra vez los 32 comienzos, 95 de cada 100 veces: la eligen {rango(0)}; flojos, {rango(1)}")
otros = abre("jurado-regla-y-red.json")
for cual, que in (("red", "La red nueva contra la primera, las dos con la regla de antes"), ("regla", "La regla nueva contra la de antes, las dos con la red nueva")):
    izq, g = {c["n"]: c["izq"] for c in abre(f"clave-parejas-{cual}.json")}, Counter()
    for revisor in otros[cual]:
        for f in revisor["filas"]:
            g[izq[f["n"]] if f["e"] == "izq" else "igual" if f["e"] != "der" else "nueva" if izq[f["n"]] == "vieja" else "vieja"] += 1
    print(f"{que}: {g['nueva']} de {g['nueva'] + g['vieja']}, y {g['igual']} iguales")
# las dos reglas, con la misma red: en cuántas parejas dibujan la misma cosa, y qué se vota en esas
nn, nv = ({(x["a"], x["s"]): x["c"] for x in abre(f)} for f in ("nn.json", "nv.json"))
clave, g, iguales = {c["n"]: c for c in abre("clave-parejas-regla.json")}, Counter(), set()
for revisor in otros["regla"]:
    for f in revisor["filas"]:
        c = clave[f["n"]]
        if nn[tuple(c["k"])] == nv[tuple(c["k"])]:
            iguales.add(f["n"])
            g[c["izq"] if f["e"] == "izq" else "igual" if f["e"] != "der" else "nueva" if c["izq"] == "vieja" else "vieja"] += 1
print(f"Las dos reglas dibujan la misma cosa en {len(iguales)} de {len(clave)} parejas. En esas, la nueva: {g['nueva']} de {g['nueva'] + g['vieja']}, y {g['igual']} iguales")
