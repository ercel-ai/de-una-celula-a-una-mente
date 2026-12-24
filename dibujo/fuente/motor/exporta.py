#!/usr/bin/env python3
# Pasa un punto de control (.pt con "ema") a pesos.js: cada peso de matriz es UN carácter base64.
# Uso: python3 exporta.py [punto.pt|punto.bin] [pesos.js]
import sys, os, json, base64

AQ = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(AQ), "datos"))
import numpy as np, torch
from clases import EN, ES, ART

ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
CTX = 160


def es_matriz(n, v):
    return (
        v.ndim == 2 and v.shape[0] > 4 and n != "ex.weight"
    )  # hp, ep y ex son diminutas y sensibles: van en float32


def cuantiza(W, bits=6, pasos=36):
    """Enteros simétricos ±(2^(bits-1)-1) y una escala por fila, la que minimiza el error cuadrático."""
    torch.set_num_threads(2)
    W = torch.as_tensor(W).float()
    M = 2 ** (bits - 1) - 1
    mx = W.abs().amax(1).clamp_min(1e-12)
    mejor = torch.full_like(mx, float("inf"))
    esc = mx / M
    for f in torch.linspace(0.25, 1.0, pasos):
        s = mx * f / M
        q = (W / s[:, None]).round().clamp(-M, M)
        for _ in range(1):  # escala óptima para esos enteros y vuelta a redondear
            s = ((q * W).sum(1) / (q * q).sum(1).clamp_min(1e-12)).clamp_min(1e-12)
            q = (W / s[:, None]).round().clamp(-M, M)
        e = ((q * s[:, None] - W) ** 2).sum(1)
        m = e < mejor
        mejor = torch.where(m, e, mejor)
        esc = torch.where(m, s, esc)
    q = (W / esc[:, None]).round().clamp(-M, M)
    return q.to(torch.int8).numpy(), esc.float().numpy()


def entradas(e, ruta=os.path.join(AQ, "calib.pt")):
    """Matriz de covarianza de lo que entra en cada capa, medida con unos lotes de calibración (pruebas/calib.py)."""
    from red2 import Red

    if not os.path.exists(ruta):
        print("sin", ruta, "-> redondeo simple")
        return {}
    R = Red(e["nf.g"].shape[0], sum(k.endswith("qkv.weight") for k in e))
    R.load_state_dict(e, strict=False)
    H = {}

    def gancho(n):
        def f(m, x):
            x = x[0].reshape(-1, x[0].shape[-1]).float()
            H[n] = H.get(n, 0) + (x.T @ x).double()

        return f

    for n, m in R.named_modules():
        if isinstance(m, torch.nn.Linear) and es_matriz(n + ".weight", m.weight):
            m.register_forward_pre_hook(gancho(n + ".weight"))
    with torch.no_grad():
        for b in torch.load(ruta, weights_only=False):
            R.perdida(b)
    return H


def afina(W, s, H, bits=6, amort=0.01):
    """Redondeo columna a columna que reparte el error de cada una entre las que faltan según H (así lo que cambia es lo que menos se nota)."""
    M = 2 ** (bits - 1) - 1
    W = torch.as_tensor(W).double().clone()
    s = torch.as_tensor(s).double()
    d = H.diagonal()
    H = H + torch.eye(len(H), dtype=torch.double) * (amort * d.mean())
    o = d.argsort(descending=True)
    W = W[:, o]
    H = H[o][:, o]
    U = torch.linalg.cholesky(torch.cholesky_inverse(torch.linalg.cholesky(H)), upper=True)
    Q = torch.zeros_like(W)
    for i in range(W.shape[1]):
        q = (W[:, i] / s).round().clamp(-M, M)
        Q[:, i] = q
        W[:, i:] -= ((W[:, i] - q * s) / U[i, i])[:, None] * U[i, i:][None]
    return Q[:, o.argsort()].to(torch.int8).numpy()


def lee(ruta):
    """Punto de control: .pt de entrena.py o .bin (DIBP) del entrenador en C++."""
    b = open(ruta, "rb").read(4)
    if b != b"DIBP":
        return torch.load(ruta, map_location="cpu", weights_only=False)
    import struct
    from red2 import Red

    b = open(ruta, "rb").read()
    *c, n = struct.unpack_from("<4di", b, 4)
    o = 40
    r = {}
    for _ in range(n):
        l, f, k = struct.unpack_from("<3i", b, o)
        o += 12
        s = b[o : o + l].decode()
        o += l
        r[s] = torch.from_numpy(np.frombuffer(b, np.float32, f * k, o).copy()).reshape(f, k)
        o += 4 * f * k
    F = Red(r["nf.g"].shape[1], sum(x.endswith("qkv.weight") for x in r)).state_dict()
    F = {k: v for k, v in F.items() if k in r or k[:3] not in ("eq.", "hq.")}
    assert set(r) == set(F)
    r = {k: r[k].reshape(F[k].shape) for k in r}
    return dict(ema={k: r[k] for k in F}, vistos=int(c[0]), fichas=int(c[1]))


