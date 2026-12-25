"""Del examen de las presas a los datos de su pantalla, en «Los datos» de la obra.

    python3 datospresa.py examen carpeta_de_salida

examen: la carpeta que deja ../examen.sh; hacen falta las partidas enteras, con sus trazas. Si dos
ficheros traen la misma partida, tienen que decir lo mismo. Escribe dos ficheros:

datos-presa.js: cuánto aguantó cada presa en cada una de las 240 salidas, la tabla y los textos, que
están en textos.json.

datos-presa-partidas.js: las 960 partidas que se pueden ver, enteras: las dos cazadoras, cada una
contra la presa de siempre y contra la suya. Cada partida va así: las siete casillas de salida, las
seis cazadoras y la presa, en base 36 y dos letras cada una; y después un número por movimiento: 0,
quieta; de 1 a 6, a qué vecina. En cada vuelta la presa mueve tres veces y ellas, las seis, una: la
segunda de cada cuatro. Van dos números por letra. Quien las lee es «lee», en web/escenas.js.
"""

import csv
import glob
import json
import os
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(AQUI))
from cuentapresa import CAZADORAS, UN_MINUTO, que_presa

ANCHO = 30  # casillas de cada fila del mundo
CIFRAS = "0123456789abcdefghijklmnopqrstuvwxyz"
# 49 letras para los pares de números de 0 a 6 y otras siete para el último, si queda suelto
LETRAS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123"
# las seis vecinas, (columnas, filas): las filas impares van media casilla a la derecha
VECINAS_DE_IMPAR = [(1, 0), (1, -1), (0, -1), (-1, 0), (0, 1), (1, 1)]
VECINAS_DE_PAR = [(1, 0), (0, -1), (-1, -1), (-1, 0), (-1, 1), (0, 1)]
# en la pantalla, cada cazadora sale contra la presa de siempre y contra la que la estudió
PRESAS = {"red": {"siempre": "siempre", "suya": "N"}, "regla": {"siempre": "siempre", "suya": "R"}}


# ---------- leer el examen ----------
def anota(donde, clave, valor):
    """Apunta un dato, que si ya estaba tiene que ser el mismo."""
    if donde.setdefault(clave, valor) != valor:
        sys.exit(f"dos ficheros no dicen lo mismo de {clave}")


def lee_examen(carpeta):
    """{(cazadoras, presa, salida): turnos}, lo mismo con las partidas comprimidas, y las casillas de
    cada mundo. Una salida es (semilla, mundo, partida)."""
    turnos, partidas, mundos = {}, {}, {}
    for fichero in sorted(glob.glob(os.path.join(carpeta, "*.csv"))):
        filas = list(csv.DictReader(open(fichero)))
        for numero, mundo in json.load(open(fichero + ".mundos.json")).items():
            anota(mundos, (int(filas[0]["semilla"]), int(numero)), mundo[2])
        for fila in filas:
            cazadoras, presa = CAZADORAS.get(fila["cazadoras"]), que_presa(fila["presa"])
            if not cazadoras or not presa:
                continue
            salida = tuple(int(fila[que]) for que in ("semilla", "mundo", "partida"))
            anota(turnos, (cazadoras, presa, salida), int(fila["turnos"]))
            anota(partidas, (cazadoras, presa, salida), comprime(fila["traza"]))
    return turnos, partidas, mundos


