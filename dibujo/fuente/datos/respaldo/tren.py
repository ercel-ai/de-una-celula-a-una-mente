# Lo que ha visto la red en cada etapa, sacado de los puntos guardados y de los registros
# La parte de dibujos suyos no es la de lotes: los suyos son algo más largos y caben menos por lote (35 y 40 de cada 100 lotes, 31 y 38 de cada 100 dibujos)
import struct, re, os

C = "trabajo/corre/"


def cab(f):
    b = open(f, "rb").read(48)
    return struct.unpack_from("<4di", b, 4)[:4]  # vistos, fichas, segundos, pasos


ET = [("n1-fin.bin", "n1.log", 0.0), ("n2-fin.bin", "n2.log", 0.314)] + (
    [(os.environ.get("ULTIMA", "n3-fin.bin"), "n3.log", 0.379)]
    if os.path.exists(C + os.environ.get("ULTIMA", "n3-fin.bin"))
    else []
)


def todo():
    o = []
    for b, l, p in ET:
        v, f, s, k = cab(C + b)
        o.append(
            dict(
                dibujos=v,
                suyos=v * p,
                fichas=f,
                min=s / 60,
                pasos=k,
                val=[
                    float(x) for x in re.findall(r"   VAL.*?acierta ([\d.]+)", open(C + l).read())
                ],
                fin=(re.findall(r"FIN VAL.*?acierta ([\d.]+)", open(C + l).read()) or [None])[0],
            )
        )
    return o


if __name__ == "__main__":
    t = todo()
    [print({k: (round(v, 1) if isinstance(v, float) else v) for k, v in e.items()}) for e in t]
    print(
        "total: %.2f M vistos, de ellos %.2f M suyos; %.0f min; %d pasos"
        % (
            sum(e["dibujos"] for e in t) / 1e6,
            sum(e["suyos"] for e in t) / 1e6,
            sum(e["min"] for e in t),
            sum(e["pasos"] for e in t),
        )
    )
