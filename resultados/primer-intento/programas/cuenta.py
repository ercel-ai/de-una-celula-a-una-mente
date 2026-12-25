"""Cuenta los votos de una prueba a ciegas por parejas, con su margen.

    python3 cuenta.py clave.json respuestas.json [salida.json]

clave.json, el que deja parejas.py: por casilla, en el orden de las hojas, q, qué se compara; i, el
comienzo; c, la cosa, e izq, quién va a la izquierda, A o B.

respuestas.json: una lista con lo que devolvió cada revisor. En h, sus hojas: h, el nombre (p07), y
filas, una letra por casilla: I, la izquierda; D, la derecha; E, iguales.

salida.json: cuenta, lo que se escribe en pantalla, y parejas, la clave con los votos de cada
casilla: 1, a la A; -1, a la B; 0, iguales.
"""

import json
import sys

import numpy as np

POR_HOJA = 18
SEMILLA = 2412
SORTEOS = 10000  # de las cosas, para los márgenes


def lee(ruta):
    with open(ruta, encoding="utf8") as fichero:
        return json.load(fichero)


def reparte_votos(clave, respuestas):
    """Por cada pareja de la clave, sus votos."""
    votos = [[] for _ in clave]
    for respuesta in respuestas:
        for hoja in respuesta["h"] or []:
            primera = int(hoja["h"][1:]) * POR_HOJA
            for casilla, letra in enumerate("".join(hoja["filas"]), primera):
                if casilla >= len(clave) or letra not in "IDE":
                    continue
                a_la_a = (letra == "I") == (clave[casilla]["izq"] == "A")
                votos[casilla].append(0 if letra == "E" else 1 if a_la_a else -1)
    return votos


def cuenta_grupo(parejas, azar):
    """Votos a cada una y parte de la A, sin contar los iguales, con su margen del 95 %: para él se
    sortean las cosas enteras."""
    cosas = sorted({pareja["c"] for pareja in parejas})
    por_cosa = {cosa: [] for cosa in cosas}
    for pareja in parejas:
        por_cosa[pareja["c"]] += pareja["votos"]
    a_favor = np.array([[suyos.count(1), suyos.count(-1)] for suyos in por_cosa.values()])
    sorteos = a_favor[azar.integers(0, len(cosas), (SORTEOS, len(cosas)))].sum(1)
    partes = 100 * sorteos[:, 0] / np.maximum(sorteos.sum(1), 1)
    ganador = [np.sign(sum(pareja["votos"])) for pareja in parejas]
    return dict(
        parejas=len(parejas),
        A=int(a_favor[:, 0].sum()),
        B=int(a_favor[:, 1].sum()),
        igual=sum(pareja["votos"].count(0) for pareja in parejas),
        parte_A=round(100 * a_favor[:, 0].sum() / a_favor.sum(), 1),
        margen=[round(float(extremo), 1) for extremo in np.percentile(partes, [2.5, 97.5])],
        mayoria=[ganador.count(1), ganador.count(-1), ganador.count(0)],
    )


def cuanto_coinciden(parejas):
    """De cada 100 veces que dos revisores ven la misma pareja, en cuántas votan lo mismo."""
    iguales = [
        voto == otro
        for pareja in parejas
        for a, voto in enumerate(pareja["votos"])
        for otro in pareja["votos"][:a]
    ]
    return round(100 * float(np.mean(iguales)), 1) if iguales else None


def cuenta(clave, respuestas):
    """Lo que va en salida.json."""
    votos = reparte_votos(clave, respuestas)
    parejas = [dict(pareja, votos=suyos) for pareja, suyos in zip(clave, votos)]
    azar = np.random.default_rng(SEMILLA)
    cuentas = {"votos por pareja": sorted({len(suyos) for suyos in votos})}
    for grupo in dict.fromkeys(pareja["q"] for pareja in clave):
        cuentas[grupo] = cuenta_grupo([p for p in parejas if p["q"] == grupo], azar)
    cuentas["coinciden"] = cuanto_coinciden(parejas)
    return dict(cuenta=cuentas, parejas=parejas)


if __name__ == "__main__":
    if len(sys.argv) not in (3, 4):
        raise SystemExit(__doc__)
    todo = cuenta(lee(sys.argv[1]), lee(sys.argv[2]))
    if len(sys.argv) == 4:
        with open(sys.argv[3], "w", encoding="utf8") as fichero:
            json.dump(todo, fichero)
    print(json.dumps(todo["cuenta"], ensure_ascii=False, indent=1))
