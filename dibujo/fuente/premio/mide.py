"""Mide una red con los comienzos de desarrollo, sin el juez de fotos que examina.

    python3 mide.py g4-desarrollo ahora-desarrollo

Lee juezb.pt y t-<nombre>-0.json a -3.json, los dibujos que deja termina.sh, el de
resultados/primer-intento/programas. De los de un intento (n1), los de la búsqueda de 48 (n48) y los
de la persona, imprime la media de:
    nota        la del maestro m4, en desviaciones. 0 es la media de los dibujos con los que se
                practicó la noche anterior; la segunda red, con un intento, saca +0,6
    reconoce    qué probabilidad da la red de antes a la cosa pedida, releyendo el dibujo sin saberla
    foto        en cuántos la adivina el segundo juez de fotos
    premio      el de la práctica
    puntos      cuántos tiene el dibujo, con los del comienzo
"""

import sys

import numpy as np
import torch

from comun import NOCHE, RED_DE_ANTES
from comun import abre_maestro, abre_terminados, en_desviaciones, para_el_maestro
from juezb import abre_juez, probabilidades
from maestro import haz_lote, pon_notas
from motor2.exporta import lee
from raster import fotos_de_la_red
from red2 import Red

LADO = 170  # a lo que se lleva el dibujo antes de leerlo, centrado en el lienzo


def centra(puntos):
    """El dibujo a 170 de lado y en medio del lienzo de 256, que tiene 6 de margen."""
    xy = puntos[:, :2]
    minimo = xy.min(0)
    medidas = xy.max(0) - minimo
    escala = LADO / max(medidas.max(), 1)
    puntos[:, :2] = (xy - minimo) * escala + 6 + 0.5 * (244 - medidas * escala)
    return puntos


def premio(nota, reconoce, foto):
    """El de la práctica. nota, en desviaciones; reconoce y foto, probabilidades."""
    return nota + 0.5 * np.log(reconoce + 0.05) + 0.5 * np.log(foto + 0.05)


class Medidor:
    """Los tres que dan el premio. dibujos: listas de puntos, comienzo incluido."""

    def __init__(self):
        self.maestro = abre_maestro(NOCHE / "m4")
        self.red_de_antes = Red(256, 6, 8, 768).eval()
        self.red_de_antes.load_state_dict(lee(RED_DE_ANTES)["ema"], strict=False)
        self.juez = abre_juez()

    def nota(self, dibujos, clases):
        """La del maestro, de 0 a 3."""
        return pon_notas(self.maestro, self.preparados(dibujos, clases))

    def reconoce(self, dibujos, clases, por_tanda=64):
        """La probabilidad que da la red de antes a la cosa pedida, sin decírsela."""
        preparados = self.preparados(dibujos, clases)
        salen = np.zeros(len(dibujos))
        orden = np.argsort([len(dibujo) for dibujo in dibujos])
        with torch.no_grad(), torch.autocast("cpu", torch.bfloat16):
            for i in range(0, len(orden), por_tanda):
                tanda = orden[i : i + por_tanda]
                lote = haz_lote([preparados[j] for j in tanda])
                lote["sabe"][:] = False
                estados = self.red_de_antes.tronco(lote).float()
                ultimos = estados[torch.arange(len(tanda)), lote["L"]]
                probs = self.red_de_antes.hc(ultimos).float().softmax(-1)
                salen[tanda] = probs[torch.arange(len(tanda)), lote["c"]].numpy()
        return salen

    def foto(self, dibujos, clases):
        """Si el juez adivina la cosa pedida y qué probabilidad le da."""
        probs = probabilidades(self.juez, fotos_de_la_red(dibujos))
        return probs.argmax(1) == clases, probs[np.arange(len(clases)), clases]

    def preparados(self, dibujos, clases):
        preparados = para_el_maestro(dibujos, clases)
        for dibujo in preparados:
            centra(dibujo["f"])
        return preparados


def main():
    torch.set_num_threads(4)
    medidor = Medidor()
    for nombre in sys.argv[1:]:
        terminados = abre_terminados(nombre)
        clases = np.array([x["c"] for x in terminados])
        for cual in ("n1", "n48", "persona"):
            if terminados[0].get(cual) is None:
                continue
            finales = [x[cual] if cual == "persona" else x[cual]["p"] for x in terminados]
            dibujos = [x["b"] + final for x, final in zip(terminados, finales)]
            nota = en_desviaciones(medidor.nota(dibujos, clases))
            acierta, foto = medidor.foto(dibujos, clases)
            reconoce = medidor.reconoce(dibujos, clases)
            print(
                f"{nombre:24s} {cual:8s} nota {nota.mean():6.3f}",
                f"reconoce {reconoce.mean():.3f} foto {acierta.mean():.3f}",
                f"premio {premio(nota, reconoce, foto).mean():6.3f}",
                f"| puntos {np.mean([len(dibujo) for dibujo in dibujos]):.1f}",
                flush=True,
            )


if __name__ == "__main__":
    main()
