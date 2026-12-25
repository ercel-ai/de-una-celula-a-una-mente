"""Lo que sale del examen de las presas, emparejado por salidas.

    python3 cuentapresa.py medidas/p-*.csv ../medidas/x-*.csv

Los p-*.csv son los del examen; los x-*.csv, los de la presa de siempre, que ya estaban medidos. Con
examen.sh, p-*.csv y siempre-*.csv. Escribe a cuántas caza la red y a cuántas la regla, en uno y en dos
minutos; y de cada comparación, en cuántas salidas gana solo una y la prueba de los signos, contando
salidas y contando mundos. Lo guardado está en registros/cuenta.txt.

    python3 cuentapresa.py --sorteos medidas/p-*.csv ../medidas/x-*.csv

Las mismas comparaciones contando grupos de doce salidas, los del mismo número de mundo en las tres
semillas: el azar de una partida sale del número de su mundo y del suyo, no de la semilla, así que
las tres semillas colocan a las cazadoras con los mismos sorteos en mapas distintos. No estaba en el
criterio. Lo guardado está en registros/cuenta-sorteos.txt.
"""

import collections
import csv
import math
import sys

UN_MINUTO = 300  # en pasos de la presa: da cinco por segundo
# Cómo se llaman en los CSV las cazadoras y la presa de siempre. final-pagina.bin fue antes r/qg.bin
CAZADORAS = {
    "g:r/qg.bin:1200": "red",
    "g:final-pagina.bin:1200": "red",
    "regla:.6:8:256": "regla",
}
DE_SIEMPRE = ("g:r/qg.bin:400", "g:final-pagina.bin:400")
# Las tres primeras son las del criterio. N es la presa que practicó contra la red; R, contra la regla
COMPARACIONES = [
    (("red", "siempre"), ("red", "N")),
    (("regla", "siempre"), ("regla", "R")),
    (("red", "N"), ("regla", "R")),
    (("red", "siempre"), ("red", "R")),
    (("regla", "siempre"), ("regla", "N")),
    (("red", "N"), ("regla", "N")),
    (("regla", "N"), ("regla", "R")),
    (("red", "R"), ("regla", "R")),
    (("red", "siempre"), ("regla", "siempre")),
]

csv.field_size_limit(1 << 30)  # las trazas son largas


def que_presa(nombre):
    """N, R, «siempre» o, si no es ninguna de las tres, None."""
    if "presa-red" in nombre:
        return "N"
    if "presa-regla" in nombre:
        return "R"
    return "siempre" if nombre in DE_SIEMPRE else None


def lee(ficheros):
    """{(cazadoras, presa): {(semilla, mundo, partida): turnos}}. 0 turnos: se escapa."""
    examen = collections.defaultdict(dict)
    for fichero in ficheros:
        for fila in csv.DictReader(open(fichero)):
            pareja = CAZADORAS.get(fila["cazadoras"]), que_presa(fila["presa"])
            if None not in pareja:
                salida = tuple(int(fila[que]) for que in ("semilla", "mundo", "partida"))
                examen[pareja][salida] = int(fila["turnos"])
    return examen


def signos(una, otra):
    """La prueba de los signos: p de dos colas de que ganar 'una' veces y perder 'otra' sea azar."""
    n = una + otra
    cola = sum(math.comb(n, k) for k in range(min(una, otra) + 1)) / 2**n
    return min(1.0, 2 * cola)


def por_grupos(unas, otras, grupo):
    """En cuántos grupos de salidas caza más la primera y en cuántos la segunda."""
    ventaja = collections.Counter()
    for salida in unas.keys() & otras.keys():
        ventaja[grupo(salida)] += (unas[salida] > 0) - (otras[salida] > 0)
    return sum(v > 0 for v in ventaja.values()), sum(v < 0 for v in ventaja.values())


def main():
    ficheros = sys.argv[1:]
    con_sorteos = "--sorteos" in ficheros
    if con_sorteos:
        ficheros.remove("--sorteos")
    if not ficheros:
        sys.exit("uso: python3 cuentapresa.py [--sorteos] medidas/p-*.csv ../medidas/x-*.csv")
    examen = lee(ficheros)
    if not con_sorteos:
        for (cazadoras, presa), partidas in sorted(examen.items()):
            cazadas = [turnos for turnos in partidas.values() if turnos]
            segundos = sum(cazadas) / max(1, len(cazadas)) / 5
            print(
                f"{cazadoras:6s} contra {presa:8s} {len(cazadas)} de {len(partidas)}; en un minuto"
                f" {sum(turnos <= UN_MINUTO for turnos in cazadas)}; {segundos:.0f} s si la caza"
            )
    for a, b in COMPARACIONES:
        if a not in examen or b not in examen:
            continue
        quienes = f"{'/'.join(a)} frente a {'/'.join(b)}"
        unas, otras = examen[a], examen[b]
        if con_sorteos:
            mas, menos = por_grupos(unas, otras, lambda salida: salida[1])
            print(f"{quienes}: por sorteos, {mas} y {menos}, p {signos(mas, menos):.2g}")
            continue
        salidas = unas.keys() & otras.keys()
        solo_a = sum(unas[s] > 0 and not otras[s] for s in salidas)
        solo_b = sum(otras[s] > 0 and not unas[s] for s in salidas)
        p = signos(solo_a, solo_b)
        mas, menos = por_grupos(unas, otras, lambda salida: salida[:2])
        print(
            f"{quienes}, {len(salidas)} salidas: solo la primera {solo_a}, solo la segunda {solo_b},"
            f" p {p:.2g}{' EMPATE' if p > 0.01 else ''};"
            f" por mundos, {mas} y {menos}, p {signos(mas, menos):.2g}"
        )


if __name__ == "__main__":
    main()
