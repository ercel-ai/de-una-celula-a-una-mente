"""Prepara decide-grande.js, lo que carga la página: la red de los mundos grandes y su motor, en
base64. Antes hay que compilar el motor con compilag.sh.

    python3 exportag.py red.bin salida.js [medido.json] [peli.json]

medido.json: cuántas caza cada una, de datosg.py. peli.json: las salidas de la película, de
elige.mjs.
"""

import array
import base64
import json
import os
import struct
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
# Los tamaños de la red, como en ../cerebro.h y redg.h
D1 = 64
D2 = 32
DG = 64
DV = 64
CANALES = 16
N_DIST_G = 64
N_MEDIDAS = 32
MAX_CAZADORAS = 8
# Cuántos números tiene cada bloque de la red, en el orden de la struct RedG de redg.h
BLOQUES = [
    N_DIST_G * D1,  # tabla_terreno
    N_DIST_G * D1,  # tabla_presa
    3 * N_DIST_G * D1,  # tabla_cazadora
    3 * N_DIST_G * D1,  # tabla_carrera
    8 * D1,  # tabla_a_la_vez
    16 * D1,  # tabla_alcance
    64 * D1,  # tabla_forma
    20 * D1,  # tabla_dos_pasos
    32 * D1,  # tabla_lejania
    4 * D1,  # tabla_tipo
    (MAX_CAZADORAS + 1) * D1,  # tabla_cuantas
    16 * D1,  # tabla_sitios
    D1 * D2,  # W2
    D2,  # b2
    2 * D2 * DG,  # Wg, lo del resumen
    N_MEDIDAS * DG,  # Wg, lo de las medidas del conjunto
    4 * DG,  # bg
    D2 * D2,  # W3
    DG * D2,  # Ug
    D2,  # b3
    7 * D2 * DV,  # V1, lo del resumen y los cuerpos
    N_MEDIDAS * DV,  # V1, lo de las medidas del conjunto
    4 * DV,  # c1
    DV,  # V2
    16,  # c2 y relleno
    2 * D2 * CANALES,  # W_tiron
    4 * N_DIST_G * CANALES,  # tiron_destino
    16 * CANALES,  # tiron_relevo
    2 * N_DIST_G * CANALES,  # tiron_propio
    2 * D2,  # W_destino
    16,  # quieta
]
N_PESOS = sum(BLOQUES)
RELLENO = 14  # se descuentan al decir cuántos números tiene la red
MAYOR_ENTERO = 32767


def redondea(pesos):
    """Los pesos en enteros de 16 bits, peso = entero * escala, y la escala de cada bloque."""
    enteros = array.array("h")
    bloques = []  # [cuántos números, escala]
    desde = 0
    for n in BLOQUES:
        bloque = pesos[desde : desde + n]
        escala = float("%.6g" % (max(1e-9, max(abs(x) for x in bloque)) / MAYOR_ENTERO))
        bloques.append([n, escala])
        enteros.extend(max(-MAYOR_ENTERO, min(MAYOR_ENTERO, round(x / escala))) for x in bloque)
        desde += n
    return enteros, bloques


def lee_red(fichero):
    """Los pesos, y lo que va detrás en el fichero."""
    datos = open(fichero, "rb").read()
    return array.array("f", datos[: N_PESOS * 4]), datos[N_PESOS * 4 :]


def en_base64(datos):
    return base64.b64encode(datos).decode()


def main():
    pesos, cola = lee_red(sys.argv[1])
    _pasos, partidas, jugadas, _evaluaciones = struct.unpack("<qddd", cola[-32:])
    enteros, bloques = redondea(pesos)
    grande = dict(
        numeros=N_PESOS - RELLENO,
        partidas=round(partidas),
        jugadas=round(jugadas),
        bloques=bloques,
        b64=en_base64(enteros.tobytes()),
        wasm=en_base64(open(os.path.join(AQUI, "webg.wasm"), "rb").read()),
    )
    if len(sys.argv) > 3:
        grande["medido"] = json.load(open(sys.argv[3]))
    if len(sys.argv) > 4:
        grande["peli"] = json.load(open(sys.argv[4]))
    texto = (
        "// La red de los mundos grandes y su motor (entrenamiento/grande/webg.cpp),"
        " compilado a WebAssembly.\n"
        "const DECIDE_GRANDE="
        + json.dumps(grande, separators=(",", ":"), ensure_ascii=False)
        + ";\n"
    )
    with open(sys.argv[2], "w") as salida:
        salida.write(texto)
    print(N_PESOS, len(texto), "partidas", partidas)


if __name__ == "__main__":
    main()
