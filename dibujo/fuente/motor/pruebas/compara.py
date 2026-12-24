# Compara los logits del motor con PyTorch float32 en 20 dibujos de examen, con relevo de clase a mitad
import sys, os, json, tempfile, subprocess, torch, numpy as np

sys.path[:0] = ["trabajo/", "trabajo/motor2"]
from exporta import *
from red2 import *

torch.set_num_threads(2)
A = os.path.dirname(os.path.abspath(__file__))
T = tempfile.mkdtemp()
ruta = sys.argv[1]
pj = sys.argv[2]
E = carga(ruta)
Q = con_cuantizado(E, 6, entradas(E))
V = torch.load(A + "/val.pt", weights_only=False)["ex"]
J = dict(
    tensores=[[k, int(v.numel()), int(v.shape[0]) if v.ndim else 1] for k, v in E.items()],
    dibujos=[],
)
dib = []
for b in V:
    L = int(b["L"][0])
    c = int(b["c"][0]) % (128 if "t0" in ruta else 256)
    h = L // 2
    g = lambda k: b[k][0, : L + 1]
    J["dibujos"].append(
        dict(
            c=c,
            h=h,
            t=[
                dict(
                    x=float(x[0]),
                    y=float(x[1]),
                    ix=float(i[0]),
                    iy=float(i[1]),
                    p=int(p),
                    op=int(o),
                    ox=int(q[0]),
                )
                for x, i, p, o, q in zip(g("xy"), g("ini"), g("pen"), g("obp"), g("obxy"))
            ],
        )
    )
    dib.append((b, L, c, h))
json.dump(J, open(T + "/entrada.json", "w"))


def torchlog(e):
    R = Red(e["nf.g"].shape[0], sum(k.endswith("qkv.weight") for k in e))
    R.load_state_dict(e, strict=False)
    out = []
    with torch.no_grad():
        for b, L, c, h in dib:

            def corre(sabe):
                x = dict(b)
                x["c"] = torch.tensor([c])
                x["sabe"] = sabe
                x = {
                    k: (v[:, : L + 1] if torch.is_tensor(v) and v.ndim > 1 else v)
                    for k, v in x.items()
                }
                H = R.tronco(x)[0]
                op = x["obp"][0]
                t = x["obxy"][0].clamp_min(0)
                cur = x["xy"][0].long().clamp(0, 255)
                q = H + R.ep(torch.where(op > 1, 0, op))
                lx = R.junta(R.ax(q), R.rx(q), cur[:, 0])
                q = q + R.mx(F.relu(q + R.ex(R.fo(t[:, 0].float() + 0.5))))
                ly = R.junta(R.ay(q), R.ry(q), cur[:, 1])
                return torch.cat([R.hp(H), torch.zeros(L + 1, 1), lx, ly, R.hc(H)], -1)

            n = torch.arange(L + 1)[None]
            ci = corre(n >= 999)
            di = corre(n >= h)
            out += [ci[: h + 1], di[h:], ci]
    return torch.cat(out).numpy()


rF, rQ = torchlog(E), torchlog(Q)
for e, f in ((E, "densoF"), (Q, "densoQ")):
    np.concatenate([v.numpy().astype("<f4").reshape(-1) for v in e.values()]).tofile(f"{T}/{f}.bin")


def motor(ver, pes):
    subprocess.run(["node", A + "/compara.cjs", T, ver, pes], check=True)
    return np.fromfile(T + "/salida.bin", "<f4").reshape(-1, 772)


def lp(z):
    z = z - z.max(-1, keepdims=True)
    return z - np.log(np.exp(z).sum(-1, keepdims=True))


cor = [("pluma", 0, 3), ("x", 4, 260), ("y", 260, 516), ("clase", 516, 772)]


def di(n, a, b):
    a = a.copy()
    b = b.copy()
    a[:, 3] = b[:, 3] = 0
    s = []
    for k, i, j in cor:
        p, q = lp(a[:, i:j].astype("f8")), lp(b[:, i:j].astype("f8"))
        kl = (np.exp(q) * (q - p)).sum(-1)
        s.append(
            "%s máx %.5f med %.5f KL %.1e"
            % (
                k,
                np.abs(a[:, i:j] - b[:, i:j]).max(),
                np.abs(a[:, i:j] - b[:, i:j]).mean(),
                kl.mean(),
            )
        )
        m = np.exp(q) > 0.01
        s[-1] += " (con p>1%%: %.3f)" % np.abs(p - q)[m].max()
    print("%-46s" % n, " | ".join(s), flush=True)


print(
    "fichas comparadas",
    len(rF),
    "dibujos",
    len(dib),
    "| logits: desviación típica de x %.2f, clase %.2f" % (rF[:, 4:260].std(), rF[:, 516:].std()),
)
di("PyTorch 6 bits  vs PyTorch float32", rQ, rF)
di("motor float32, pesos originales vs PyTorch f32", motor("float", T + "/densoF.bin"), rF)
di("motor float32, pesos 6 bits vs PyTorch 6 bits", motor("float", T + "/densoQ.bin"), rQ)
s = {}
for v in ("relajado", "madd", "dot16", "mul16"):
    s[v] = motor(v, pj)
di("motor entero, pesos.js vs PyTorch 6 bits", s["relajado"], rQ)
di("motor entero, pesos.js vs PyTorch float32", s["relajado"], rF)
print("versiones enteras idénticas bit a bit:", all(np.array_equal(s["relajado"], s[v]) for v in s))
