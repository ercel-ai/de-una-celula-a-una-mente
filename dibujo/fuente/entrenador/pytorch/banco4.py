# PyTorch con el mismo reparto que el programa en C++: 4 procesos de un hilo, cada uno con su cuarto del lote, y los gradientes sumados en memoria compartida
import os, sys

os.environ["OMP_NUM_THREADS"] = "1"
os.environ["MKL_NUM_THREADS"] = "1"  # antes de importar numpy y torch
import time, argparse, numpy as np, torch, multiprocessing as mp

sys.path.insert(0, "trabajo/")
os.chdir("trabajo/")
import red
from red import *

A = argparse.ArgumentParser()
A.add_argument("--procs", type=int, default=4)
A.add_argument("--micro", type=int, default=1)
A.add_argument("--comp", type=int, default=0)
A.add_argument("--fija", type=int, default=0)
A.add_argument("--n", type=int, default=60)
A.add_argument("--cal", type=int, default=25)
A.add_argument("--at", default="mano")
A.add_argument("--ff", type=int, default=0)
A.add_argument("--f32", type=int, default=0)
a = A.parse_args()
H = a.procs
torch.set_num_threads(1)
torch.set_flush_denormal(True)
torch.manual_seed(0)  # el padre no debe abrir el equipo de OpenMP antes del fork
bs = torch.load("ritmo2/lotes11000.pt", weights_only=False)


# Igual que Red.perdida, en red.py, pero dividiendo por los totales del lote ENTERO
def perdida_n(s, b, n, nc):
    h = s.tronco(b)
    m = b["obp"] >= 0
    H_ = h[m]
    p = b["obp"][m]
    lp = F.cross_entropy(s.hp(H_).float(), p, reduction="sum")
    mm = m & (b["obp"] < 2)
    H_ = h[mm]
    p = b["obp"][mm]
    t = b["obxy"][mm]
    cur = b["xy"][mm].long().clamp(0, 255)
    q = H_ + s.ep(p)
    lx = F.cross_entropy(s.junta(s.ax(q), s.rx(q), cur[:, 0]), t[:, 0], reduction="sum")
    q = q + s.mx(F.relu(q + s.ex(s.fo(t[:, 0].float() + 0.5))))
    ly = F.cross_entropy(s.junta(s.ay(q), s.ry(q), cur[:, 1]), t[:, 1], reduction="sum")
    mc = (~b["sabe"]) & b["val"]
    C = b["c"][:, None].expand_as(mc)[mc]
    lg = s.hc(h[mc]).float()
    lc = F.cross_entropy(lg, C, reduction="sum") / nc
    return (lp + lx + ly) / n, lc, (lp / n, lx / n, ly / n, (lg.argmax(-1) == C).float().sum() / nc)


def perdida_fija(
    s, b, n, nc
):  # lo mismo sin índices de tamaño variable, para que torch.compile vea un solo grafo
    h = s.tronco(b).flatten(0, 1)
    p = b["obp"].flatten()
    t = b["obxy"].flatten(0, 1)
    cur = b["xy"].flatten(0, 1).long().clamp(0, 255)
    lp = F.cross_entropy(s.hp(h).float(), p, reduction="sum", ignore_index=-1)
    mm = (p == 0) | (p == 1)
    tx = torch.where(mm, t[:, 0], -1)
    ty = torch.where(mm, t[:, 1], -1)
    q = h + s.ep(p.clamp(0, 1))
    lx = F.cross_entropy(s.junta(s.ax(q), s.rx(q), cur[:, 0]), tx, reduction="sum", ignore_index=-1)
    q = q + s.mx(F.relu(q + F.embedding(tx.clamp(min=0), s.ex(s.tab))))
    ly = F.cross_entropy(s.junta(s.ay(q), s.ry(q), cur[:, 1]), ty, reduction="sum", ignore_index=-1)
    mc = (~b["sabe"]) & b["val"]
    C = torch.where(mc, b["c"][:, None].expand_as(mc), -1).flatten()
    lg = s.hc(h).float()
    lc = F.cross_entropy(lg, C, reduction="sum", ignore_index=-1) / nc
    return (
        (lp + lx + ly) / n,
        lc,
        (lp / n, lx / n, ly / n, ((lg.argmax(-1) == C) & (C >= 0)).float().sum() / nc),
    )


if a.f32:
    torch.backends.mkldnn.matmul.fp32_precision = "bf16"  # sin autocast: float32 y productos en AMX
