"""Prepara lo que carga la página: web/decide-pesos.js, con los pesos de la red, y
web/decide-motor.js, con el motor compilado y los trozos de código que se enseñan. Los binarios
van escritos en base64. Antes hay que compilar con compila.sh.

    python3 exporta.py pesos.bin [fotos...]

fotos: la red en momentos anteriores de su aprendizaje, por orden. Variable de entorno D2: el
tamaño de las capas 2 y 3, si no es 32.
"""

import array
import base64
import json
import os
import re
import struct
import sys
import textwrap

# Los tamaños de la red, como en cerebro.h
D1 = 64
D2 = int(os.environ.get("D2", "32"))
DG = 64
DV = 64
CANALES = 16
N_DIST = 32
# Cuántos números tiene cada bloque de la red, en el orden de la struct Red de cerebro.h
BLOQUES = [
    N_DIST * D1,  # tabla_terreno
    N_DIST * D1,  # tabla_presa
    3 * N_DIST * D1,  # tabla_cazadora
    3 * 64 * D1,  # tabla_carrera
    64 * D1,  # tabla_forma
    20 * D1,  # tabla_dos_pasos
    32 * D1,  # tabla_lejania
    3 * D1,  # tabla_tipo
    D1 * D2,  # W2
    D2,  # b2
    D2 * DG,  # Wg
    3 * DG,  # bg
    D2 * D2,  # W3
    DG * D2,  # Ug
    D2,  # b3
    4 * D2 * DV,  # V1
    3 * DV,  # c1
    DV,  # V2
    16,  # c2 y relleno
    2 * D2 * CANALES,  # W_tiron
    2 * N_DIST * CANALES,  # tiron_destino
    8 * CANALES,  # tiron_relevo
    N_DIST * CANALES,  # tiron_propio
    2 * D2,  # W_destino
    16,  # quieta
]
N_PESOS = sum(BLOQUES)
# Topes del código que se enseña, para que quepa en la página
MAX_LINEAS = 26
MAX_ANCHO = 84


def lee_red(fichero):
    """Los pesos, y las partidas y jugadas que llevaba su entrenamiento."""
    datos = open(fichero, "rb").read()
    pesos = array.array("f", datos[: N_PESOS * 4])
    _pasos, partidas, jugadas, _evaluaciones = struct.unpack("<qddd", datos[-32:])
    return pesos, partidas, jugadas


def empaqueta(fichero, bits):
    """La red con los números redondeados a enteros de 8 o 16 bits: peso = entero * escala."""
    pesos, partidas, jugadas = lee_red(fichero)
    mayor_entero = 127 if bits == 8 else 32767
    enteros = array.array("b" if bits == 8 else "h")
    bloques = []  # [cuántos números, escala]
    desde = 0
    for n in BLOQUES:
        bloque = pesos[desde : desde + n]
        escala = float("%.6g" % (max(1e-9, max(abs(x) for x in bloque)) / mayor_entero))
        bloques.append([n, escala])
        enteros.extend(max(-mayor_entero, min(mayor_entero, round(x / escala))) for x in bloque)
        desde += n
    return dict(
        partidas=round(partidas),
        jugadas=round(jugadas),
        bits=bits,
        bloques=bloques,
        b64=base64.b64encode(enteros.tobytes()).decode(),
    )


def en_base64(fichero):
    return base64.b64encode(open(fichero, "rb").read()).decode()


def codigo_marcado(fichero, nombre):
    """Lo que hay en una fuente entre las marcas //<ver nombre y //ver>, sin su sangría."""
    codigo = open(fichero).read()
    trozo = re.search(r"//<ver " + nombre + r"\n(.*?)\n\s*//ver>", codigo, re.S).group(1)
    trozo = textwrap.dedent(trozo)
    lineas = trozo.split("\n")
    ancho = max(map(len, lineas))
    assert len(lineas) <= MAX_LINEAS and ancho <= MAX_ANCHO, (
        nombre,
        len(lineas),
        ancho,
        max(lineas, key=len),
    )
    return trozo


def main():
    # la red que juega va la última, en 16 bits; las fotos, en 8
    fotos = [empaqueta(fichero, 8) for fichero in sys.argv[2:]]
    fotos.append(empaqueta(sys.argv[1], 16))
    with open("web/decide-pesos.js", "w") as salida:
        salida.write(
            "// Los números entrenados: cada foto es la red en un momento de su aprendizaje.\n"
            "const RED_DECIDE=" + json.dumps(dict(fotos=fotos), separators=(",", ":")) + ";\n"
        )
    print(N_PESOS, [(foto["partidas"], len(foto["b64"])) for foto in fotos])

    codigo = dict(
        busqueda=codigo_marcado("arbol.h", "busqueda"),
        red=codigo_marcado("cerebro.h", "red"),
    )
    with open("web/decide-motor.js", "w") as salida:
        salida.write(
            "// Motor (motor.cpp) compilado a WebAssembly.\n"
            'const DECIDE_MOTOR="' + en_base64("web/motor.wasm") + '";\n'
        )
        salida.write(
            "// Trozos literales de arbol.h y cerebro.h, los que se compilan.\n"
            "const DECIDE_CODIGO=" + json.dumps(codigo, ensure_ascii=False) + ";\n"
        )
        # el examen que se repite en el aparato de quien mira
        salida.write(
            "// El examen: generador de mundos, solución exacta, red y búsqueda"
            " (examen_web.cpp).\n"
            'const DECIDE_EXAMEN="' + en_base64("web/examen.wasm") + '";\n'
        )


main()