# ---------- comprimir ----------
def en_dos_letras(casilla):
    return CIFRAS[casilla // 36] + CIFRAS[casilla % 36]


def movimiento(desde, hasta):
    """0 si no se mueve; si no, de 1 a 6, a qué vecina va."""
    if desde == hasta:
        return 0
    fila, columna = divmod(desde, ANCHO)
    otra_fila, otra_columna = divmod(hasta, ANCHO)
    vecinas = VECINAS_DE_IMPAR if fila % 2 else VECINAS_DE_PAR
    return vecinas.index((otra_columna - columna, otra_fila - fila)) + 1


def comprime(traza):
    """De las casillas de los siete cuerpos en cada momento, a dos movimientos por letra."""
    momentos = [[int(casilla) for casilla in momento.split(".")] for momento in traza.split()]
    presa = len(momentos[0]) - 1
    movimientos = []
    for k in range(1, len(momentos)):
        antes, ahora = momentos[k - 1], momentos[k]
        mueven = range(presa) if k % 4 == 2 else [presa]
        assert all(antes[i] == ahora[i] for i in range(presa + 1) if i not in mueven)
        movimientos += [movimiento(antes[i], ahora[i]) for i in mueven]
    letras = [en_dos_letras(casilla) for casilla in momentos[0]]
    for una, otra in zip(movimientos[::2], movimientos[1::2]):
        letras.append(LETRAS[una * 7 + otra])
    if len(movimientos) % 2:
        letras.append(LETRAS[49 + movimientos[-1]])
    return "".join(letras)


def en_hexadecimal(casillas):
    """Un mundo, de cuatro en cuatro casillas: 1, suelo; 0, hueco."""
    grupos = [casillas[i : i + 4].ljust(4, "0") for i in range(0, len(casillas), 4)]
    return "".join(f"{int(grupo, 2):x}" for grupo in grupos)


# ---------- escribir ----------
def escribe(carpeta, fichero, nombre, datos, que_es):
    ruta = os.path.join(carpeta, fichero)
    texto = json.dumps(datos, ensure_ascii=False, separators=(",", ":"))
    with open(ruta, "w", encoding="utf8") as salida:
        salida.write(
            f"// {que_es}. Lo escribe datospresa.py\n"
            f"(window.DATOS=window.DATOS||{{}}).decide.{nombre}={texto};\n"
        )
    print(ruta, os.path.getsize(ruta), "bytes")


def main():
    if len(sys.argv) != 3:
        sys.exit("uso: python3 datospresa.py examen carpeta_de_salida")
    examen, carpeta = sys.argv[1:]
    turnos, partidas, mundos = lee_examen(examen)
    orden = sorted({salida for _, _, salida in turnos})
    en_orden = lambda que, cazadoras, presa: [que[cazadoras, presa, salida] for salida in orden]

    datos = {"de": len(orden)}
    enteras = {}
    for cazadoras, suyas in PRESAS.items():
        datos[cazadoras] = {n: en_orden(turnos, cazadoras, p) for n, p in suyas.items()}
        enteras[cazadoras] = {n: en_orden(partidas, cazadoras, p) for n, p in suyas.items()}
    # un mundo por cada cuatro salidas: la página lo busca con el número de la salida entre cuatro
    assert all(salida[:2] == orden[i - i % 4][:2] for i, salida in enumerate(orden))
    enteras["mundos"] = [en_hexadecimal(mundos[salida[:2]]) for salida in orden[::4]]

    datos |= json.load(open(os.path.join(AQUI, "textos.json"), encoding="utf8"))
    # la tabla: quién caza, contra cada una de las tres presas, en dos minutos y en uno
    limites = [("red", None), ("regla", None), ("red", UN_MINUTO), ("regla", UN_MINUTO)]
    datos["tabla"] = [
        [como_se_llama]
        + [
            str(sum(0 < t <= (limite or t) for t in en_orden(turnos, cazadoras, presa)))
            for presa in ("siempre", "N", "R")
        ]
        for como_se_llama, (cazadoras, limite) in zip(datos["tabla"], limites)
    ]
    escribe(
        carpeta,
        "datos-presa.js",
        "presa",
        datos,
        "Una presa entrenada aparte, solo contra la red de «La que caza», y otra, solo contra"
        " nuestra mejor regla",
    )
    escribe(
        carpeta,
        "datos-presa-partidas.js",
        "presaPartidas",
        enteras,
        "Las 960 partidas de ese examen, enteras: dos cazadoras, dos presas y 240 salidas",
    )


if __name__ == "__main__":
    main()