if a.at == "sdpa":

    def forward(s, x, c, sn):
        B, T, d = x.shape
        q, k, v = s.qkv(s.n1(x)).view(B, T, 3, s.nh, d // s.nh).permute(2, 0, 3, 1, 4)
        q = q / (q.float().pow(2).mean(-1, keepdim=True) + 1e-6).sqrt().to(q.dtype)
        k = k / (k.float().pow(2).mean(-1, keepdim=True) + 1e-6).sqrt().to(k.dtype)
        y = F.scaled_dot_product_attention(
            gira(q, c, sn) * s.t.to(q.dtype), gira(k, c, sn), v, is_causal=True
        )
        x = x + s.o(y.transpose(1, 2).reshape(B, T, d))
        return x + s.b(F.relu(s.a(s.n2(x))).square())

    red.Bloque.forward = forward
if a.ff:  # las mismas licencias de coma flotante que -ffast-math
    import torch._inductor.config as ic

    ic.cpp.enable_unsafe_math_opt_flag = True
    ic.cpp.enable_floating_point_contract_flag = "fast"
    ic.cpp.sqrt_without_errno = True
    ic.cpp.vec_exp_u20 = True
Red.perdida_n = perdida_fija if a.fija else perdida_n
R = Red()
R.register_buffer("tab", R.fo(torch.arange(256).float() + 0.5), persistent=False)
ps = list(R.named_parameters())
off = []
tot = 0
for n, p in ps:
    off.append(tot)
    tot += (p.numel() + 15) & ~15
comp = lambda *f, **k: torch.zeros(*f, **k).share_memory_()
P, S, E, G = comp(tot), comp(tot), comp(tot), comp(H, tot)
N = comp(H, 8, dtype=torch.float64)
K = comp(H, 8, dtype=torch.int64)
ver = lambda t, i: t[off[i] : off[i] + ps[i][1].numel()].view_as(ps[i][1])
with torch.no_grad():
    for i, (n, p) in enumerate(ps):
        v = ver(P, i)
        v.copy_(p)
        p.data = v
    E.copy_(P)


def trozos(
    b, id
):  # 1/H del lote, partido en --micro puñados de longitud parecida y recortado a su propio T
    r = []
    for idx in torch.arange(id, len(b["L"]), H).tensor_split(a.micro):
        T = int(b["L"][idx.numpy()].max()) + 1
        r.append({k: (v[idx] if k == "c" else v[idx, :T]) for k, v in b.items() if k != "L"})
    return r


def obrero(id):
    os.sched_setaffinity(0, {id})
    torch.set_num_threads(1)
    for i in range(len(ps)):
        ps[i][1].grad = ver(G[id], i)  # backward acumula aquí in situ
    gr = [i for i, (n, p) in enumerate(ps) if n.startswith("bl.") and p.ndim == 2]
    s_ = set(gr)
    ot = [i for i in range(len(ps)) if i not in s_]
    gr.sort(key=lambda i: -ps[i][1].numel())
    ot.sort(key=lambda i: -ps[i][1].numel())
    gr = gr[id::H]
    ot = ot[id::H]

    def mio(i):
        q = torch.nn.Parameter(ver(P, i))
        q.grad = ver(S, i)
        return q

    mu = [mio(i) for i in gr]
    re = [mio(i) for i in ot]
    o1 = torch.optim.Muon(mu, lr=0.02, momentum=0.95, weight_decay=0.01, nesterov=True)
    o2 = torch.optim.AdamW(re, lr=0.003, betas=(0.9, 0.98), weight_decay=0, fused=True)
    pes = [q.detach() for q in mu + re]
    gra = [q.grad for q in mu + re]
    ema = [ver(E, i) for i in gr + ot]
    t = ((tot // H) + 15) & ~15
    x0 = min(tot, t * id)
    x1 = tot if id == H - 1 else min(tot, x0 + t)
    kn = K.numpy()
    k = 0

    def espera():
        nonlocal k
        k += 1
        kn[id, 0] = k
        while kn[:, 0].min() < k:
            pass

    FP = torch.compile(R.perdida_n) if a.comp else R.perdida_n

    def paso(b):
        xs = trozos(b, id)
        N[id, 0] = sum(int((x["obp"] >= 0).sum()) for x in xs)
        N[id, 1] = sum(int((~x["sabe"] & x["val"]).sum()) for x in xs)
        espera()
        n = N[:, 0].sum().float()
        nc = N[:, 1].sum().float().clamp(min=1)
        l = 0.0
        for x in xs:
            with torch.autocast("cpu", torch.bfloat16, enabled=not a.f32):
                lo, lc, ex = FP(x, n, nc)
                L = lo + 0.25 * lc
            L.backward()
            l += float(lo.detach())
        N[id, 2] = l
        espera()
        z = S[x0:x1]
        torch.sum(G[:, x0:x1], 0, out=z)
        G[:, x0:x1].zero_()
        N[id, 3] = float(torch.dot(z, z))
        espera()  # SUMA de gradientes, cada uno su tramo
        rec = min(1.0, 2.0 / (float(N[:, 3].sum()) ** 0.5 + 1e-6))  # = clip_grad_norm_(...,2.0)
        if rec < 1:
            torch._foreach_mul_(gra, rec)
        o1.step()
        o2.step()
        torch._foreach_lerp_(ema, pes, 0.01)
        espera()
        return float(N[:, 2].sum())

    for i in range(a.cal):
        l0 = paso(bs[i % 80])
        (print("primera pérdida %.6f" % l0) if i == 0 and id == 0 else None)
    espera()
    t0 = time.time()
    nd = nt = 0
    for i in range(a.cal, a.cal + a.n):
        b = bs[i % 80]
        l = paso(b)
        nd += len(b["L"])
        nt += int(b["val"].sum())
    dt = time.time() - t0
    if id == 0:
        print(
            vars(a), "| %.0f dib/s %.0f fichas/s pérdida %.4f" % (nd / dt, nt / dt, l), flush=True
        )


if __name__ == "__main__":
    cx = mp.get_context("fork")
    hj = [cx.Process(target=obrero, args=(i,), daemon=True) for i in range(1, H)]
    for h in hj:
        h.start()
    obrero(0)
    for h in hj:
        h.join()
