"""sketch-rnn, la red de Google (Ha y Eck, 2017), en PyTorch. Solo la mitad que dibuja.

Lee los pesos que publicó Google (<cosa>.gen.json) y hace la misma cuenta que su programa,
@magenta/sketch 0.2.0. Cada red sabe dibujar una sola cosa.

Lee el dibujo paso a paso. Un paso son cinco números: cuánto se mueve el lápiz en x y en y, y
tres que valen 1 o 0: después sigue pintando, se levanta o el dibujo se acaba. Los desplazamientos
van divididos por una escala; la que usó Google al entrenar cada red es `Red.escala`.

    python3 sketch_rnn.py cat.gen.json google.json
        compara lo que da esta red con lo que dio el programa de Google, que es lo que deja
        comprueba_red.js en google.json
"""

import base64
import json
import math
import sys
from typing import NamedTuple

import numpy as np
import torch

torch.set_num_threads(4)
CAMPANAS = 20  # las gaussianas de dos dimensiones con que dice dónde puede caer el punto siguiente
SIGUE, LEVANTA, ACABA = 0, 1, 2  # el lápiz después de un punto


class Prediccion(NamedTuple):
    """Lo que espera del paso siguiente, por cada dibujo del lote. Los desplazamientos, divididos
    por la escala."""

    lapiz: torch.Tensor  # [dibujo, 3], sin pasar a probabilidad: SIGUE, LEVANTA o ACABA
    peso: torch.Tensor  # [dibujo, CAMPANAS], sin pasar a probabilidad: qué campana
    media_x: torch.Tensor
    media_y: torch.Tensor
    desviacion_x: torch.Tensor
    desviacion_y: torch.Tensor
    correlacion: torch.Tensor


class Red:
    """Una red de Google: una LSTM y una capa que saca de su memoria lo que espera del paso
    siguiente.

    escala: entre cuánto se dividieron los desplazamientos al entrenarla. ancho: los números de su
    memoria, 512 o 1.024. numeros: los que tiene en total. ficha: lo que cuenta Google de ella.
    """

    def __init__(self, fichero):
        with open(fichero, encoding="utf8") as f:
            self.ficha, formas, textos = json.load(f)
        # cada peso va en 16 bits: 32767 es 10
        pesos = [
            torch.from_numpy(
                np.frombuffer(base64.b64decode(texto), dtype="<i2").astype("f4") * 10 / 32767
            ).reshape(forma)
            for texto, forma in zip(textos, formas)
        ]
        self.pesos_salida, self.sesgo_salida = pesos[:2]
        self.pesos_entrada, self.pesos_memoria, self.sesgo_memoria = pesos[2:]
        self.ancho = self.pesos_memoria.shape[0]
        self.escala = self.ficha["scale_factor"]
        self.numeros = sum(p.numel() for p in pesos)

    def estado_inicial(self, cuantos):
        """La memoria de la LSTM antes de leer nada, para un lote de `cuantos` dibujos."""
        return torch.zeros(cuantos, self.ancho), torch.zeros(cuantos, self.ancho)

    def lee(self, paso, estado):
        """La memoria después de leer un paso, [dibujo, 5]."""
        celda, oculta = estado
        puertas = paso @ self.pesos_entrada + oculta @ self.pesos_memoria + self.sesgo_memoria
        entra, candidato, conserva, sale = puertas.chunk(4, 1)
        celda = celda * torch.sigmoid(conserva + 1) + torch.sigmoid(entra) * torch.tanh(candidato)
        return celda, torch.tanh(celda) * torch.sigmoid(sale)

    def predice(self, estado):
        """Lo que espera del paso siguiente, después de lo que ha leído."""
        salida = estado[1] @ self.pesos_salida + self.sesgo_salida
        peso, media_x, media_y, log_x, log_y, correlacion = salida[:, 3:].chunk(6, 1)
        return Prediccion(
            lapiz=salida[:, :3],
            peso=peso,
            media_x=media_x,
            media_y=media_y,
            desviacion_x=torch.exp(log_x),
            desviacion_y=torch.exp(log_y),
            correlacion=torch.tanh(correlacion),
        )


def log_densidad(prediccion, dx, dy):
    """Logaritmo de la densidad de probabilidad que da la red a un desplazamiento por dibujo. dx y
    dy, ya divididos por la escala."""
    _, peso, media_x, media_y, desviacion_x, desviacion_y, correlacion = prediccion
    # la gaussiana de dos dimensiones; a y b, a cuántas desviaciones de la media queda en x y en y
    a = (dx[:, None] - media_x) / desviacion_x
    b = (dy[:, None] - media_y) / desviacion_y
    resto = 1 - correlacion * correlacion + 1e-12  # nunca cero
    por_campana = (
        -(a * a + b * b - 2 * correlacion * a * b) / (2 * resto)
        - math.log(2 * math.pi)
        - torch.log(desviacion_x)
        - torch.log(desviacion_y)
        - 0.5 * torch.log(resto)
    )
    return torch.logsumexp(torch.log_softmax(peso, 1) + por_campana, 1)


def temperatura_de_sorteo(temperatura):
    """La que usa el programa de Google para sortear la campana y el lápiz: a medio camino entre la
    que se le pide y 1. Las campanas las encoge con la raíz de la que se le pide."""
    return 0.5 + 0.5 * temperatura


def compara(fichero_red, fichero_google):
    """La mayor diferencia con lo que dejó comprueba_red.js, que son las salidas del programa de
    Google con la misma red y los mismos pasos."""
    red = Red(fichero_red)
    with open(fichero_google, encoding="utf8") as f:
        google = json.load(f)
    estado = red.estado_inicial(1)
    for paso in google["pasos"]:
        paso = torch.tensor([paso], dtype=torch.float32)
        paso[:, :2] /= google["escala"]
        estado = red.lee(paso, estado)
    p = red.predice(estado)
    temperatura = google["temperatura"]
    temperatura_sorteo = temperatura_de_sorteo(temperatura)
    salidas = dict(  # con los nombres que les da comprueba_red.js
        pi=torch.softmax(p.peso / temperatura_sorteo, 1),
        mx=p.media_x,
        my=p.media_y,
        sx=p.desviacion_x * math.sqrt(temperatura),
        sy=p.desviacion_y * math.sqrt(temperatura),
        co=p.correlacion,
        pen=torch.softmax(p.lapiz / temperatura_sorteo, 1),
    )
    for nombre, salida in salidas.items():
        diferencia = np.abs(salida[0].numpy() - np.array(google[nombre])).max()
        print(f"{nombre:3} {len(google[nombre]):2} números, mayor diferencia {diferencia:.1e}")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    compara(*sys.argv[1:])
