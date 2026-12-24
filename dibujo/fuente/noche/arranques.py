# Arranques para enseñar a distinguir un buen final: trazos de personas cortados (de los dibujos de entrenar) y figuras sencillas hechas a regla con pulso
import sys, json, numpy as np

sys.path.insert(0, "trabajo/")
from clases import EN

TIP = "house;barn;face;cat;dog;bicycle;motorbike;car;fish;tree;palm tree;flower;sun;star;person;heart;sailboat;airplane;bus;truck;train;rabbit;bird;duck;elephant;pig;cup;clock;umbrella;ice cream;snowman;skull;wheel;apple;pizza;castle;church;eye;hand;butterfly;whale;giraffe;horse;penguin;owl;spider;robot;table;chair;guitar;rocket;moon;mountain;cloud;boat;ladder;key".split(
    ";"
)
TIP = [EN.index(x) for x in TIP if x in EN]


def pone(xy, r, lado=None):  # coloca y escala como un visitante
    lo, hi = xy.min(0), xy.max(0)
    w = (hi - lo).astype(float)
    e = (lado or r.uniform(110, 215)) / max(w.max(), 1)
    w = w * e
    u = 0.5 + (r.random(2) - 0.5) * 0.5
    return (xy - lo) * e + 6 + u * (244 - w)


def humano(r, k, hasta=None):
    z = Z(k)
    n = len(z[2]) - 1 - 1000
    i = r.integers(n)
    a, b = z[2][i], z[2][i + 1]
    xy = z[0][a:b].astype(float)
    p = (z[1][a:b] == 1).astype(int)
    p[0] = 1
    return pone(xy, r), p, int(i)


_c = {}


def Z(k):
    if k not in _c:
        z = np.load(f"trabajo/npz/{k}.npz")
        _c[k] = (z["X"], z["P"], np.concatenate([[0], np.cumsum(z["L"].astype(np.int64))]))
    return _c[k]


def corta(
    xy, p, r
):  # deja lo que habría hecho el visitante: uno o dos trazos, o una parte del dibujo
    n = len(p)
    ini = np.nonzero(p)[0].tolist() + [n]
    q = r.random()
    if q < 0.4 or len(ini) < 3:
        k = ini[1]
    elif q < 0.7:
        k = ini[2]
    else:
        s = np.r_[0, np.cumsum(np.hypot(*(xy[1:] - xy[:-1]).T) * (p[1:] == 0))]
        k = int((s <= r.uniform(0.2, 0.55) * s[-1]).sum())
    if k >= n:
        k = max(2, int(n * r.uniform(0.4, 0.75)))
    return max(2, min(k, n - 1))


def liso(
    pts, r, cierra=False, t=2.0
):  # polilínea con algo de temblor, simplificada como hace la página
    pts = np.array(pts, float)
    return pts + r.normal(0, t, pts.shape)


def circ(cx, cy, a, b, r, n=None, ini=None, arco=2 * np.pi):
    n = n or int(r.integers(11, 18))
    g = (ini if ini is not None else r.uniform(0, 6.28)) + np.linspace(0, arco, n) * r.choice(
        [-1, 1]
    )
    return np.c_[cx + a * np.cos(g), cy + b * np.sin(g)]


VIEJAS = False


