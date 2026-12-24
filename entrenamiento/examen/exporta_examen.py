"""Las dos redes y las formas, para pasar el examen de la página fuera de ella.

    python3 exporta_examen.py ../red-ercel-30000.bin ../sin-averias-30000.bin salida.js

Escribe ESCRIBE_CON, ESCRIBE_SIN y ESCRIBE_OBJETIVOS, lo que pide escribe-examen.js. Las redes van
como en red.js, en enteros de 16 bits con su escala por bloque; las formas, un bit por célula.
Necesita ../targets.npz.
"""

import json
import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI.parent))
from exporta import empaqueta, mascaras
from mira import LADO, LETRAS, OCULTAS, carga_formas, carga_pesos, formas_en_uso, lee_vueltas

COMENTARIO = (
    "// Lo que necesita escribe-examen.js: la red con averías y memoria larga, la misma sin ellas, "
    "y las formas que tienen que salir.\n"
)


def red_del_examen(fichero):
    medidas, numeros = empaqueta(carga_pesos(fichero), range(len(LETRAS)))
    return dict(H=OCULTAS, S=LADO, bloques=medidas, vueltas=lee_vueltas(fichero), b64=numeros)


def main():
    if len(sys.argv) != 4:
        sys.exit("uso: python3 exporta_examen.py con.bin sin.bin salida.js")
    con, sin, salida = sys.argv[1:]
    formas = carga_formas()
    usadas = formas_en_uso()
    objetivos = dict(
        S=LADO,
        letras=LETRAS,
        usadas=usadas,
        sem=formas.semillas.tolist(),
        mascara=mascaras(formas.dibujos, usadas),
    )
    Path(salida).write_text(
        f"{COMENTARIO}window.ESCRIBE_CON={json.dumps(red_del_examen(con))};\n"
        f"window.ESCRIBE_SIN={json.dumps(red_del_examen(sin))};\n"
        f"window.ESCRIBE_OBJETIVOS={json.dumps(objetivos, ensure_ascii=False)};\n",
        encoding="utf-8",
    )


if __name__ == "__main__":
    main()
