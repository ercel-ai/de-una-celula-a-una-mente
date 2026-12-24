"""Escribe datos-anillo.js, la pantalla del anillo en «Los datos», a partir de resultado.json.

python3 para_la_pagina.py ../../../web
"""

import json
import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
CABECERA = (
    "// Cuánto acierta el anillo de «La que caza», según los segundos que faltaban. Lo escribe "
    "para_la_pagina.py\n(window.DATOS=window.DATOS||{}).decide.anillo="
)
# cómo se llama cada medida en la página
EN_LA_PAGINA = dict(
    seg="seg",
    de="de",
    exacto="exacto",
    pegado="ok",
    dos="dos",
    ingenuo="aqui",
    tiempo_mediana="error",
    tiempo_90="error90",
)


def main():
    if len(sys.argv) != 2:
        sys.exit("uso: python3 para_la_pagina.py ../../../web")
    resultado = json.loads((AQUI / "resultado.json").read_text(encoding="utf8"))
    datos = {}
    for presa, medida in resultado.items():
        filas = [fila for fila in medida["tabla"] if 1 <= fila["seg"] <= 8]
        datos[presa] = dict(
            partidas=medida["partidas"],
            cazadas=medida["cazadas"],
            tabla=[{suyo: fila[dato] for dato, suyo in EN_LA_PAGINA.items()} for fila in filas],
        )
    texto = json.dumps(datos, ensure_ascii=False, separators=(",", ":"))
    salida = Path(sys.argv[1]) / "datos-anillo.js"
    salida.write_text(CABECERA + texto + ";\n", encoding="utf8")


if __name__ == "__main__":
    main()