def figura(r):
    t = r.choice([0, 1.2, 2.5])
    k = int(r.integers(18 if VIEJAS else 42))
    T = []
    R = r.uniform(40, 85)
    if k == 0:
        T = [circ(128, 128, R, R * r.uniform(0.9, 1.1), r)]
    elif k == 1:
        a = R * 0.5
        d = a * r.uniform(2.6, 3.6)
        T = [circ(128 - d / 2, 150, a, a, r), circ(128 + d / 2, 150, a * r.uniform(0.9, 1.1), a, r)]
    elif k == 2:
        w, h = R * r.uniform(0.8, 1.2), R * r.uniform(0.6, 1)
        c = [
            [128 - w, 210],
            [128 - w, 210 - h],
            [128, 210 - h - R * r.uniform(0.6, 1)],
            [128 + w, 210 - h],
            [128 + w, 210],
            [128 - w, 210],
        ]
        T = [c]
    elif k == 3:
        w, h = R, R * r.uniform(0.7, 1)
        T = [
            [
                [128 - w, 210 - h],
                [128 - w, 210],
                [128 + w, 210],
                [128 + w, 210 - h],
                [128 - w, 210 - h],
            ],
            [[128 - w * 1.1, 210 - h], [128, 210 - h - R * 0.8], [128 + w * 1.1, 210 - h]],
        ]
    elif k == 4:
        T = [circ(128, 145, R, R * 0.95, r)] + [
            [
                [128 + s * R * 0.8, 145 - R * 0.6],
                [128 + s * R * 0.75, 145 - R * 1.45],
                [128 + s * R * 0.25, 145 - R * 0.97],
            ]
            for s in (-1, 1)
        ]
    elif k == 5:
        T = [circ(128, 128, R * 1.2, R * 0.65, r)]
    elif k == 6:
        n = int(r.integers(5, 9))
        T = [[[40 + i * 170 / (n - 1), 128 + (R * 0.6) * (1 if i % 2 else -1)] for i in range(n)]]
    elif k == 7:
        T = [[[128, 60], [128 + R, 60 + R * 1.6], [128 - R, 60 + R * 1.6], [128, 60]]]
    elif k == 8:
        w, h = R, R * r.uniform(0.6, 1)
        T = [
            [
                [128 - w, 128 - h],
                [128 + w, 128 - h],
                [128 + w, 128 + h],
                [128 - w, 128 + h],
                [128 - w, 128 - h],
            ]
        ]
    elif k == 9:
        T = [[[118, 120], [118, 230]], [[140, 120], [140, 230]]]
    elif k == 10:
        T = [circ(128, 190, R * 1.2, R * 1.1, r, ini=np.pi, arco=np.pi)]
    elif k == 11:
        T = [circ(128, 128, R, R, r)] + [
            circ(128 + s * R * 0.38, 128 - R * 0.25, R * 0.1, R * 0.1, r, n=7) for s in (-1, 1)
        ]
    elif k == 12:
        T = [
            [
                [40, 170],
                [70, 120],
                [95, 115],
                [115, 80],
                [165, 80],
                [185, 118],
                [220, 125],
                [222, 168],
                [40, 170],
            ]
        ]
    elif k == 13:
        T = [circ(128, 80, R * 0.42, R * 0.42, r), [[128, 80 + R * 0.42], [128, 180]]]
    elif k == 14:
        T = [
            [
                [
                    128 + s * R * np.sin(a) ** 3,
                    120
                    - R
                    * 0.06
                    * (13 * np.cos(a) - 5 * np.cos(2 * a) - 2 * np.cos(3 * a) - np.cos(4 * a)),
                ]
                for a in np.linspace(0, 2 * np.pi, 22)
            ]
            for s in (1,)
        ]
    elif k == 15:
        x = np.linspace(30, 226, 14)
        T = [np.c_[x, 128 + R * 0.3 * np.sin(x / R * 1.6)]]
    elif k == 16:
        T = [[[128, 30], [128, 226]]]
    elif k == 17:
        T = [
            circ(128, 150, R * 0.8, R * 0.7, r),
            circ(128 + R * 0.85, 150 - R * 0.75, R * 0.42, R * 0.4, r),
        ]
    elif k == 18:
        g = np.linspace(0, r.uniform(3, 6) * np.pi, 26)
        T = [np.c_[128 + R * g / g[-1] * np.cos(g), 128 + R * g / g[-1] * np.sin(g)]]
    elif k == 19:
        g = np.linspace(-2.2, 2.2, 12)
        a = np.c_[128 + R * np.cos(g), 128 + R * np.sin(g)]
        b = np.c_[128 - R * 0.25 + R * 0.75 * np.cos(g[::-1]), 128 + R * 0.82 * np.sin(g[::-1])]
        T = [np.r_[a, b, a[:1]][: int(r.integers(12, 26))]]
    elif k == 20:
        g = -np.pi / 2 + np.arange(6) * 4 * np.pi / 5
        T = [np.c_[128 + R * np.cos(g), 128 + R * np.sin(g)]]
    elif k == 21:
        n = int(r.integers(4, 8))
        T = [
            np.concatenate(
                [
                    np.c_[
                        128 + R * 1.2 * np.cos(c) + R * 0.45 * np.cos(c + h),
                        128 + R * 0.6 * np.sin(c) + R * 0.4 * np.sin(c + h),
                    ]
                    for c, h in (
                        (c, np.linspace(-1.3, 1.3, 5))
                        for c in np.linspace(0, 2 * np.pi, n, endpoint=False)
                    )
                ]
            )
        ]
    elif k == 22:
        w = R * 1.2
        T = [
            [
                [128 - w, 150],
                [128 - w * 0.9, 125],
                [128 - w * 0.45, 120],
                [128 - w * 0.25, 92],
                [128 + w * 0.4, 92],
                [128 + w * 0.6, 120],
                [128 + w, 126],
                [128 + w, 152],
                [128 - w, 150],
            ]
        ] + [circ(128 + s * w * 0.55, 155, R * 0.22, R * 0.22, r, n=9) for s in (-1, 1)][
            : int(r.integers(0, 3))
        ]
    elif k == 23:
        w = R * 1.1
        T = [
            [
                [128 - w, 140],
                [128 - w * 0.65, 185],
                [128 + w * 0.65, 185],
                [128 + w, 140],
                [128 - w, 140],
            ]
        ] + ([[[128, 140], [128, 60]]] if r.random() < 0.5 else [])
    elif k == 24:
        T = [[[128 - R * 0.5, 120], [128, 215], [128 + R * 0.5, 120], [128 - R * 0.5, 120]]]
    elif k == 25:
        a = R * 0.5
        T = [
            circ(128 - a * 1.25, 128, a, a * 0.9, r),
            circ(128 + a * 1.25, 128, a, a * 0.9, r),
            [[128 - a * 0.25, 124], [128 + a * 0.25, 124]],
        ]
    elif k == 26:
        a = R * 0.7
        T = [circ(128, 175, a, a, r), circ(128, 175 - a * 1.65, a * 0.68, a * 0.66, r)] + (
            [circ(128, 175 - a * 2.7, a * 0.45, a * 0.45, r)] if r.random() < 0.5 else []
        )
    elif k == 27:
        a = R * 0.3
        g = np.arange(int(r.integers(1, 4))) * 1.1 + r.uniform(0, 6)
        T = [circ(128, 110, a, a, r, n=10)] + [
            circ(128 + a * 2 * np.cos(q), 110 + a * 2 * np.sin(q), a, a, r, n=9) for q in g
        ]
    elif k == 28:
        T = [circ(128, 70, R * 0.35, R * 0.35, r), [[128, 70 + R * 0.35], [128, 165]]] + [
            [[128 - R * 0.6, 115], [128, 105], [128 + R * 0.6, 115]]
        ][: int(r.integers(0, 2))]
    elif k == 29:
        n = int(r.integers(2, 4))
        x = np.linspace(30, 226, 2 * n + 1)
        T = [[[a, 200 if i % 2 == 0 else r.uniform(70, 130)] for i, a in enumerate(x)]]
    elif k == 30:
        w = R * 0.6
        T = [
            [
                [128 - w, 90],
                [128 - w * 0.9, 90 + R * 1.1],
                [128 + w * 0.9, 90 + R * 1.1],
                [128 + w, 90],
            ]
        ] + ([circ(128, 90, w, w * 0.25, r)] if r.random() < 0.5 else [])
    elif k == 31:
        T = [circ(128, 140, R * 1.2, R, r, ini=np.pi, arco=np.pi), [[128, 140], [128, 215]]]
    elif k == 32:
        w, h = R * 1.1, R * 0.8
        f = r.uniform(0.4, 0.75)
        T = [
            [
                [128 - a, 128 - b],
                [128 + a, 128 - b],
                [128 + a, 128 + b],
                [128 - a, 128 + b],
                [128 - a, 128 - b],
            ]
            for a, b in ((w, h), (w * f, h * f))
        ]
    elif k == 33:
        n = int(r.integers(1, 5))
        T = [circ(128, 120, R * 1.1, R * 0.6, r)] + [
            [
                [128 - R * 0.7 + i * R * 0.46, 120 + R * 0.52],
                [128 - R * 0.7 + i * R * 0.46, 120 + R * 1.2],
            ]
            for i in range(n)
        ]
    elif k == 34:
        x = np.linspace(0, 1, 12)
        T = [
            np.c_[
                128 - R * 1.2 + x * R * 2.2, 150 - R * 0.8 * np.sin(np.pi * np.minimum(1, x * 1.15))
            ]
        ]
    elif k == 35:
        T = [[[128, 60], [128, 200]], [[128 - R * 0.8, 110], [128 + R * 0.8, 110]]]
    elif k == 36:
        n = int(r.integers(8, 20))
        a = np.cumsum(r.normal(0, 0.5, n)) + r.uniform(0, 6.3)
        T = [np.cumsum(np.c_[np.cos(a), np.sin(a)] * r.uniform(8, 18), 0)]
    elif k == 37:
        T = [
            [
                [[80, 70], [128, 190], [176, 70]],
                [[90, 60], [90, 190], [170, 190]],
                [[170, 70], [110, 75], [100, 115], [150, 135], [160, 175], [95, 190]],
                [[80, 190], [80, 70], [128, 130], [176, 70], [176, 190]],
            ][int(r.integers(4))]
        ]
    elif k == 38:
        n = int(r.integers(5, 8))
        g = np.linspace(0, 2 * np.pi, n, endpoint=False)
        q = R * r.uniform(0.7, 1.2, n)
        a = np.c_[128 + q * np.cos(g), 128 + q * np.sin(g)]
        T = [np.r_[a, a[:1]]]
    elif k == 39:
        T = [[[50, 100], [206, 100]], [[50, 100 + R * 0.6], [206, 100 + R * 0.6]]]
    elif k == 40:
        T = [circ(128, 128, R * 0.3, R * 0.3, r, n=10)]
    else:
        n = int(r.integers(3, 6))
        T = [[[60 + (i // 2) * 150 / n, 200 - ((i + 1) // 2) * 130 / n] for i in range(2 * n)]]
    xy = np.concatenate([liso(q, r, t=t) for q in T])
    p = np.concatenate([[1] + [0] * (len(q) - 1) for q in T])
    return pone(xy, r), p


def lista(xy, p):
    return [
        [round(float(a), 1), round(float(b), 1), int(c)]
        for (a, b), c in zip(np.clip(xy, 0, 255.9), p)
    ]


if __name__ == "__main__":
    r = np.random.default_rng(int(sys.argv[2]))
    nr, na, nf = map(int, sys.argv[3:6])
    o = []

    def clase():
        return int(r.choice(TIP)) if r.random() < 0.5 else int(r.integers(256))

    orden = sorted(clase() for _ in range(nr + na))  # por clases, para no reabrir ficheros
    es = np.zeros(nr + na, int)
    es[r.permutation(nr + na)[:nr]] = 1
    for k, e in zip(orden, es):
        if len(_c) > 3:
            _c.clear()
        while True:
            xy, p, i = humano(r, k)
            if 4 < len(p) <= 100:
                break
        k0 = corta(xy, p, r)
        f = lista(xy, p)
        o.append(dict(t="persona" if e else "red", c=k, i=i, b=f[:k0], p=f[k0:]))
    for _ in range(nf):
        xy, p = figura(r)
        o.append(dict(t="red", c=-1, b=lista(xy, p)))
    json.dump(o, open(sys.argv[1], "w"))
    print(len(o))
