# Banco de variantes de PyTorch: paso completo de entrenamiento (adelante, atrás, recorte, optimizadores y media móvil) con lotes ya hechos, los mismos para todas
import sys, os, time, argparse, numpy as np, torch

sys.path.insert(0, "trabajo/")
os.chdir("trabajo/")
from datos import *
import red
from red import *

A = argparse.ArgumentParser()
A.add_argument("--at", default="mano")
A.add_argument("--comp", default="no")
A.add_argument("--hilos", type=int, default=4)
A.add_argument("--opt", default="base")
A.add_argument("--n", type=int, default=60)
A.add_argument("--cal", type=int, default=20)
A.add_argument("--tok", type=int, default=11000)
A.add_argument("--perfil", action="store_true")
a = A.parse_args()
torch.set_num_threads(a.hilos)
torch.manual_seed(0)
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
f = "trabajo/ritmo2/lotes%d.pt" % a.tok
if os.path.exists(f):
    bs = torch.load(f, weights_only=False)
else:
    D = Datos(ks=list(range(0, 256, 8)))
    r = np.random.default_rng(0)
    g = D.grupos(r, a.tok)
    bs = [D.lote(next(g), r) for _ in range(80)]
    torch.save(bs, f)
R = Red()
mu = [p for n, p in R.named_parameters() if n.startswith("bl.") and p.ndim == 2]
ids = {id(p) for p in mu}
re = [p for p in R.parameters() if id(p) not in ids]
o1 = torch.optim.Muon(mu, lr=0.02, momentum=0.95, weight_decay=0.01, nesterov=True)
o2 = torch.optim.AdamW(
    re, lr=0.003, betas=(0.9, 0.98), weight_decay=0, **(dict(fused=True) if a.opt == "fus" else {})
)
ema = {k: v.clone() for k, v in R.state_dict().items()}
FP = R.perdida
if a.comp == "din":
    FP = torch.compile(R.perdida, dynamic=True)
if a.comp == "bloques":
    for b in R.bl:
        b.compile(dynamic=True)
T = dict(red=0.0, opt=0.0)


def paso(b):
    t = time.perf_counter()
    with torch.autocast("cpu", torch.bfloat16):
        l, lc, ex = FP(b)
        L = l + 0.25 * lc
    L.backward()
    u = time.perf_counter()
    T["red"] += u - t
    torch.nn.utils.clip_grad_norm_(R.parameters(), 2.0)
    o1.step()
    o2.step()
    o1.zero_grad()
    o2.zero_grad()
    with torch.no_grad():
        if a.opt == "base":
            for k, v in R.state_dict().items():
                ema[k].lerp_(v, 0.01)
        else:
            s = R.state_dict()
            torch._foreach_lerp_([ema[k] for k in s], list(s.values()), 0.01)
    T["opt"] += time.perf_counter() - u
    return float(l.detach())


t0 = time.time()
for i in range(a.cal):
    paso(bs[i % 80])
cal = time.time() - t0
T.update(red=0.0, opt=0.0)
t0 = time.time()
nd = nt = 0
l = 0
for i in range(a.cal, a.cal + a.n):
    b = bs[i % 80]
    l = paso(b)
    nd += len(b["c"])
    nt += int(b["val"].sum())
dt = time.time() - t0
print(
    vars(a),
    "| %.0f dib/s  %.0f fichas/s  red %.0f ms  opt %.0f ms  calentar %.0f s  pérdida %.4f"
    % (nd / dt, nt / dt, 1000 * T["red"] / a.n, 1000 * T["opt"] / a.n, cal, l),
    flush=True,
)
if a.perfil:
    from torch.profiler import profile, ProfilerActivity

    with profile(activities=[ProfilerActivity.CPU]) as p:
        paso(bs[3])
    print(
        p.key_averages().table(
            sort_by="self_cpu_time_total", row_limit=30, max_name_column_width=50
        )
    )
