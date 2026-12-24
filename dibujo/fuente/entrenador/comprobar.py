# Compara el entrenador con PyTorch: pérdida y gradientes en float32, y pasos de optimizador con los mismos gradientes
#   python3 comprobar.py ../v1.pt     (usa pruebas/p.lotes, creado por vuelca.py)
import sys, os, subprocess, torch, math

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQUI, os.path.join(AQUI, "..", "datos")]
from red import Red
from de_pt import escribe
from a_pt import lee

torch.set_num_threads(2)
PR = f"{AQUI}/pruebas"
LR = 0.02
H = sys.argv[2] if len(sys.argv) > 2 else "2"
e = torch.load(sys.argv[1], map_location="cpu", weights_only=True)["ema"]
escribe(f"{PR}/ini.bin", e)
bs = torch.load(f"{PR}/p.lotes.pt", weights_only=False)
s = subprocess.run(
    [
        f"{AQUI}/entrenador",
        "--prueba",
        f"{PR}/p.lotes",
        "--de",
        f"{PR}/ini.bin",
        "--vuelca",
        f"{PR}/s",
        "--lr",
        str(LR),
        "--hilos",
        H,
    ],
    capture_output=True,
    text=True,
)
print(s.stdout, s.stderr)
s.check_returncode()
lin = [l.split() for l in s.stdout.splitlines() if l.startswith("prueba")]


def cos(a, b):
    a, b = a.double().flatten(), b.double().flatten()
    return float(a @ b / (a.norm() * b.norm() + 1e-300))


def forma(d, R):
    return {k: d[k].reshape(v.shape) for k, v in R.named_parameters()}


R = Red()
R.load_state_dict(e)
mal = 0
for k, b in enumerate(bs):
    if k:
        R.load_state_dict(forma(lee(f"{PR}/s{k-1}.pesos")[0], R))
    R.zero_grad()
    with torch.autocast("cpu", torch.bfloat16):
        l, lc, _ = R.perdida(b)
    (l + 0.25 * lc).backward()
    g16 = {
        n: p.grad.clone() for n, p in R.named_parameters()
    }  # lo que da PyTorch en bf16, para situar el ruido
    R.zero_grad()
    l, lc, ex = R.perdida(b)
    (l + 0.25 * lc).backward()
    g = forma(lee(f"{PR}/s{k}.grad")[0], R)
    ref = (
        [float((l + 0.25 * lc).detach())]
        + [float(z.detach()) for z in ex[:3]]
        + [float(lc.detach()), float(ex[3])]
    )
    mio = [float(lin[k][i]) for i in (3, 5, 7, 9, 11, 13)]
    dif = [abs(a - b) / max(abs(b), 1e-9) for a, b in zip(mio, ref)]
    mal += max(dif[:5]) > 1e-3
    print(
        f"lote {k}: pérdida torch {ref[0]:.6f} propia {mio[0]:.6f} | dif. relativa total/pluma/x/y/clase/acierto",
        *["%.1e" % x for x in dif],
    )
    c = []
    for n, p in R.named_parameters():
        r = lambda a: float((a - p.grad).norm() / p.grad.norm())
        c.append((cos(g[n], p.grad), r(g[n]), r(g16[n]), n, p.numel()))
    c.sort()
    mal += c[0][0] <= 0.999
    print(
        "   gradientes, peores cosenos:",
        *["%s %.6f" % (x[3], x[0]) for x in c[:4]],
        "| mediana %.7f" % c[len(c) // 2][0],
        "| error relativo mediano: propio %.1e, torch bf16 %.1e"
        % tuple(sorted(x[i] for x in c)[len(c) // 2] for i in (1, 2)),
    )
    print(
        "   escalares t (error relativo propio / torch bf16):",
        *["%.1e/%.1e" % x[1:3] for x in sorted(c, key=lambda x: x[3]) if x[4] == 1],
    )
# optimizador: mismos gradientes, tres pasos seguidos
R.load_state_dict(e)
mu = [p for n, p in R.named_parameters() if n.startswith("bl.") and p.ndim == 2]
ids = {id(p) for p in mu}
re = [p for p in R.parameters() if id(p) not in ids]
o1 = torch.optim.Muon(mu, lr=LR, momentum=0.95, weight_decay=0.01, nesterov=True)
o2 = torch.optim.AdamW(re, lr=LR * 0.15, betas=(0.9, 0.98), weight_decay=0)
ema = {k: v.clone() for k, v in R.state_dict().items()}
bufs = {}


def ns64(G):
    X = G.double()
    t = X.shape[0] > X.shape[1]
    X = X.T if t else X
    X = X / X.norm()
    for _ in range(5):
        A = X @ X.T
        X = 3.4445 * X + (-4.7750 * A + 2.0315 * A @ A) @ X
    return X.T if t else X


for k in range(len(bs)):
    g = forma(lee(f"{PR}/s{k}.grad")[0], R)
    ant = {n: p.detach().clone() for n, p in R.named_parameters()}
    for n, p in R.named_parameters():
        p.grad = g[n].clone()
    torch.nn.utils.clip_grad_norm_(R.parameters(), 2.0)
    ex = {}
    for n, p in R.named_parameters():
        if id(p) in ids:
            b = bufs.setdefault(n, torch.zeros_like(p))
            b.lerp_(p.grad, 1 - 0.95)
            ex[n] = (
                ant[n] * (1 - LR * 0.01)
                - LR
                * math.sqrt(max(1, p.shape[0] / p.shape[1]))
                * ns64(p.grad.lerp(b, 0.95)).float()
            )
    o1.step()
    o2.step()
    q = min(0.999, (k + 1) / (k + 20))
    m = forma(lee(f"{PR}/s{k}.pesos")[0], R)
    for n in m:
        ema[n].lerp_(m[n], 1 - q)
    me = forma(lee(f"{PR}/s{k}.ema")[0], R)
    antm = ant if k == 0 else forma(lee(f"{PR}/s{k-1}.pesos")[0], R)
    er = lambda a, b, c: float((a - b).detach().norm() / ((b - c).detach().norm() + 1e-30))
    A = [
        (er(m[n] - antm[n], p - ant[n], torch.zeros(1)), n)
        for n, p in R.named_parameters()
        if id(p) not in ids
    ]
    M = [
        (er(m[n] - antm[n], p - ant[n], torch.zeros(1)), n)
        for n, p in R.named_parameters()
        if id(p) in ids
    ]
    X = [er(m[n], ex[n], ant[n]) for n in ex] if k == 0 else [0]
    Y = [er(dict(R.named_parameters())[n], ex[n], ant[n]) for n in ex] if k == 0 else [0]
    E = [(float((me[n] - ema[n]).norm() / (ema[n].norm() + 1e-30))) for n in me]
    mal += max(A)[0] > 1e-3 or max(E) > 1e-5 or max(M)[0] > 0.05
    print(
        f"paso {k}: error relativo del incremento, AdamW máx {max(A)[0]:.1e} ({max(A)[1]}) | Muon máx {max(M)[0]:.1e} ({max(M)[1]}) coseno mín {min(cos(m[n]-antm[n],p-ant[n]) for n,p in R.named_parameters() if id(p) in ids):.6f} | EMA máx {max(E):.1e}"
        + (
            f" | frente a Newton-Schulz en float64: propio {max(X):.1e}, torch {max(Y):.1e}"
            if k == 0
            else ""
        )
    )
print("TODO CUADRA" if not mal else f"FALLOS: {mal}")
