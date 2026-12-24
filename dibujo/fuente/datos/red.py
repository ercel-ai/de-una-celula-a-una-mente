"""La primera red: un transformer pequeño que dibuja punto a punto en un lienzo de 256x256.

    from red import Red

Por cada ficha (el inicio y cada punto) dice qué hace la pluma, dónde va el punto siguiente y qué
cosa cree que se está dibujando. Los nombres cortos (ent, ec, bl, hp...) son los de los pesos en los
ficheros guardados: los usan también el entrenador en C++ y el motor de la página. La red de ahora,
que añade las notas, está en red2.py.
"""

import math

import torch
import torch.nn as nn
import torch.nn.functional as F

from clases import EN

NC = len(EN)  # clases
MAX_FICHAS = 160


class RMS(nn.Module):
    """Deja cada ficha con media cuadrática 1 y la multiplica por g, que se aprende."""

    def __init__(self, d):
        super().__init__()
        self.g = nn.Parameter(torch.ones(d))

    def forward(self, x):
        tamano = (x.float().pow(2).mean(-1, keepdim=True) + 1e-6).sqrt()
        return x * (self.g / tamano).to(x.dtype)


def giro(T, dh):
    """Cosenos y senos con los que se dice el sitio de T fichas, en cabezas de dh números."""
    ritmos = 1 / (1000 ** (torch.arange(0, dh // 2) / (dh // 2)))
    angulos = torch.arange(T)[:, None] * ritmos
    return angulos.cos(), angulos.sin()


def gira(x, c, s):
    """Gira cada pareja de números de x con esos cosenos y senos (posiciones rotatorias)."""
    a, b = x.chunk(2, -1)
    return torch.cat([a * c - b * s, a * s + b * c], -1)


def normaliza(x):
    """Deja cada fila con media cuadrática 1."""
    return x / (x.float().pow(2).mean(-1, keepdim=True) + 1e-6).sqrt().to(x.dtype)


class Bloque(nn.Module):
    """Una capa: atención hacia atrás y dos matrices con un ReLU al cuadrado en medio.

    d: ancho. nh: cabezas. mlp: números intermedios. qkv, o: las matrices de la atención. t:
    multiplica los parecidos; cuanto mayor, menos reparte la atención. a, b: las otras dos matrices.
    """

    def __init__(self, d, nh, mlp):
        super().__init__()
        self.nh = nh
        self.n1 = RMS(d)
        self.n2 = RMS(d)
        self.qkv = nn.Linear(d, 3 * d, bias=False)
        self.o = nn.Linear(d, d, bias=False)
        self.a = nn.Linear(d, mlp, bias=False)
        self.b = nn.Linear(mlp, d, bias=False)
        self.t = nn.Parameter(torch.tensor(1.0))
        nn.init.zeros_(self.o.weight)
        nn.init.zeros_(self.b.weight)

    def forward(self, x, c, sn):
        """x: dibujos x fichas x d. c, sn: los cosenos y senos de giro()."""
        dibujos, fichas, d = x.shape
        por_cabeza = d // self.nh
        juntas = self.qkv(self.n1(x)).view(dibujos, fichas, 3, self.nh, por_cabeza)
        q, k, v = juntas.permute(2, 0, 3, 1, 4)  # consulta, clave y valor
        q = gira(normaliza(q), c, sn) * self.t.to(q.dtype)
        k = gira(normaliza(k), c, sn)
        atiende = (q @ k.transpose(-1, -2)).float() * (por_cabeza**-0.5)
        lo_que_viene = torch.ones(fichas, fichas, dtype=torch.bool).triu(1)
        atiende = atiende.masked_fill(lo_que_viene, -1e9).softmax(-1).to(v.dtype)
        lee = (atiende @ v).transpose(1, 2).reshape(dibujos, fichas, d)
        x = x + self.o(lee)
        return x + self.b(F.relu(self.a(self.n2(x))).square())


class Red(nn.Module):
    CON_NOTAS = False  # red2.py la pone a True

    def __init__(self, d=192, nl=6, nh=6, mlp=576):
        """d: ancho. nl: capas. nh: cabezas. mlp: números intermedios de cada capa."""
        super().__init__()
        self.cfg = dict(d=d, nl=nl, nh=nh, mlp=mlp)
        self.d = d
        ritmos = math.pi / 256 * 2.0 ** torch.arange(0, 8) * 0.5
        self.register_buffer("fr", ritmos, persistent=False)
        # lo que entra: rasgos() y la clase que se le pide
        self.ent = nn.Linear(6 * 16 + 3, d, bias=False)
        self.ec = nn.Embedding(NC, d)
        if self.CON_NOTAS:
            self.eq = nn.Embedding(4, d)
            self.hq = nn.Linear(d, 1)
        self.bl = nn.ModuleList([Bloque(d, nh, mlp) for _ in range(nl)])
        self.nf = RMS(d)
        # lo que sale: qué hace la pluma y qué clase ve
        self.hp = nn.Linear(d, 3)
        self.hc = nn.Linear(d, NC)
        # y el punto, sabiendo ya la pluma (ep). x e y por su sitio (ax, ay) y por lo que se mueve
        # desde el punto de antes (rx, ry); ex y mx le dicen a la y qué x ha salido
        self.ep = nn.Embedding(2, d)
        self.ax = nn.Linear(d, 256)
        self.ay = nn.Linear(d, 256)
        self.rx = nn.Linear(d, 257)
        self.ry = nn.Linear(d, 257)
        self.ex = nn.Linear(16, d, bias=False)
        self.mx = nn.Linear(d, d, bias=False)
        nn.init.normal_(self.ec.weight, 0, 0.02)
        nn.init.normal_(self.ep.weight, 0, 0.02)
        for salida in (self.hp, self.hc, self.ax, self.ay, self.rx, self.ry):
            nn.init.zeros_(salida.weight)
            nn.init.zeros_(salida.bias)
        if self.CON_NOTAS:
            for pesos in (self.eq.weight, self.hq.weight, self.hq.bias):
                nn.init.zeros_(pesos)
        cosenos, senos = giro(MAX_FICHAS, d // nh)
        self.register_buffer("co", cosenos, persistent=False)
        self.register_buffer("si", senos, persistent=False)

    def fo(self, v):
        """Cada número, en ocho ondas cada vez más cortas: 16 rasgos."""
        a = v[..., None] * self.fr
        return torch.cat([a.sin(), a.cos()], -1)

    def rasgos(self, xy, ini, pen):
        """Lo que se le cuenta de cada ficha: dónde está el punto, cuánto se ha movido desde el de
        antes y desde el primero de su trazo, y la pluma."""
        anterior = torch.cat([xy[:, :1], xy[:, :-1]], 1)
        se_mueve = xy - anterior
        en_el_trazo = xy - ini
        ondas = [self.fo(xy), self.fo(se_mueve * 4), self.fo(en_el_trazo)]
        f = torch.cat([onda.flatten(2) for onda in ondas], -1)
        f = f * (pen != 2)[..., None]  # la ficha de inicio no tiene punto
        return torch.cat([f, F.one_hot(pen, 3).float()], -1)

    def pedido(self, b):
        """Lo que se le pide dibujar a cada uno. Lo ve desde la ficha en que `sabe`."""
        return self.ec(b["c"])

    def tronco(self, b):
        """El estado de cada ficha de un lote (Datos.lote dice qué lleva), tras todas las capas."""
        x = self.ent(self.rasgos(b["xy"], b["ini"], b["pen"]) * 0.35)
        x = x + self.pedido(b)[:, None] * b["sabe"][..., None]
        fichas = x.shape[1]
        cosenos, senos = self.co[:fichas].to(x.dtype), self.si[:fichas].to(x.dtype)
        for bloque in self.bl:
            x = bloque(x, cosenos, senos)
        return self.nf(x)

    def junta(self, a, r, cur):
        """Los 256 sitios posibles de una coordenada: los de a, por el sitio, más los de r, por lo
        que se mueve desde cur."""
        i = torch.arange(256)[None] - cur[:, None] + 128
        return a.float() + r.float().gather(1, i.clamp(0, 256))

    def perdida(self, b):
        """Lo que hay que bajar: (dibujar, por ficha; adivinar la clase; y, para verlo, pluma, x, y
        por ficha y qué parte de las veces acierta la clase)."""
        estados = self.tronco(b)
        cuenta = b["obp"] >= 0
        suma = lambda dice, era: F.cross_entropy(dice, era, reduction="sum")
        de_pluma = suma(self.hp(estados[cuenta]).float(), b["obp"][cuenta])

        hay_punto = cuenta & (b["obp"] < 2)
        era = b["obxy"][hay_punto]
        actual = b["xy"][hay_punto].long().clamp(0, 255)
        h = estados[hay_punto] + self.ep(b["obp"][hay_punto])
        de_x = suma(self.junta(self.ax(h), self.rx(h), actual[:, 0]), era[:, 0])
        h = h + self.mx(F.relu(h + self.ex(self.fo(era[:, 0].float() + 0.5))))
        de_y = suma(self.junta(self.ay(h), self.ry(h), actual[:, 1]), era[:, 1])

        # la clase solo se adivina mientras no se sabe
        a_ciegas = (~b["sabe"]) & b["val"]
        clase = b["c"][:, None].expand_as(a_ciegas)[a_ciegas]
        dice = self.hc(estados[a_ciegas]).float()
        de_clase = F.cross_entropy(dice, clase)
        acierta = (dice.argmax(-1) == clase).float().mean()

        n = cuenta.sum()
        partes = (de_pluma / n, de_x / n, de_y / n, acierta)
        return (de_pluma + de_x + de_y) / n, de_clase, partes
