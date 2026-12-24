# Junta los votos de los revisores: python3 cuenta.py carpeta salida.json
import json, sys, numpy as np

D, R = sys.argv[1:3]
K = json.load(open(D + "/clave-parejas.json"))
M = json.load(open(D + "/clave-valorar.json"))
T = json.load(open(R))
T = T.get("result", T) if isinstance(T, dict) else T
arr = (
    {a["n"]: a for a in json.load(open("trabajo/ab/arr.json"))}
    if len(sys.argv) < 4
    else {a["n"]: a for a in json.load(open(sys.argv[3]))}
)
V = [[] for _ in K]
N = [[] for _ in M]
for x in T:
    for h in x["h"] or []:
        i = int(h["h"][1:])
        s = "".join(h["filas"])
        if x["t"] == "p":
            for j, c in enumerate(s):
                k = i * 18 + j
                if k < len(K) and c in "IDE":
                    V[k].append(
                        0 if c == "E" else (1 if (c == "I") == (K[k]["izq"] == "nueva") else -1)
                    )
        else:
            for j, c in enumerate(s):
                if i * 64 + j < len(M):
                    N[i * 64 + j].append(int(c))
tipo = lambda a: arr[a]["tipo"] if a in arr else "?"
for t in ("todos", "persona", "figura"):
    f = [k for k in range(len(K)) if t == "todos" or tipo(K[k]["a"]) == t]
    v = [x for k in f for x in V[k]]
    g = v.count(1)
    p = v.count(-1)
    s = [np.sign(sum(V[k])) for k in f if V[k]]
    print(
        f"{t}: votos nueva {g} vieja {p} empate {v.count(0)} -> nueva {100*g/max(1,g+p):.1f} % | por mayoría {s.count(1)} a {s.count(-1)}, {s.count(0)} iguales"
    )
    for q in ("vieja", "nueva"):
        n = [
            x
            for k in range(len(M))
            if M[k]["q"] == q and (t == "todos" or tipo(M[k]["a"]) == t)
            for x in N[k]
        ]
        m = [
            np.mean(N[k])
            for k in range(len(M))
            if M[k]["q"] == q and N[k] and (t == "todos" or tipo(M[k]["a"]) == t)
        ]  # como en resultados/a-ciegas: un dibujo es flojo si su media no llega a 1,5
        if m:
            print(
                f"   {q}: flojos {sum(x<1.5 for x in m)} de {len(m)}, {100*np.mean(np.array(m)<1.5):.1f} %"
            )
        if n:
            print(
                f"   {q}: media {np.mean(n):.3f}, con 0 o 1 {100*np.mean(np.array(n)<2):.1f} %, con 0 {100*np.mean(np.array(n)==0):.1f} %, con 3 {100*np.mean(np.array(n)==3):.1f} % ({len(n)} notas)"
            )
nota = {(M[k]["q"], M[k]["a"]): np.mean(N[k]) for k in range(len(M)) if N[k]}
bien = [
    a for q, a in nota if q == "vieja" and nota[q, a] >= 2
]  # lo que ya salía bien, ¿se estropea?
print(
    f"de los {len(bien)} que con la primera salían bien (media de 2 o más), con la de ahora salen flojos {sum(nota['nueva',a]<1.5 for a in bien)}"
)
