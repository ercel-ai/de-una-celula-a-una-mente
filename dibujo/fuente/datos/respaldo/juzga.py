# ¿Sirve buscar entre varios intentos? Lo dice el juez distinto (la red de píxeles). No ha entrenado la red ni fijado ningún número de la regla, pero por él se cambió la forma de elegir. Sin PyTorch: juez_np.py
import json, numpy as np, torch
from juez import *

m = Juez().to(memory_format=torch.channels_last)
m.load_state_dict(torch.load("juez.pt"))
torch.set_num_threads(4)
NS = (1, 4, 16, 32, 48, 64)
L = [x for k in range(4) for x in json.load(open(f"in{k}.json"))]
c = np.array([x["c"] for x in L])
n = len(L)


def fotos(D):
    XY = np.array([p[:2] for d in D for p in d], np.float32)
    P = np.array([1 if p[2] else 0 for d in D for p in d], np.uint8)
    return pintaf(XY, P, np.cumsum([0] + [len(d) for d in D]))


r = []
A = []
for q, k in enumerate(NS):
    p = prob(m, fotos([x["b"] + x["o"][q][2] for x in L]))
    a = p.argmax(1) == c
    A.append(a)
    r.append(
        dict(
            intentos=k,
            bien=int(a.sum()),
            valor=round(100 * float(a.mean()), 1),
            puntos=round(float(np.mean([x["o"][q][3] for x in L]))),
        )
    )
    print(
        r[-1],
        round(float(p[np.arange(n), c].mean()), 3),
        "los deja como están",
        sum(x["o"][q][1] for x in L),
    )
solo = round(100 * float((prob(m, fotos([x["b"] for x in L])).argmax(1) == c).mean()), 1)
print("sin terminar", solo)
X, P, O, C = examen()
h = prob(m, pinta(X, P, O, np.array([x["i"] for x in L]))).argmax(1) == c
hum = round(100 * float(h.mean()), 1)
print("los de las personas", hum)
todo = prob(m, pinta(X, P, O, np.arange(len(C)))).argmax(1) == C
print(
    "48 contra 1, emparejados",
    int((A[4] & ~A[0]).sum()),
    int((A[0] & ~A[4]).sum()),
    "| juez en 25.600",
    round(100 * float(todo.mean()), 1),
)
json.dump(
    dict(
        casos=n,
        filas=r,
        sinTerminar=solo,
        personas=hum,
        juezEn25600=round(100 * float(todo.mean()), 1),
    ),
    open("juez_crudo.json", "w"),
)
