# Lotes al vuelo: junta dibujos de longitud parecida, los deforma, los coloca en un lienzo de 256
import numpy as np, torch
from clases import EN

NC = len(EN)
LAD = 256.0


class Datos:
    def __init__(s, test=False, ntest=1000, raiz="npz", buenos=None, ks=None):
        X = []
        P = []
        L = []
        C = []
        for k in (ks if ks is not None else range(NC)):
            z = np.load(f"{raiz}/{k}.npz")
            l = z["L"]
            o = np.concatenate([[0], np.cumsum(l)])
            c = len(l) - ntest
            a, b = (c, len(l)) if test else (0, c)
            X.append(z["X"][o[a] : o[b]])
            P.append(z["P"][o[a] : o[b]])
            L.append(l[a:b])
            C.append(np.full(b - a, k, np.int16))
        s.X = np.concatenate(X)
        s.P = np.concatenate(P)
        s.L = np.concatenate(L).astype(np.int64)
        s.C = np.concatenate(C)
        s.O = np.concatenate([[0], np.cumsum(s.L)])[:-1]
        s.n = len(s.L)
        s.ok = np.arange(s.n) if buenos is None else np.nonzero(buenos)[0]

    def grupos(s, rng, tok=11000, chunk=60000):
        """Genera listas de índices con unas `tok` fichas por lote."""
        while True:
            ids = s.ok[rng.integers(0, len(s.ok), chunk)]
            ids = ids[np.argsort(s.L[ids] + rng.random(chunk) * 3)]
            lim = []
            i = 0
            l = s.L[ids]
            while i < chunk:
                j = i
                m = 0
                n = int(tok // (l[min(i + 100, chunk - 1)] + 3))
                j = min(chunk, i + n)
                lim.append((i, j))
                i = j
            rng.shuffle(lim)
            for i, j in lim:
                if j - i > 30:
                    yield ids[i:j]

    def lote(s, ids, rng, aug=True, modo="mezcla"):
        B = len(ids)
        L = s.L[ids]
        T = int(L.max())
        idx = s.O[ids][:, None] + np.arange(T)[None]
        m = np.arange(T)[None] < L[:, None]
        idx = np.where(m, idx, s.O[ids][:, None])
        xy = s.X[idx].astype(np.float32)
        pen = s.P[idx].astype(np.int64)
        if aug:
            a = rng.normal(0, 0.07, B)
            f = np.where(rng.random(B) < 0.5, -1.0, 1.0)
            ex = np.exp(rng.normal(0, 0.07, B))
            sh = rng.normal(0, 0.05, B)
            c, sn = np.cos(a), np.sin(a)
            x = (xy[..., 0] - 128) * (f * ex)[:, None]
            y = xy[..., 1] - 128
            x = x + sh[:, None] * y
            xy = np.stack(
                [x * c[:, None] - y * sn[:, None], x * sn[:, None] + y * c[:, None]], -1
            ).astype(np.float32)
        lo = np.where(m[..., None], xy, 1e9).min(1)
        hi = np.where(m[..., None], xy, -1e9).max(1)
        w = hi - lo
        S = rng.uniform(85, 238, B) if aug else np.full(B, 170.0)
        esc = S / np.maximum(w.max(1), 1)
        w = w * esc[:, None]
        u = rng.random((B, 2)) if aug else np.full((B, 2), 0.5)
        u = np.where(rng.random((B, 1)) < 0.5, 0.5 + (u - 0.5) * 0.35, u)
        off = 6 + u * (LAD - 12 - w)
        xy = ((xy - lo[:, None]) * esc[:, None, None] + off[:, None]).astype(np.float32)
        # punto de más a mitad de un segmento: así ve trazos a medio hacer
        h = np.full(B, -1)
        if aug:
            q = rng.random(B) < 0.35
            i = (1 + rng.random(B) * (L - 1)).astype(int)
            q &= np.take_along_axis(pen, np.minimum(i, T - 1)[:, None], 1)[:, 0] == 0
            q &= i < L
            T2 = T + 1
            XY = np.zeros((B, T2, 2), np.float32)
            PE = np.zeros((B, T2), np.int64)
            t = np.arange(T2)[None]
            src = np.where(q[:, None] & (t >= i[:, None]), t - 1, t)
            src = np.minimum(np.maximum(src, 0), T - 1)
            XY[:] = np.take_along_axis(xy, src[..., None], 1)
            PE[:] = np.take_along_axis(pen, src, 1)
            r = np.nonzero(q)[0]
            fr = rng.uniform(0.15, 0.9, len(r))[:, None]
            XY[r, i[r]] = xy[r, i[r] - 1] * (1 - fr) + xy[r, i[r]] * fr
            PE[r, i[r]] = 0
            xy, pen, L, T = XY, PE, L + q, T2
            m = np.arange(T)[None] < L[:, None]
            h = np.where(q & (rng.random(B) < 0.5), i + 1, -1)
        # entrada: inicio + puntos. Pluma: 0 línea, 1 salto, 2 inicio/fin
        ent = np.zeros((B, T + 1, 2), np.float32)
        ent[:, 1:] = xy
        pe = np.full((B, T + 1), 2)
        pe[:, 1:] = np.where(m, pen, 0)
        ini = np.zeros_like(ent)
        ii = np.maximum.accumulate(np.where(pen == 1, np.arange(T)[None], 0), 1)
        ini[:, 1:] = np.take_along_axis(xy, ii[..., None], 1)
        obp = np.full((B, T + 1), -1)
        obp[:, :T] = np.where(m, pen, -1)
        obp[np.arange(B), L] = 2
        obxy = np.full((B, T + 1, 2), -1)
        obxy[:, :T] = np.where(m[..., None], np.clip(xy, 0, 255).astype(np.int64), -1)
        # relevo: a partir de la ficha h la red sabe qué se le pide dibujar
        fin = np.concatenate([pen[:, 1:] == 1, np.ones((B, 1), bool)], 1) & m
        fin[np.arange(B), L - 1] = True
        z = rng.random(B)
        hu = 1 + (rng.random(B) * L).astype(int)
        pr = fin * rng.random((B, T))
        hs = pr.argmax(1) + 1
        hh = np.where(
            h > 0, h, np.where(z < 0.17, 0, np.where(z < 0.37, 999, np.where(z < 0.75, hs, hu)))
        )
        if modo == "ciego":
            hh = np.full(B, 999)
        if modo == "dicho":
            hh = np.zeros(B, int)
        sabe = np.arange(T + 1)[None] >= hh[:, None]
        val = np.arange(T + 1)[None] <= L[:, None]
        tt = torch.from_numpy
        return dict(
            xy=tt(ent),
            ini=tt(ini),
            pen=tt(pe),
            sabe=tt(sabe),
            c=tt(s.C[ids].astype(np.int64)),
            obp=tt(obp),
            obxy=tt(obxy),
            val=tt(val),
            L=L,
        )


if __name__ == "__main__":
    import time

    d = Datos(ks=[0, 1, 2, 20])
    r = np.random.default_rng(0)
    g = d.grupos(r)
    t = time.time()
    for i in range(50):
        b = d.lote(next(g), r)
    print((time.time() - t) / 50, b["xy"].shape, b["obxy"].max(), b["obxy"][b["obxy"] >= 0].min())
