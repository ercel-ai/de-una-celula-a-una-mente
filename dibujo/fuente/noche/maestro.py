# Red que pone nota: parte de la red que dibuja y aprende, con las valoraciones, a distinguir un buen dibujo de uno malo
import sys, json, time, argparse, numpy as np, torch, torch.nn as nn, torch.nn.functional as F

sys.path.insert(0, "trabajo/")
from red2 import *
from motor2.exporta import lee

A = argparse.ArgumentParser()
A.add_argument("--de", default="../pesos-completos.bin")
A.add_argument("--sigue", default="")
A.add_argument("--lab", default="lab.json")
A.add_argument("--ep", type=float, default=6)
A.add_argument("--lr", type=float, default=2e-4)
A.add_argument("--fijo", type=int, default=0)
A.add_argument("--capas", type=int, default=6)
A.add_argument("--sal", default="maestro")
A.add_argument("--par", type=float, default=1.0)
A.add_argument("--hilos", type=int, default=4)
A.add_argument("--todo", type=int, default=0)
A.add_argument("--sem", type=int, default=0)


class Nota(nn.Module):
    def __init__(s, d=192, nl=6):
        super().__init__()
        s.R = Red(d, nl, d // 32, 3 * d)
        s.a = nn.Linear(2 * d, 64)
        s.b = nn.Linear(64, 1)

    def forward(s, b):
        h = s.R.tronco(b).float()
        v = b["val"].float()
        m = (h * v[..., None]).sum(1) / v.sum(1, keepdim=True)
        u = h[torch.arange(len(h)), b["L"]]
        return s.b(F.relu(s.a(torch.cat([m, u], -1))))[:, 0]


def lote(D, r=None, fijo170=False):
    B = len(D)
    L = [len(d["f"]) for d in D]
    T = max(L)
    xy = np.zeros((B, T + 1, 2), np.float32)
    pe = np.full((B, T + 1), 0)
    pe[:, 0] = 2
    ini = np.zeros_like(xy)
    for i, d in enumerate(D):
        f = d["f"]
        q = f[:, :2]
        lo = q.min(0)
        w = (q.max(0) - lo).max()
        if r is not None:
            a = r.normal(0, 0.05)
            s = -1 if r.random() < 0.5 else 1
            c = q - 128
            c = c * [s, 1] * np.exp(r.normal(0, 0.05, 2))
            c = c @ np.array([[np.cos(a), np.sin(a)], [-np.sin(a), np.cos(a)]])
            q = c
            lo = q.min(0)
            wh = q.max(0) - lo
            e = r.uniform(110, 220) / max(wh.max(), 1)
            u = 0.5 + (r.random(2) - 0.5) * 0.5
            q = (q - lo) * e + 6 + u * (244 - wh * e)
        elif fijo170:
            wh = q.max(0) - lo
            e = 170 / max(wh.max(), 1)
            q = (q - lo) * e + 6 + 0.5 * (244 - wh * e)
        n = L[i]
        p = f[:, 2].astype(int)
        xy[i, 1 : n + 1] = q
        pe[i, 1 : n + 1] = p
        j = np.maximum.accumulate(np.where(p == 1, np.arange(n), 0))
        ini[i, 1 : n + 1] = q[j]
    L = torch.tensor(L)
    val = torch.arange(T + 1)[None] <= L[:, None]
    return dict(
        xy=torch.from_numpy(xy),
        ini=torch.from_numpy(ini),
        pen=torch.from_numpy(pe),
        sabe=torch.ones(B, T + 1, dtype=torch.bool),
        c=torch.tensor([d["c"] for d in D]),
        val=val,
        L=L,
    )


def abre_jueces(ruta="jueces/"):
    import csv
    from clases import ES

    I = json.load(open(ruta + "intentos-384.json"))
    N = {
        (x["arranque"], int(x["semilla"]), int(x["intento"])): x
        for x in csv.DictReader(open(ruta + "valoraciones-384-intentos.csv"))
    }
    o = []
    for x in I:
        n = N[(x["a"], x["s"], x["i"])]
        o.append(
            dict(
                f=np.array(x["b"] + x["p"], float)[:158],
                c=ES.index(x["c"]),
                y=np.mean([float(n[k]) for k in ("ilustrador", "visitante", "investigador")]),
                g=(x["a"], x["s"]),
                n=float(n["nota_de_la_red"]),
            )
        )
    return o


def elige(
    J, s
):  # nota media de los revisores al elegir con la puntuación s entre los 32 de cada caso
    G = {}
    for x, v in zip(J, s):
        G.setdefault(x["g"], []).append((v, x["y"]))
    return (
        np.mean([max(l, key=lambda t: t[0])[1] for l in G.values()]),
        np.mean([np.mean([t[1] for t in l]) for l in G.values()]),
        np.mean([max(t[1] for t in l) for l in G.values()]),
    )


def pasa(M, D, k=64, **z):
    o = np.zeros(len(D))
    q = np.argsort([len(d["f"]) for d in D])
    with torch.no_grad(), torch.autocast("cpu", torch.bfloat16):
        for i in range(0, len(q), k):
            j = q[i : i + k]
            o[j] = M(lote([D[t] for t in j], **z)).float().numpy()
    return o


if __name__ == "__main__":
    a = A.parse_args()
    torch.set_num_threads(a.hilos)
    torch.manual_seed(a.sem)
    r = np.random.default_rng(a.sem)
    E = lee(a.de)["ema"]
    M = Nota(E["nf.g"].shape[0])
    M.R.load_state_dict(E, strict=False)
    a.sigue and print(M.load_state_dict(torch.load(a.sigue, weights_only=False)["m"]))
    if a.capas < 6:
        M.R.bl = M.R.bl[: a.capas]
    X = [x for x in json.load(open(a.lab)) if len(x["b"]) + len(x["p"]) <= 150]
    for x in X:
        x["f"] = np.array(x["b"] + x["p"], float)
    J = abre_jueces()
    ent = [x for x in X if a.todo or not x["prueba"]]
    pru = [x for x in X if x["prueba"]]
    print(len(ent), len(pru), len(J), flush=True)
    if a.fijo:
        for n, p in M.R.named_parameters():
            p.requires_grad_(False)
    gr = [
        dict(params=[p for p in M.R.parameters() if p.requires_grad], lr=a.lr),
        dict(params=list(M.a.parameters()) + list(M.b.parameters()), lr=1e-3),
    ]
    gr = [g for g in gr if g["params"]]
    O = torch.optim.AdamW(gr, weight_decay=0.02, betas=(0.9, 0.98))
    base = [g["lr"] for g in gr]
    G = {}
    for i, x in enumerate(ent):
        G.setdefault(("p", i) if x["t"] == "persona" else ("r", x["a"]), []).append(i)
    G = list(G.values())
    n = int(a.ep * len(ent) / 64)
    t0 = time.time()
    k = 0
    ac = 0

    def mide(tag):
        s = pasa(M, J)
        e, m, x = elige(J, s)
        y = np.array([d["y"] for d in J])
        p = pasa(M, pru)
        yp = np.array([d["y"] for d in pru])
        re = np.array([d["t"] == "red" for d in pru])
        print(
            f"{tag} jueces: elige {e:.2f} (azar {m:.2f}, mejor {x:.2f}) corr {np.corrcoef(s,y)[0,1]:.3f} | propias: corr {np.corrcoef(p,yp)[0,1]:.3f} red {np.corrcoef(p[re],yp[re])[0,1]:.3f} ecm {((p-yp)**2).mean():.3f} de {yp.var():.3f} | {time.time()-t0:.0f}s",
            flush=True,
        )

    while k < n:
        r.shuffle(G)
        L = []
        for g in G:
            L += g
            if len(L) >= 64:
                b = [ent[i] for i in L]
                L = []
                f = k / n
                for q, l in zip(gr, base):
                    q["lr"] = l * min(1, (k + 1) / 50) * max(0.02, 1 - f)
                for q, l in zip(O.param_groups, gr):
                    q["lr"] = l["lr"]
                y = torch.tensor([x["y"] for x in b]).float()
                with torch.autocast("cpu", torch.bfloat16):
                    q = sorted(range(len(b)), key=lambda i: len(b[i]["f"]))
                    T = [q[i : i + 16] for i in range(0, len(q), 16)]
                    s = torch.cat([M(lote([b[i] for i in t], r)) for t in T])[
                        torch.tensor(sum(T, [])).argsort()
                    ]
                s = s.float()
                l = ((s - y) ** 2).mean()
                ga = torch.tensor([x["a"] if x["t"] == "red" else -1 - i for i, x in enumerate(b)])
                w = ((ga[:, None] == ga[None]) & (y[:, None] > y[None] + 0.4)).float()
                if a.par and w.sum() > 0:
                    l = (
                        l
                        + a.par
                        * 0.5
                        * (F.softplus(-(s[:, None] - s[None]) * 2) * w).sum()
                        / w.sum()
                    )
                l.backward()
                nn.utils.clip_grad_norm_(M.parameters(), 1.0)
                O.step()
                O.zero_grad()
                k += 1
                ac = ac * 0.98 + float(l) * 0.02 if k > 1 else float(l)
                if k % 200 == 0:
                    print(k, n, "%.3f" % ac, end=" ", flush=True)
                    mide("")
                if k >= n:
                    break
    mide("FIN")
    torch.save(dict(m=M.state_dict(), capas=a.capas, d=M.R.d), a.sal + ".pt")
