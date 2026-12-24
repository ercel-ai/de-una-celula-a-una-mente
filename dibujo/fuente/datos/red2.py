# La red: un transformer pequeño que dibuja punto a punto en un lienzo de 256x256
import torch, torch.nn as nn, torch.nn.functional as F, math
from clases import EN

NC = len(EN)


class RMS(nn.Module):
    def __init__(s, d):
        super().__init__()
        s.g = nn.Parameter(torch.ones(d))

    def forward(s, x):
        return x * (s.g / (x.float().pow(2).mean(-1, keepdim=True) + 1e-6).sqrt()).to(x.dtype)


def giro(T, dh):
    f = 1 / (1000 ** (torch.arange(0, dh // 2) / (dh // 2)))
    a = torch.arange(T)[:, None] * f
    return a.cos(), a.sin()


def gira(x, c, s):
    a, b = x.chunk(2, -1)
    return torch.cat([a * c - b * s, a * s + b * c], -1)


class Bloque(nn.Module):
    def __init__(s, d, nh, mlp):
        super().__init__()
        s.nh = nh
        s.n1 = RMS(d)
        s.n2 = RMS(d)
        s.qkv = nn.Linear(d, 3 * d, bias=False)
        s.o = nn.Linear(d, d, bias=False)
        s.a = nn.Linear(d, mlp, bias=False)
        s.b = nn.Linear(mlp, d, bias=False)
        s.t = nn.Parameter(torch.tensor(1.0))
        nn.init.zeros_(s.o.weight)
        nn.init.zeros_(s.b.weight)

    def forward(s, x, c, sn):
        B, T, d = x.shape
        q, k, v = s.qkv(s.n1(x)).view(B, T, 3, s.nh, d // s.nh).permute(2, 0, 3, 1, 4)
        q = q / (q.float().pow(2).mean(-1, keepdim=True) + 1e-6).sqrt().to(q.dtype)
        k = k / (k.float().pow(2).mean(-1, keepdim=True) + 1e-6).sqrt().to(k.dtype)
        q = gira(q, c, sn) * s.t.to(q.dtype)
        k = gira(k, c, sn)
        w = (q @ k.transpose(-1, -2)).float() * ((d // s.nh) ** -0.5)
        w = w.masked_fill(torch.ones(T, T, dtype=torch.bool).triu(1), -1e9).softmax(-1).to(v.dtype)
        y = w @ v
        x = x + s.o(y.transpose(1, 2).reshape(B, T, d))
        return x + s.b(F.relu(s.a(s.n2(x))).square())


class Red(nn.Module):
    def __init__(s, d=192, nl=6, nh=None, mlp=None):
        super().__init__()
        nh = nh or d // 32
        mlp = mlp or 3 * d
        s.cfg = dict(d=d, nl=nl, nh=nh, mlp=mlp)
        s.d = d
        s.register_buffer("fr", math.pi / 256 * 2.0 ** torch.arange(0, 8) * 0.5, persistent=False)
        s.ent = nn.Linear(6 * 16 + 3, d, bias=False)
        s.ec = nn.Embedding(NC, d)
        s.eq = nn.Embedding(4, d)
        s.hq = nn.Linear(d, 1)
        # eq: qué nota se le pide (0 sin decir, 1 bueno, 2 regular, 3 flojo); hq: la nota que se pone
        s.bl = nn.ModuleList([Bloque(d, nh, mlp) for _ in range(nl)])
        s.nf = RMS(d)
        s.hp = nn.Linear(d, 3)
        s.hc = nn.Linear(d, NC)
        s.ep = nn.Embedding(2, d)
        s.ax = nn.Linear(d, 256)
        s.ay = nn.Linear(d, 256)
        s.rx = nn.Linear(d, 257)
        s.ry = nn.Linear(d, 257)
        s.ex = nn.Linear(16, d, bias=False)
        s.mx = nn.Linear(d, d, bias=False)
        nn.init.normal_(s.ec.weight, 0, 0.02)
        nn.init.normal_(s.ep.weight, 0, 0.02)
        for l in (s.hp, s.hc, s.ax, s.ay, s.rx, s.ry):
            nn.init.zeros_(l.weight)
            nn.init.zeros_(l.bias)
        for l in (s.eq.weight, s.hq.weight, s.hq.bias):
            nn.init.zeros_(l)
        c, sn = giro(160, d // nh)
        s.register_buffer("co", c, persistent=False)
        s.register_buffer("si", sn, persistent=False)

    def fo(s, v):
        a = v[..., None] * s.fr
        return torch.cat([a.sin(), a.cos()], -1)

    def rasgos(s, xy, ini, pen):
        ant = torch.cat([xy[:, :1], xy[:, :-1]], 1)
        d = xy - ant
        e = xy - ini
        f = torch.cat([s.fo(xy).flatten(2), s.fo(d * 4).flatten(2), s.fo(e).flatten(2)], -1)
        f = f * (pen != 2)[..., None] if pen is not None else f
        return torch.cat([f, F.one_hot(pen, 3).float()], -1)

    def tronco(s, b):
        x = (
            s.ent(s.rasgos(b["xy"], b["ini"], b["pen"]) * 0.35)
            + (s.ec(b["c"]) + (s.eq(b["q"]) * (b["q"] > 0)[:, None] if "q" in b else 0))[:, None]
            * b["sabe"][..., None]
        )
        T = x.shape[1]
        for l in s.bl:
            x = l(x, s.co[:T].to(x.dtype), s.si[:T].to(x.dtype))
        return s.nf(x)

    def junta(s, a, r, cur):
        i = torch.arange(256)[None] - cur[:, None] + 128
        return a.float() + r.float().gather(1, i.clamp(0, 256))

    def perdida(s, b):
        h = s.tronco(b)
        m = b["obp"] >= 0
        H = h[m]
        p = b["obp"][m]
        lp = F.cross_entropy(s.hp(H).float(), p, reduction="sum")
        mm = m & (b["obp"] < 2)
        H = h[mm]
        p = b["obp"][mm]
        t = b["obxy"][mm]
        cur = b["xy"][mm].long().clamp(0, 255)
        q = H + s.ep(p)
        lx = F.cross_entropy(s.junta(s.ax(q), s.rx(q), cur[:, 0]), t[:, 0], reduction="sum")
        dx = (t[:, 0] - cur[:, 0]).float() + 0.5
        q = q + s.mx(F.relu(q + s.ex(torch.cat([s.fo(t[:, 0].float() + 0.5)], -1))))
        ly = F.cross_entropy(s.junta(s.ay(q), s.ry(q), cur[:, 1]), t[:, 1], reduction="sum")
        n = m.sum()
        mc = (~b["sabe"]) & b["val"]
        C = b["c"][:, None].expand_as(mc)[mc]
        lg = s.hc(h[mc]).float()
        lc = F.cross_entropy(lg, C)
        return (lp + lx + ly) / n, lc, (lp / n, lx / n, ly / n, (lg.argmax(-1) == C).float().mean())
