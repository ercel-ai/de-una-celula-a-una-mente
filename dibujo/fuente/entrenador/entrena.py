import torch, time, numpy as np, sys, math, json, threading, queue, argparse
from datos import *
from red import *

A = argparse.ArgumentParser()
A.add_argument("--min", type=float, default=5)
A.add_argument("--sal", default="v0")
A.add_argument("--lr", type=float, default=0.02)
A.add_argument("--tok", type=int, default=11000)
A.add_argument("--d", type=int, default=192)
A.add_argument("--nl", type=int, default=6)
A.add_argument("--mlp", type=int, default=576)
A.add_argument("--de", default="")
A.add_argument("--buenos", default="")
A.add_argument("--hilos", type=int, default=4)
A.add_argument("--prueba", action="store_true")
A.add_argument("--sem", type=int, default=0)
a = A.parse_args()
torch.set_num_threads(a.hilos)
torch.manual_seed(a.sem)
ks = list(range(0, 128, 8)) if a.prueba else None
D = Datos(ks=ks, buenos=np.load(a.buenos) if a.buenos else None)
V = Datos(test=True, ks=ks)
print("dibujos", D.n, len(D.ok), flush=True)
R = Red(a.d, a.nl, a.d // 32, a.mlp)
print("números", sum(p.numel() for p in R.parameters()))
if a.de:
    R.load_state_dict(torch.load(a.de)["ema"])
mu = [p for n, p in R.named_parameters() if n.startswith("bl.") and p.ndim == 2]
ids = {id(p) for p in mu}
re = [p for p in R.parameters() if id(p) not in ids]
o1 = torch.optim.Muon(mu, lr=a.lr, momentum=0.95, weight_decay=0.01, nesterov=True)
o2 = torch.optim.AdamW(re, lr=a.lr * 0.15, betas=(0.9, 0.98), weight_decay=0)
ema = {k: v.clone() for k, v in R.state_dict().items()}
Q = queue.Queue(6)


def prod():
    r = np.random.default_rng(a.sem + int(time.time()) % 100000)
    g = D.grupos(r, a.tok)
    while True:
        Q.put(D.lote(next(g), r))


threading.Thread(target=prod, daemon=True).start()
rv = np.random.default_rng(7)
gv = V.grupos(rv, 6000, 6000)
val = [(V.lote(next(gv), rv, modo="ciego"),) for _ in range(12)]
rv = np.random.default_rng(8)
val2 = [(V.lote(next(gv), rv, modo="dicho"),) for _ in range(12)]


def evalua():
    s = R.state_dict()
    g = {k: v.clone() for k, v in s.items()}
    R.load_state_dict(ema)
    r = []
    with torch.no_grad(), torch.autocast("cpu", torch.bfloat16):
        for vv in (val, val2):
            z = [R.perdida(b) for b, in vv]
            r += [
                float(sum(x[0] for x in z) / len(z)),
                float(sum(x[1] for x in z if x[1] == x[1]) / len(z)),
                float(sum(x[2][3] for x in z if x[2][3] == x[2][3]) / len(z)),
            ]
    R.load_state_dict(g)
    return "ciego %.4f clase %.3f acierta %.3f | dicho %.4f" % tuple(r[:4])


def guarda():
    torch.save(dict(ema=ema, cfg=R.cfg, vistos=nd, fichas=nt, seg=time.time() - t0), f"{a.sal}.pt")


FP = torch.compile(R.perdida, dynamic=True) if a.min > 9 else R.perdida
t0 = time.time()
fin = a.min * 60
i = nd = nt = 0
ac = None
tl = 0
while True:
    f = (time.time() - t0) / fin
    if f >= 1:
        break
    k = min(1, (i + 1) / 150) * (1 - f if a.de else min(1, (1 - f) / 0.7))
    k = max(k, 0.01)
    o1.param_groups[0]["lr"] = a.lr * k
    o2.param_groups[0]["lr"] = a.lr * 0.15 * k
    b = Q.get()
    with torch.autocast("cpu", torch.bfloat16):
        l, lc, ex = FP(b)
        L = l + 0.25 * lc
    L.backward()
    torch.nn.utils.clip_grad_norm_(R.parameters(), 2.0)
    o1.step()
    o2.step()
    o1.zero_grad()
    o2.zero_grad()
    e = min(0.999, (i + 1) / (i + 20))
    with torch.no_grad():
        for kk, v in R.state_dict().items():
            ema[kk].lerp_(v, 1 - e)
    i += 1
    nd += len(b["c"])
    nt += int(b["val"].sum())
    x = np.array([float(l.detach()), float(lc.detach())] + [float(z.detach()) for z in ex])
    ac = x if ac is None else ac * 0.98 + x * 0.02
    if time.time() - tl > (20 if a.min < 10 else 60):
        tl = time.time()
        print(
            f"{(tl-t0)/60:.1f}m paso {i} dib {nd/1e3:.0f}k {nd/(tl-t0):.0f}/s fich/s {nt/(tl-t0):.0f} lr {k:.2f} |",
            *["%.3f" % z for z in ac],
            flush=True,
        )
    if i % (500 if a.min < 10 else 2500) == 0:
        print("   VAL", evalua(), flush=True)
        guarda()
print("FIN VAL", evalua(), i, nd)
guarda()
