"""Los dibujos de aprender en lotes para PyTorch: elige, deforma y coloca en un lienzo de 256.

    from datos import Datos
    python3 datos.py        mide cuánto tarda en hacer un lote

Lee npz/<clase>.npz, de prep.py. Los últimos 1.000 dibujos de cada clase son para los exámenes.
"""

import time

import numpy as np
import torch

from clases import EN

NC = len(EN)  # clases
LAD = 256.0  # lado del lienzo
MARGEN = 6
LINEA, SALTO, EXTREMO = 0, 1, 2  # la pluma: cómo se llega a un punto; 2, el inicio y el final


class Datos:
    """Todos los dibujos, seguidos.

    X, P: los puntos (x, y) y la pluma de todos. L, C: los puntos y la clase de cada dibujo.
    O: dónde empieza cada uno en X y P. n: cuántos hay. ok: los números de los que se usan.
    """

    def __init__(self, test=False, ntest=1000, raiz="npz", buenos=None, ks=None):
        """test: los de examen, los últimos ntest de cada clase, en vez de los de aprender.

        raiz: la carpeta. buenos: un número por dibujo; se usan los que no son 0. ks: qué clases.
        """
        puntos, plumas, largos, clases = [], [], [], []
        for k in ks if ks is not None else range(NC):
            datos = np.load(f"{raiz}/{k}.npz")
            suyos = datos["L"]
            principios = np.concatenate([[0], np.cumsum(suyos)])
            corte = len(suyos) - ntest
            desde, hasta = (corte, len(suyos)) if test else (0, corte)
            puntos.append(datos["X"][principios[desde] : principios[hasta]])
            plumas.append(datos["P"][principios[desde] : principios[hasta]])
            largos.append(suyos[desde:hasta])
            clases.append(np.full(hasta - desde, k, np.int16))
        self.X = np.concatenate(puntos)
        self.P = np.concatenate(plumas)
        self.L = np.concatenate(largos).astype(np.int64)
        self.C = np.concatenate(clases)
        self.O = np.concatenate([[0], np.cumsum(self.L)])[:-1]
        self.n = len(self.L)
        self.ok = np.arange(self.n) if buenos is None else np.nonzero(buenos)[0]

    def grupos(self, rng, tok=11000, chunk=60000):
        """Sin fin: los números de los dibujos de cada lote, de largo parecido.

        tok: cuántas fichas por lote, más o menos. chunk: cuántos dibujos se sortean de una vez.
        """
        while True:
            ids = self.ok[rng.integers(0, len(self.ok), chunk)]
            ids = ids[np.argsort(self.L[ids] + rng.random(chunk) * 3)]
            largos = self.L[ids]
            tramos = []
            desde = 0
            while desde < chunk:
                cuantos = int(tok // (largos[min(desde + 100, chunk - 1)] + 3))
                hasta = min(chunk, desde + cuantos)
                tramos.append((desde, hasta))
                desde = hasta
            rng.shuffle(tramos)
            for desde, hasta in tramos:
                if hasta - desde > 30:
                    yield ids[desde:hasta]

    def lote(self, ids, rng, aug=True, modo="mezcla"):
        """Los tensores de unos dibujos. El orden en que gasta el azar fija qué sale.

        aug: deformados y en cualquier sitio; si no, centrados y a 170 de lado.
        modo: cuándo se entera la red de qué clase se le pide. "ciego", nunca; "dicho", desde el
        principio; "mezcla", al azar.

        Lo que devuelve lleva una fila por dibujo y una ficha más que puntos: la primera es la de
        inicio, y en cada una la red tiene que acertar el punto siguiente.
            xy, ini, pen   lo que lee: el punto, el primero de su trazo y la pluma
            sabe           si en esa ficha ya sabe la clase, c
            obp, obxy      lo que tiene que acertar: la pluma y el punto; -1 donde no cuenta
            val, L         qué fichas son del dibujo, y cuántos puntos tiene
        """
        cuantos = len(ids)
        largos = self.L[ids]
        ancho = int(largos.max())
        hay = np.arange(ancho)[None] < largos[:, None]
        sitios = self.O[ids][:, None] + np.arange(ancho)[None]
        sitios = np.where(hay, sitios, self.O[ids][:, None])
        xy = self.X[sitios].astype(np.float32)
        pluma = self.P[sitios].astype(np.int64)
        if aug:
            xy = deforma(xy, rng)
        xy = coloca(xy, hay, rng, aug)
        relevo = np.full(cuantos, -1)
        if aug:
            xy, pluma, largos, relevo = parte_segmentos(xy, pluma, largos, rng)
            ancho += 1
            hay = np.arange(ancho)[None] < largos[:, None]

        entra_xy = np.zeros((cuantos, ancho + 1, 2), np.float32)
        entra_xy[:, 1:] = xy
        entra_pluma = np.full((cuantos, ancho + 1), EXTREMO)
        entra_pluma[:, 1:] = np.where(hay, pluma, LINEA)
        inicio_trazo = np.zeros_like(entra_xy)
        primero = np.maximum.accumulate(np.where(pluma == SALTO, np.arange(ancho)[None], 0), 1)
        inicio_trazo[:, 1:] = np.take_along_axis(xy, primero[..., None], 1)
        sale_pluma = np.full((cuantos, ancho + 1), -1)
        sale_pluma[:, :ancho] = np.where(hay, pluma, -1)
        sale_pluma[np.arange(cuantos), largos] = EXTREMO
        sale_xy = np.full((cuantos, ancho + 1, 2), -1)
        en_el_lienzo = np.clip(xy, 0, 255).astype(np.int64)
        sale_xy[:, :ancho] = np.where(hay[..., None], en_el_lienzo, -1)

        sabe_desde = sortea_relevo(relevo, pluma, hay, largos, rng)
        if modo == "ciego":
            sabe_desde = np.full(cuantos, 999)
        if modo == "dicho":
            sabe_desde = np.zeros(cuantos, int)
        fichas = np.arange(ancho + 1)[None]
        tensor = torch.from_numpy
        return dict(
            xy=tensor(entra_xy),
            ini=tensor(inicio_trazo),
            pen=tensor(entra_pluma),
            sabe=tensor(fichas >= sabe_desde[:, None]),
            c=tensor(self.C[ids].astype(np.int64)),
            obp=tensor(sale_pluma),
            obxy=tensor(sale_xy),
            val=tensor(fichas <= largos[:, None]),
            L=largos,
        )


def deforma(xy, rng):
    """Gira, estira e inclina un poco cada dibujo, y pone la mitad en espejo."""
    cuantos = len(xy)
    giro = rng.normal(0, 0.07, cuantos)
    espejo = np.where(rng.random(cuantos) < 0.5, -1.0, 1.0)
    estira = np.exp(rng.normal(0, 0.07, cuantos))
    inclina = rng.normal(0, 0.05, cuantos)
    coseno, seno = np.cos(giro)[:, None], np.sin(giro)[:, None]
    x = (xy[..., 0] - 128) * (espejo * estira)[:, None]
    y = xy[..., 1] - 128
    x = x + inclina[:, None] * y
    return np.stack([x * coseno - y * seno, x * seno + y * coseno], -1).astype(np.float32)


def coloca(xy, hay, rng, aug):
    """Da a cada dibujo un tamaño y un sitio del lienzo. hay: qué puntos son suyos."""
    cuantos = len(xy)
    minimo = np.where(hay[..., None], xy, 1e9).min(1)
    maximo = np.where(hay[..., None], xy, -1e9).max(1)
    medidas = maximo - minimo
    lado = rng.uniform(85, 238, cuantos) if aug else np.full(cuantos, 170.0)
    escala = lado / np.maximum(medidas.max(1), 1)
    medidas = medidas * escala[:, None]
    sitio = rng.random((cuantos, 2)) if aug else np.full((cuantos, 2), 0.5)
    # la mitad, cerca del centro
    sitio = np.where(rng.random((cuantos, 1)) < 0.5, 0.5 + (sitio - 0.5) * 0.35, sitio)
    esquina = MARGEN + sitio * (LAD - 2 * MARGEN - medidas)
    colocado = (xy - minimo[:, None]) * escala[:, None, None] + esquina[:, None]
    return colocado.astype(np.float32)


def parte_segmentos(xy, pluma, largos, rng):
    """A uno de cada tres dibujos, como mucho, le pone un punto de más a mitad de un segmento.

    Así la red ve trazos a medio hacer. Devuelve los puntos, la pluma y los largos nuevos, y el
    relevo: en la mitad de los que lo llevan, en qué ficha se le dice la clase, justo tras el punto
    nuevo; en los demás, -1.
    """
    cuantos, ancho = pluma.shape
    parte = rng.random(cuantos) < 0.35
    donde = (1 + rng.random(cuantos) * (largos - 1)).astype(int)
    en_linea = np.take_along_axis(pluma, np.minimum(donde, ancho - 1)[:, None], 1)[:, 0] == LINEA
    parte &= en_linea & (donde < largos)
    ficha = np.arange(ancho + 1)[None]
    de_donde = np.where(parte[:, None] & (ficha >= donde[:, None]), ficha - 1, ficha)
    de_donde = np.minimum(np.maximum(de_donde, 0), ancho - 1)
    xy_nuevo = np.take_along_axis(xy, de_donde[..., None], 1)
    pluma_nueva = np.take_along_axis(pluma, de_donde, 1)
    cuales = np.nonzero(parte)[0]
    corte = donde[cuales]
    fraccion = rng.uniform(0.15, 0.9, len(cuales))[:, None]
    xy_nuevo[cuales, corte] = xy[cuales, corte - 1] * (1 - fraccion) + xy[cuales, corte] * fraccion
    pluma_nueva[cuales, corte] = LINEA
    relevo = np.where(parte & (rng.random(cuantos) < 0.5), donde + 1, -1)
    return xy_nuevo, pluma_nueva, largos + parte, relevo


def sortea_relevo(relevo, pluma, hay, largos, rng):
    """Desde qué ficha sabe la red qué clase se le pide: 0, desde el principio; 999, nunca.

    Si parte_segmentos no lo ha fijado: el 17 % de las veces, desde el principio; el 20 %, nunca; el
    38 %, al acabar un trazo, y el resto, en cualquier punto.
    """
    cuantos = len(largos)
    acaba_trazo = np.concatenate([pluma[:, 1:] == SALTO, np.ones((cuantos, 1), bool)], 1) & hay
    acaba_trazo[np.arange(cuantos), largos - 1] = True
    suerte = rng.random(cuantos)
    en_un_punto = 1 + (rng.random(cuantos) * largos).astype(int)
    tras_un_trazo = (acaba_trazo * rng.random(pluma.shape)).argmax(1) + 1
    a_medias = np.where(suerte < 0.75, tras_un_trazo, en_un_punto)
    sorteado = np.where(suerte < 0.17, 0, np.where(suerte < 0.37, 999, a_medias))
    return np.where(relevo > 0, relevo, sorteado)


if __name__ == "__main__":
    datos = Datos(ks=[0, 1, 2, 20])
    azar = np.random.default_rng(0)
    grupos = datos.grupos(azar)
    principio = time.time()
    for _ in range(50):
        lote = datos.lote(next(grupos), azar)
    segundos = (time.time() - principio) / 50
    puntos = lote["obxy"]
    print(segundos, lote["xy"].shape, puntos.max(), puntos[puntos >= 0].min())
