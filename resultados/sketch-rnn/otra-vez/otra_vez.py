"""La mitad de Google, repetida con otro programa: la misma red, escrita aparte y sin mirar la de
../programas/.

    python3 otra_vez.py modelos/ [cosa…]

modelos/ tiene los ficheros <cosa>.gen.json (licencia Apache 2.0) de
https://storage.googleapis.com/quickdraw-models/sketchRNN/large_models/

Termina seis veces cada comienzo del examen, a las dos temperaturas, y cuenta cuántos reconoce el
juez de fotos en numpy. En 48 de las 94 cosas del examen se usó un modelo de esa carpeta. Lo que
salió con 46 de ellas, que son las que bajamos, en otra_vez.json: unos minutos con dos núcleos.
"""

import base64
import gzip
import json
import math
import os
import sys

import numpy as np
import torch

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(AQUI, "..", "..", "..", "dibujo", "fuente", "datos", "respaldo"))
import juez_np

CAMPANAS = 20
# la pluma: sigue pintando, se levanta después de este punto, o se acabó
SIGUE, LEVANTA, FIN = 0, 1, 2
TOPE = 200  # puntos por dibujo
INTENTOS = 6
torch.set_grad_enabled(False)
torch.set_num_threads(2)


class SketchRNN:
    """Una LSTM que lee el último movimiento y dice cómo será el siguiente: una mezcla de 20
    campanas para el desplazamiento y tres probabilidades para la pluma. La cuenta es la de la
    biblioteca oficial, @magenta/sketch 0.2.0.
    """

    def __init__(self, fichero):
        with open(fichero, encoding="utf8") as f:
            ficha, formas, textos = json.load(f)
        # cada número va en 16 bits: 32767 es 10
        enteros = (np.frombuffer(base64.b64decode(t), np.int16) for t in textos)
        pesos = [
            torch.from_numpy(q.astype(np.float32) * (10 / 32767)).reshape(f)
            for f, q in zip(formas, enteros)
        ]
        self.salida, self.salida_base, de_entrada, de_memoria, self.lstm_base = pesos
        self.lstm = torch.cat([de_entrada, de_memoria])
        self.numeros = sum(p.numel() for p in pesos)
        self.escala = ficha["scale_factor"]  # por cuánto se dividieron los movimientos al entrenar

    def empieza(self, cuantos):
        """La memoria al empezar. Así aprendió: leyendo antes que nada un movimiento de cero con
        la pluma puesta."""
        nada = torch.zeros(cuantos, self.salida.shape[0])
        return self.lee((nada, nada), torch.zeros(cuantos, 2), torch.full((cuantos,), SIGUE))

    def lee(self, estado, movimiento, pluma):
        """Un paso. movimiento: [n, 2], ya dividido por la escala. pluma: [n], uno de SIGUE,
        LEVANTA y FIN."""
        c, h = estado
        entrada = torch.cat([movimiento, torch.nn.functional.one_hot(pluma, 3).float(), h], 1)
        deja, nuevo, olvida, asoma = (entrada @ self.lstm + self.lstm_base).chunk(4, 1)
        c = c * torch.sigmoid(olvida + 1) + torch.tanh(nuevo) * torch.sigmoid(deja)
        return c, torch.tanh(c) * torch.sigmoid(asoma)

    def sortea(self, estado, temperatura, azar):
        """El siguiente movimiento y la siguiente pluma."""
        z = estado[1] @ self.salida + self.salida_base
        campanas = z[:, 3:].reshape(len(z), 6, CAMPANAS)
        blando = 0.5 + 0.5 * temperatura  # así lo hace la biblioteca oficial
        cual = torch.multinomial(torch.softmax(campanas[:, 0] / blando, 1), 1, generator=azar)
        media_x, media_y, ancho_x, ancho_y, inclina = (
            campanas[:, k].gather(1, cual)[:, 0] for k in range(1, 6)
        )
        inclina = torch.tanh(inclina)
        u, v = torch.randn(2, len(z), generator=azar) * math.sqrt(temperatura)
        x = media_x + torch.exp(ancho_x) * (torch.sqrt(1 - inclina**2) * u + inclina * v)
        y = media_y + torch.exp(ancho_y) * v
        pluma = torch.multinomial(torch.softmax(z[:, :3] / blando, 1), 1, generator=azar)[:, 0]
        return torch.stack([x, y], 1), pluma

    def pluma_ahora(self, estado, temperatura, azar):
        """Tras el comienzo: ¿sigue el trazo o se levanta? Acabar ahí no se le deja."""
        z = (estado[1] @ self.salida + self.salida_base)[:, :3] / (0.5 + 0.5 * temperatura)
        z = torch.softmax(z, 1)
        z[:, FIN] = 0
        return torch.multinomial(z, 1, generator=azar)[:, 0]


def movimientos(puntos):
    """De puntos [x, y, empieza trazo] a (desplazamientos, plumas). El primer punto es el origen
    y no cuenta."""
    p = np.asarray(puntos, np.float32)
    acaba = np.concatenate([p[1:, 2] == 1, [False]])
    return torch.from_numpy(p[1:, :2] - p[:-1, :2]), torch.from_numpy(
        np.where(acaba[1:], LEVANTA, SIGUE)
    )


