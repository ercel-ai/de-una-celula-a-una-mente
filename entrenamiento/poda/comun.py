"""Lo que comparten los programas de esta carpeta: cómo se numeran los números de la red y cómo se
le pide a apaga.cpp que escriba sin algunos.

Lo publicado se compiló para un Sapphire Rapids. En otro procesador las cifras cambian en un caso o
dos; con MAQUINA=sapphirerapids delante salen las mismas, si entiende esas instrucciones.
"""

import os
import subprocess
import sys
from pathlib import Path

import numpy as np

AQUI = Path(__file__).resolve().parent
ENTRENAMIENTO = AQUI.parent
sys.path.insert(0, str(ENTRENAMIENTO))
from mira import COMUNES, ENTRADAS, MARCA, OCULTAS, PLACAS, formas_en_uso

RED = ENTRENAMIENTO / "nuevared" / "junta" / "con.bin"  # la de la página
DATOS = ENTRENAMIENTO / "nuevared"  # sus formas

# Los números van seguidos, como en el fichero de la red. Estas son sus partes.
ESCUCHA = range(0, ENTRADAS * OCULTAS)  # cuánto escucha cada neurona cada cosa que ve la célula
UMBRALES = range(ESCUCHA.stop, ESCUCHA.stop + OCULTAS)
CAMBIA = range(UMBRALES.stop, COMUNES)  # cuánto cambia cada neurona cada número de la célula


def genes(forma):
    """Los 128 números propios de una forma."""
    primero = COMUNES + forma * OCULTAS
    return range(primero, primero + OCULTAS)


ERCL = [MARCA[letra] for letra in "ercl"]
GENES_ERCL = [numero for forma in ERCL for numero in genes(forma)]
INTERVIENEN = [*range(COMUNES), *GENES_ERCL]  # los 8.832 que hacen falta para «ercel»
DE_OTRAS = (len(formas_en_uso()) - len(ERCL) + PLACAS) * OCULTAS  # los demás que lleva la página

BASTA_UNO = 6203  # contando desde cero: el 6.204 de la red
SIGUE_ESCRIBIENDO = 0.74  # el parecido que se pide para decir que aún escribe: ANTES_DE_MEDIR.md


class Apaga:
    """apaga.cpp, compilado y esperando listas de números que apagar."""

    def __init__(self, red=RED, datos=DATOS, formas="ercl", veces=64, semilla=1, **opciones):
        maquina = os.environ.get("MAQUINA", "native")
        programa = AQUI / f"apaga-{maquina}"
        fuentes = [AQUI / "apaga.cpp", ENTRENAMIENTO / "medir.h", ENTRENAMIENTO / "nucleo.h"]
        if not programa.exists() or programa.stat().st_mtime < max(
            fuente.stat().st_mtime for fuente in fuentes
        ):
            optimiza = ["-O3", "-march=" + maquina, "-ffast-math", "-fno-finite-math-only"]
            optimiza += ["-fopenmp"]
            subprocess.run(["g++", *optimiza, fuentes[0], "-o", programa], check=True)
        orden = [programa, red, "--datos", datos, "--formas", formas]
        orden += ["--veces", veces, "--semilla", semilla]
        for nombre, valor in opciones.items():
            orden += ["--" + nombre, valor]
        self.veces = veces
        self.proceso = subprocess.Popen(
            list(map(str, orden)), stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True
        )

    def sin(self, numeros):
        """Escribe sin esos números. Por cada forma: el parecido medio, las veces que se reconoce
        y las veces que no queda nada."""
        try:
            print(len(numeros), *numeros, file=self.proceso.stdin, flush=True)
        except BrokenPipeError:
            pass  # se ha parado: abajo se dice con qué
        formas = self.proceso.stdout.readline().split()
        if not formas:
            raise RuntimeError(f"apaga ha terminado con {self.proceso.wait()}")
        return np.array([[float(x) for x in forma.split(":")] for forma in formas])

    def resumen(self, numeros):
        """Lo mismo, con todas las formas juntas, como se guarda en examen.json."""
        medidas = self.sin(numeros)
        parecidos, se_leen, en_blanco = medidas.T
        return dict(
            parecido=round(float(parecidos.mean()), 4),
            peor=float(parecidos.min()),
            se_leen=int(se_leen.sum()),
            en_blanco=int(en_blanco.sum()),
            de=len(medidas) * self.veces,
        )

    def acaba(self):
        self.proceso.stdin.close()
        self.proceso.wait()
