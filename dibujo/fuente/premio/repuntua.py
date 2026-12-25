"""Vuelve a puntuar los dibujos de aprender de unas pocas cosas con un maestro nuevo.

    python3 repuntua.py saca sub.bin            el banco con las 19 cosas que peor salían
    python3 repuntua.py saca subb.bin 11        el de las bicicletas solas
    python3 repuntua.py mete sub.f32 subb.f32   deja notas5.u8 y puntos5.u8

Entre una cosa y otra, el entrenador pone nota a cada banco (--cabeza) y deja una por dibujo en el
.f32: a las 19 cosas, el maestro mm; a las bicicletas, el m6. Lee trabajo/cpp/tren.bin (a_bin.py, que
dice cómo es) y las marcas de haz_notas.py, trabajo/mejora/notas.u8 y puntos.u8. Lo que deja es lo
mismo con las de esas cosas cambiadas: dentro de cada una, 1 bueno, el 25 % mejor; 2 regular, el 35 %
siguiente, y 3 flojo, el resto; y la nota, en un byte.
"""

import json
import sys
from pathlib import Path

import numpy as np

from comun import BICICLETA, COCHE, DRAGON, en_desviaciones

BANCO = "trabajo/cpp/tren.bin"
MARCAS = "trabajo/mejora/"
CLASES = 256
FLOJAS = 16  # cuántas de flojas_cosas.json


def las_19():
    flojas = json.loads(Path(__file__).with_name("flojas_cosas.json").read_text())
    return sorted({BICICLETA, COCHE, DRAGON, *flojas[:FLOJAS]})


def redondea_a_64(sitio):
    return (sitio + 63) & ~63


class Banco:
    """Un banco de dibujos abierto sin cargarlo entero. principios: el primero de cada clase."""

    def __init__(self, fichero):
        datos = np.memmap(fichero, np.uint8, "r")
        dibujos, puntos = np.frombuffer(datos[8:24].tobytes(), np.int64)
        fin_cabecera = 24 + 8 * (CLASES + 1)
        self.principios = np.frombuffer(datos[24:fin_cabecera].tobytes(), np.int64)
        self.largos = datos[fin_cabecera : fin_cabecera + dibujos]
        sitio_xy = redondea_a_64(fin_cabecera + dibujos)
        self.xy = datos[sitio_xy : sitio_xy + 2 * puntos]
        self.pluma = datos[redondea_a_64(sitio_xy + 2 * puntos) :]  # un bit por punto
        self.primer_punto = np.r_[0, np.cumsum(np.asarray(self.largos), dtype=np.int64)]

    def de(self, clase):
        """Sus dibujos: cuántos puntos tiene cada uno, los puntos y la pluma, un número por punto."""
        desde, hasta = self.principios[clase], self.principios[clase + 1]
        primero, ultimo = self.primer_punto[desde], self.primer_punto[hasta]
        octetos = np.asarray(self.pluma[primero >> 3 : (ultimo >> 3) + 1])
        bits = np.unpackbits(octetos, bitorder="little")
        pluma = bits[primero & 7 : (primero & 7) + ultimo - primero]
        largos = np.asarray(self.largos[desde:hasta])
        return largos, np.asarray(self.xy[2 * primero : 2 * ultimo]), pluma


def escribe_banco(fichero, por_clase):
    """por_clase: {clase: lo que da Banco.de}. Las demás clases quedan vacías."""
    vacia = (np.zeros(0, np.uint8),) * 3
    todas = [por_clase.get(clase, vacia) for clase in range(CLASES)]
    largos, xy, pluma = (np.concatenate(trozos) for trozos in zip(*todas))
    principios = np.r_[0, np.cumsum([len(suyos) for suyos, _, _ in todas])]
    with open(fichero, "wb") as f:

        def rellena():
            f.write(b"\0" * (redondea_a_64(f.tell()) - f.tell()))

        f.write(b"DIB1" + np.int32(CLASES).tobytes())
        f.write(np.int64([len(largos), largos.sum(dtype=np.int64)]).tobytes())
        f.write(np.int64(principios).tobytes())
        f.write(largos.tobytes())
        rellena()
        f.write(xy.tobytes())
        rellena()
        f.write(np.packbits(pluma, bitorder="little").tobytes() + b"\0" * 64)
    print(len(por_clase), len(largos), len(pluma))


def saca(salida, *clases):
    banco = Banco(BANCO)
    clases = sorted(map(int, clases)) or las_19()
    escribe_banco(salida, {clase: banco.de(clase) for clase in clases})


def lee_notas(fichero):
    notas = np.fromfile(fichero, np.float32)
    notas[~np.isfinite(notas)] = 0
    return notas


def en_un_byte(notas):
    """Cinco desviaciones en 254 pasos; el 0 es, para el entrenador, «sin puntuación»."""
    pasos = ((en_desviaciones(notas) + 2.5) * 254 / 5).round()
    return 1 + np.clip(pasos, 0, 253).astype(np.uint8)


def mete(de_las_19, de_bicicletas):
    principios = Banco(BANCO).principios
    cuantos = np.diff(principios)
    clases = las_19()
    fin = np.cumsum(cuantos[clases])
    por_clase = dict(zip(clases, np.split(lee_notas(de_las_19), fin[:-1])))
    bicicletas = lee_notas(de_bicicletas)
    parecido = np.corrcoef(por_clase[BICICLETA], bicicletas)[0, 1]
    print("bicicletas: correlación entre los dos maestros %.3f" % parecido)
    por_clase[BICICLETA] = bicicletas

    marcas = np.fromfile(MARCAS + "notas.u8", np.uint8)
    puntos = np.fromfile(MARCAS + "puntos.u8", np.uint8)
    for clase, notas in por_clase.items():
        suyos = slice(principios[clase], principios[clase + 1])
        assert len(notas) == cuantos[clase], (clase, len(notas), cuantos[clase])
        regular, bueno = np.quantile(notas, [0.40, 0.75])
        nuevas = np.where(notas >= bueno, 1, np.where(notas >= regular, 2, 3))
        ya_lo_eran = np.mean(marcas[suyos][nuevas == 1] == 1)
        print(
            clase,
            "media %.2f corte de bueno %.2f" % (notas.mean(), bueno),
            "buenos que ya lo eran %.2f" % ya_lo_eran,
        )
        marcas[suyos] = nuevas
        puntos[suyos] = en_un_byte(notas)
    marcas.tofile("notas5.u8")
    puntos.tofile("puntos5.u8")


if __name__ == "__main__":
    que, *resto = sys.argv[1:]
    {"saca": saca, "mete": mete}[que](*resto)
