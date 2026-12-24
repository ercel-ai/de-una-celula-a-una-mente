"""Compila el motor y lo mete en la pieza, junto con los trozos de red.h que se enseñan: así salen
del mismo fichero y en el mismo momento.

    python3 empaqueta.py

Lee, donde diga rutas.py, el motor (lo compila con compila.sh) y red.h. Deja motor.js con las
fuentes de la pieza: el motor en base64 y los trozos, y dice cuántas líneas tiene cada uno.
"""

import base64
import json
import re
import subprocess

from rutas import FUENTES, MOTOR

LINEAS, ANCHO = 26, 84  # lo que cabe en la página


def trozos_que_se_ensenan():
    """Lo que va en red.h entre //<<nombre y //>>, por su nombre."""
    with open(MOTOR + "red.h") as f:
        codigo = f.read()
    trozos = {}
    for nombre, trozo in re.findall(r"//<<(\w+)\n(.*?)//>>", codigo, re.S):
        trozos[nombre] = trozo.rstrip("\n")
        lineas = trozos[nombre].split("\n")
        ancho = max(map(len, lineas))
        assert len(lineas) <= LINEAS and ancho <= ANCHO, (nombre, len(lineas), ancho)
    return trozos


def empaqueta():
    compila = subprocess.run(["bash", "compila.sh"], cwd=MOTOR, capture_output=True, text=True)
    if "error" in compila.stderr:
        raise SystemExit(compila.stderr)
    trozos = trozos_que_se_ensenan()
    with open(MOTOR + "cuerpo.wasm", "rb") as f:
        motor = base64.b64encode(f.read()).decode()
    with open(FUENTES + "motor.js", "w") as f:
        f.write(
            "// El motor (física y red en C++) compilado para el navegador, y los dos trozos de "
            "red.h que se enseñan en la página.\n"
            f"const MOTOR_CUERPO='{motor}';\n"
            f"const CODIGO_CUERPO={json.dumps(trozos, ensure_ascii=False, indent=1)};\n"
        )
    print({nombre: len(trozo.split("\n")) for nombre, trozo in trozos.items()})


if __name__ == "__main__":
    empaqueta()
