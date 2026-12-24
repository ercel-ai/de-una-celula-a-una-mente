# El juez distinto: una red de píxeles (convolucional) entrenada aparte. No comparte con la que dibuja ni los pesos, ni el tipo de red, ni la forma de ver el dibujo:
# la que dibuja lee puntos en orden; esta solo ve una foto de 28x28 del dibujo acabado.
import sys, time, numpy as np, torch, torch.nn as nn, torch.nn.functional as F
from multiprocessing import Pool
from raster import *

POR = int(sys.argv[2]) if len(sys.argv) > 2 else 8000
MIN = float(sys.argv[1]) if len(sys.argv) > 1 else 8


def tren(k):
    X, P, O = clase(k)
    n = len(O) - 1 - 1000
    ids = np.random.default_rng(1000 + k).choice(n, min(POR, n), replace=False)
    return pinta(X, P, O, ids)


class Juez(nn.Module):
    def __init__(s):
        super().__init__()
        c = lambda a, b, st=1, g=1: nn.Sequential(
            nn.Conv2d(a, b, 3, st, 1, groups=g, bias=False), nn.BatchNorm2d(b), nn.ReLU()
        )
        s.t = nn.Sequential(
            c(1, 32),
            c(32, 64, 2),
            c(64, 64),
            c(64, 128, 2),
            c(128, 128),
            c(128, 192, 2),
            c(192, 192),
        )
        s.d = nn.Dropout(0.1)
        s.o = nn.Linear(192 * 16, 256)

    def forward(s, x):
        return s.o(s.d(s.t(x).flatten(1)))


lee = lambda a: (torch.from_numpy(a).float().view(-1, 1, 28, 28) / 255 - 0.15) / 0.3


def prob(m, a):
    m.eval()
    r = []
    with torch.no_grad(), torch.autocast("cpu", torch.bfloat16):
        for i in range(0, len(a), 2048):
            r.append(
                m(lee(a[i : i + 2048]).to(memory_format=torch.channels_last)).float().softmax(-1)
            )
    return torch.cat(r).numpy()


if __name__ == "__main__":
    torch.manual_seed(0)
    t = time.time()
    with Pool(4) as p:
        A = p.map(tren, range(256), chunksize=4)
    C = np.concatenate([np.full(len(a), k) for k, a in enumerate(A)])
    A = np.concatenate(A)
    print("fotos", A.shape, "%.0f s" % (time.time() - t), flush=True)
    X, P, O, CE = examen()
    E = pinta(X, P, O, np.arange(len(CE)))
    torch.set_num_threads(4)
    m = Juez().to(memory_format=torch.channels_last)
    print("números", sum(p.numel() for p in m.parameters()), flush=True)
    op = torch.optim.AdamW(m.parameters(), lr=3e-3, weight_decay=0.02)
    r = np.random.default_rng(0)
    t0 = time.time()
    i = 0
    tl = 0
    mu = 0
    while (f := (time.time() - t0) / (MIN * 60)) < 1:
        for g in op.param_groups:
            g["lr"] = 3e-3 * min(1, (i + 1) / 200) * (1 - f) ** 1 + 1e-5
        q = r.integers(0, len(C), 512)
        x = lee(A[q]).to(memory_format=torch.channels_last)
        if i % 2:
            x = x.flip(3)
        m.train()
        with torch.autocast("cpu", torch.bfloat16):
            l = F.cross_entropy(m(x), torch.from_numpy(C[q]).long(), label_smoothing=0.05)
        op.zero_grad()
        l.backward()
        op.step()
        i += 1
        mu = float(l.detach()) * 0.02 + mu * 0.98 if i > 1 else float(l.detach())
        if time.time() - tl > 30:
            tl = time.time()
            print(
                "%.1f min paso %d vistos %d pérdida %.3f" % ((tl - t0) / 60, i, i * 512, mu),
                flush=True,
            )
    pr = prob(m, E)
    print(
        "FIN: con 25.600 dibujos de personas que tampoco ha visto acierta %.4f, entre tres %.4f"
        % ((pr.argmax(1) == CE).mean(), (np.argsort(-pr, 1)[:, :3] == CE[:, None]).any(1).mean()),
        i * 512,
    )
    torch.save(m.state_dict(), "juez.pt")