def termina(red, comienzos, veces, medida, temperatura, azar):
    """Termina cada comienzo unas cuantas veces, seguidas. Devuelve lo que añade la red, en puntos
    [x, y, empieza trazo]. medida: por cuánto se multiplica el dibujo antes
    de que lo lea la red."""
    estados, ultimos = [], []
    for comienzo in comienzos:
        avance, pluma = movimientos(comienzo)
        avance = avance * medida / red.escala
        estado = red.empieza(1)
        for k in range(len(avance) - 1):
            estado = red.lee(estado, avance[k : k + 1], pluma[k : k + 1])
        estados.append(estado)
        ultimos.append(avance[-1])
    estado = tuple(torch.cat(x).repeat_interleave(veces, 0) for x in zip(*estados))
    ultimo = torch.stack(ultimos).repeat_interleave(veces, 0)
    comienzos = [comienzo for comienzo in comienzos for _ in range(veces)]
    # qué hace la pluma tras el último punto del comienzo no se sabe: lo decide ella
    ultima = red.pluma_ahora(estado, temperatura, azar)
    estado = red.lee(estado, ultimo, ultima)
    sitio = torch.tensor([comienzo[-1][:2] for comienzo in comienzos])
    nuevos = [[] for _ in comienzos]
    vivos = torch.arange(len(comienzos))
    while len(vivos):
        movimiento, sigue = red.sortea(estado, temperatura, azar)
        van = sigue != FIN
        sitio = sitio + movimiento * red.escala / medida
        for i, (x, y), abre in zip(vivos[van].tolist(), sitio[van].tolist(), ultima[van].tolist()):
            nuevos[i].append([round(x, 1), round(y, 1), int(abre == LEVANTA)])
        van &= torch.tensor([len(comienzos[i]) + len(nuevos[i]) < TOPE for i in vivos.tolist()])
        vivos, sitio, movimiento, ultima = (x[van] for x in (vivos, sitio, movimiento, sigue))
        estado = red.lee(tuple(x[van] for x in estado), movimiento, ultima)
    return nuevos


def lee(nombre):
    abre = gzip.open if nombre.endswith(".gz") else open
    with abre(os.path.join(AQUI, "..", nombre), "rt", encoding="utf8") as f:
        return json.load(f)


def main(modelos, *cosas):
    examen, elegidas = lee("comienzos.json.gz")["prueba"], lee("elegidas.json")
    aciertos = lee("aciertos.json")
    orden = {caso["i"]: j for j, caso in enumerate(lee("terminados.json.gz"))}

    def fichero(cosa):
        return os.path.join(modelos, cosa + ".gen.json")

    if not cosas:
        # las cosas en las que el examen usó un modelo de esta carpeta, si están bajadas
        cosas = [cosa for cosa, e in elegidas.items() if e["version"] == "large_models"]
        faltan = [cosa for cosa in cosas if not os.path.exists(fichero(cosa))]
        cosas = [cosa for cosa in cosas if cosa not in faltan]
        print(f"{len(cosas)} cosas. Sin bajar: {', '.join(faltan) or 'ninguna'}")
    sale = {}
    for temperatura, quien in ((0.1, "suya1"), (0.62, "suya62")):
        aqui, alli = [], []
        for cosa in cosas:
            red = SketchRNN(fichero(cosa))
            assert red.numeros == elegidas[cosa]["numeros"]
            casos = [caso for caso in examen if caso["f"] == cosa]
            azar = torch.Generator().manual_seed(99 + casos[0]["c"])
            comienzos = [caso["d"][: caso["k"]] for caso in casos]
            medida = 1 / elegidas[cosa]["a"]
            nuevos = termina(red, comienzos, INTENTOS, medida, temperatura, azar)
            # uno por intento, en el mismo orden que nuevos
            cada = [caso for caso in casos for _ in range(INTENTOS)]
            hechos = [caso["d"][: caso["k"]] + a for caso, a in zip(cada, nuevos)]
            cuales = [caso["c"] for caso in cada]
            aqui.append(np.mean(juez_np.reconoce(hechos, np.array(cuales))))
            alli.append(np.mean([aciertos[quien][orden[caso["i"]]] for caso in casos]))
            print(
                f"{temperatura} {cosa}: {aqui[-1]:.2f} aquí, {alli[-1]:.2f} en el examen",
                flush=True,
            )
        sale[quien] = {
            "cosas": len(cosas),
            "comienzos": 8 * len(cosas),
            "intentos": INTENTOS,
            "aquí": round(100 * float(np.mean(aqui)), 1),
            "en el examen": round(100 * float(np.mean(alli)), 1),
        }
        print(sale[quien], flush=True)
    return sale


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    hecho = main(*sys.argv[1:])
    if len(sys.argv) == 2:
        with open(os.path.join(AQUI, "otra_vez.json"), "w", encoding="utf8") as f:
            json.dump(hecho, f, ensure_ascii=False, indent=1)
