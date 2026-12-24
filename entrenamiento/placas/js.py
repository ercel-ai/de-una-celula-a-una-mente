"""El símbolo en nueve placas, para la página: su sitio, sus primeras células y sus números.

    python3 placas/js.py con.bin sin.bin ../web        # ../web/placas.js

con.bin es la red de la página y sin.bin la que solo practicó crecer; con un guion en su lugar, no
se escribe. Cuando cambian las redes pero no las parcelas, nuevared/monta.py renueva solo los
números.
"""

import json
import sys
from pathlib import Path

import numpy as np

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI.parent))
from exporta import genes_en_base64
from mira import LADO, PLACAS, PRIMERA_PLACA, carga_pesos

CABECERA = (
    "// Las nueve placas del símbolo de Ercel: el sitio de cada una, su primera célula y sus 128 "
    "números. La red compartida es la de red.js, sin tocar.\nwindow.PLACAS="
)
# Las placas van numeradas de arriba abajo. Esta es la vuelta al anillo en el sentido del reloj,
# empezando por la de arriba.
ANILLO = [1, 3, 5, 7, 9, 8, 6, 4, 2]


def numeros_de_placas(fichero):
    """Los 128 números de cada una de las nueve placas de una red."""
    return genes_en_base64(carga_pesos(fichero), range(PRIMERA_PLACA, PRIMERA_PLACA + PLACAS))


def main():
    if len(sys.argv) != 4:
        sys.exit("uso: python3 placas/js.py con.bin sin.bin|- carpeta-web")
    con, sin, carpeta_web = sys.argv[1:]
    guardado = np.load(AQUI / "placas.npz")
    recuadro = len(guardado["own"])
    datos = dict(
        n=recuadro,
        o=(recuadro - LADO) // 2,
        sitio="".join(map(str, guardado["own"].ravel())),
        sem=(guardado["S"] + guardado["O"]).tolist(),
        orden=[ANILLO.index(numero) for numero in range(1, PLACAS + 1)],
        con=numeros_de_placas(con),
    )
    if sin != "-":
        datos["sin"] = numeros_de_placas(sin)
    texto = CABECERA + json.dumps(datos, separators=(",", ":")) + ";\n"
    Path(carpeta_web, "placas.js").write_text(texto, encoding="utf-8")


if __name__ == "__main__":
    main()