def carga(ruta):
    d = lee(ruta)["ema"]
    r = {k: v.float() for k, v in d.items()}
    if "eq.weight" in r:
        r["ec.weight"] = (
            r["ec.weight"] + r.pop("eq.weight")[1:2]
        )  # en la página siempre se pide un dibujo bueno
    for k in ("ec.weight", "hc.weight", "hc.bias"):  # puntos de control de prueba con menos clases
        if r[k].shape[0] < len(EN):
            z = torch.zeros(len(EN), *r[k].shape[1:])
            z[: len(r[k])] = r[k]
            r[k] = z
    return r


def enteros(k, v, bits, H):
    q, s = cuantiza(v, bits)
    return (afina(v, s, H[k], bits) if k in H else q), s


def con_cuantizado(e, bits, H={}):
    r = {}
    for k, v in e.items():
        if es_matriz(k, v):
            q, s = enteros(k, v, bits, H)
            r[k] = torch.from_numpy(q).float() * torch.from_numpy(s)[:, None]
        else:
            r[k] = v
    return r


JS = (
    """RED_DIBUJO.pesos=function(){ // todos los tensores por su nombre, como Float32Array (formas en RED_DIBUJO.formas)
const D=RED_DIBUJO.datos,r={},b=atob(D.f),u=new Uint8Array(b.length);for(let i=0;i<u.length;i++)u[i]=b.charCodeAt(i);
const F=new Float32Array(u.buffer),T=new Int8Array(128),v={};let o=0,p=0;for(let i=0;i<64;i++)T["%s".charCodeAt(i)]=i-31;
for(const[n,...s]of D.fm){const k=s.reduce((a,b)=>a*b,1);v[n]=F.slice(o,o+=k);if(!n.endsWith(".esc")){r[n]=v[n];RED_DIBUJO.formas[n]=s}}
for(const[n,f,c]of D.qm){const w=r[n]=new Float32Array(f*c),e=v[n+".esc"];RED_DIBUJO.formas[n]=[f,c];for(let i=0;i<f;i++)for(let j=0;j<c;j++)w[i*c+j]=T[D.q.charCodeAt(p++)]*e[i]}
return r};
"""
    % ABC
)


def escribe(ruta, e, info=None):
    H = entradas(e)
    Q = []
    qm = []
    F = []
    fm = []
    for k, v in e.items():
        if es_matriz(k, v):
            q, s = enteros(k, v, 6, H)
            Q.append(q.reshape(-1))
            qm.append([k, *q.shape])
            F.append(s)
            fm.append([k + ".esc", len(s)])
        else:
            a = v.numpy().astype("<f4").reshape(-1)
            F.append(a)
            fm.append([k, *(v.shape or (1,))])
    t = np.frombuffer(ABC.encode(), np.uint8)
    q = "".join(t[(x.astype(int) + 31)].tobytes().decode() for x in Q)
    d = e["nf.g"].shape[0]
    cfg = dict(
        d=d,
        nl=sum(k.endswith("qkv.weight") for k in e),
        nh=d // 32,
        mlp=e["bl.0.a.weight"].shape[0],
        nc=len(EN),
        ctx=CTX,
    )
    D = dict(
        cfg=cfg,
        qm=qm,
        fm=fm,
        f=base64.b64encode(np.concatenate(F).astype("<f4").tobytes()).decode(),
        q=q,
    )
    j = lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":"))
    with open(ruta, "w", encoding="utf-8") as h:
        h.write(
            "// Pesos de la red de garabatos: un carácter por peso (carácter-31, por la escala de su fila)\n"
        )
        h.write(
            "const RED_DIBUJO={v:1,info:%s,ES:%s,ART:%s,formas:{},\ndatos:%s};\n%s"
            % (j(info or {}), j(ES), j(ART), j(D), JS)
        )
    return os.path.getsize(ruta), sum(len(x) for x in Q), sum(len(x) for x in F)


if __name__ == "__main__":
    ent = sys.argv[1] if len(sys.argv) > 1 else os.path.join(AQ, "..", "v1.pt")
    sal = sys.argv[2] if len(sys.argv) > 2 else os.path.join(AQ, "pesos.js")
    d = lee(ent)
    n = escribe(sal, carga(ent), {k: d[k] for k in ("vistos", "fichas") if k in d})
    print(sal, "%.3f MB, %d pesos de 6 bits, %d float32" % (n[0] / 1e6, n[1], n[2]))
