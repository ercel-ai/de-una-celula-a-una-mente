"""Cuenta los resultados: cuántos dibujos reconoce el juez de fotos y qué votaron los revisores.

    python3 cuenta.py                    vuelve a contarlo todo con lo guardado. Deja juez.json,
                                         aciertos.json, revisores.json y votos.json
    python3 cuenta.py --juez numpy       lo mismo, pero el juez vuelve a mirar los dibujos. Con
    python3 cuenta.py --juez pytorch     numpy basta un compilador de C; con pytorch, que es como
                                         se midió, hacen falta PyTorch y pinta.so (ver ORDENES.md)
    python3 cuenta.py junta              junta en terminados.json lo que dejaron nuestra.js y
                                         rival.py, pasa el juez y deja aciertos.json y juez.json
    python3 cuenta.py temperaturas nt0.json nt1.json nt2.json nt3.json
                                         lo que reconoce el juez de la nuestra a otras
                                         temperaturas. Deja nuestra_temperaturas.json

`junta` y `temperaturas` también admiten --juez; sin él, el juez es el de numpy.

terminados.json.gz: una lista con los 752 comienzos de la prueba. De cada uno, además de i, c, f,
es y n, que son como en comienzos.json:
    b         los puntos del comienzo, al tamaño de la página
    persona, nuestra1, nuestra48, suya1, suya62, suya48
              los puntos que añade cada quien: la persona que lo empezó, «La que dibuja» con un
              intento y con 48, y sketch-rnn con un intento a 0,1 de temperatura, con uno a 0,62 y
              con 48
    fin       si sketch-rnn dio por acabado el dibujo: suya1, suya62 y suya48
    ya        1 si «La que dibuja», con 48, dio por acabado el comienzo y no añadió nada

aciertos.json: por cada quien, en el orden de terminados.json, 1 si el juez reconoce la cosa que se
pedía. "nada" es el comienzo sin terminar.
"""

import argparse
import json
import math
import pickle
import sys

import numpy as np

from comun import RESPALDO, busca, guarda_json, importa, lee_json

QUIENES = ("nuestra1", "suya1", "suya62", "nuestra48", "suya48", "persona")
COMPARACIONES = (
    ("nuestra48", "suya48"),
    ("nuestra48", "suya1"),
    ("nuestra1", "suya1"),
    ("nuestra1", "suya62"),
    ("nuestra48", "persona"),
    ("suya48", "persona"),
)
SEMILLA = 2612
SORTEOS = 10000  # de las cosas, para los márgenes
ANCHO_GRANDE = 1024  # la memoria de las redes de Google de 4,3 millones de números

# ---------- el juez de fotos ----------


def carga_juez(cual="numpy"):
    """Una función que mira dibujos enteros y da, de cada uno, la probabilidad de las 256 cosas."""
    if cual == "numpy":
        juez_np = importa(RESPALDO / "juez_np.py")
        return lambda dibujos: juez_np.probabilidades(juez_np.fotos(dibujos))

    import torch

    if not (RESPALDO / "pinta.so").exists():
        raise SystemExit(f"Falta pinta.so en {RESPALDO}: cómo se compila está en ORDENES.md")
    sys.path.append(str(RESPALDO))
    argumentos, sys.argv = sys.argv, sys.argv[:1]  # juez.py mira los suyos al cargarse
    from juez import Juez, prob
    from raster import pintaf

    sys.argv = argumentos
    pesos = np.load(RESPALDO.parents[2] / "registros" / "juez" / "juez.npz")
    juez = Juez().to(memory_format=torch.channels_last)
    juez.load_state_dict({nombre: torch.from_numpy(pesos[nombre]) for nombre in pesos.files})
    torch.set_num_threads(4)

    def mira(dibujos):
        xy = np.array([punto[:2] for dibujo in dibujos for punto in dibujo], np.float32)
        empieza = np.array([bool(p[2]) for dibujo in dibujos for p in dibujo], np.uint8)
        cortes = np.cumsum([0] + [len(dibujo) for dibujo in dibujos])
        return prob(juez, pintaf(xy, empieza, cortes))

    return mira


def reconoce(juez, dibujos, cosas):
    """De cada dibujo, si lo que ve el juez es la cosa que se pedía."""
    return juez(dibujos).argmax(1) == np.asarray(cosas)


# ---------- la regla para elegir entre 48 intentos de sketch-rnn ----------

# Su nota: la suma de los logaritmos de la probabilidad que daba a cada paso, tal cual o repartida
# entre los pasos. Son uno más que los puntos que añade: el último es dar el dibujo por acabado
REGLAS = {
    "suma": lambda suma, puntos: suma,
    "media por punto": lambda suma, puntos: suma / (puntos + 1),
    "suma entre raíz": lambda suma, puntos: suma / math.sqrt(puntos + 1),
}


def escala_de_pagina(dibujo):
    """Por cuánto se multiplica un dibujo (de 0 a 255) para que su lado mayor mida 170, como en la
    página."""
    xy = np.array([punto[:2] for punto in dibujo])
    return 170 / max(np.ptp(xy[:, 0]), np.ptp(xy[:, 1]), 1)


def pintado(puntos):
    """El largo de lo pintado, sin los saltos entre trazos."""
    return sum(
        math.hypot(punto[0] - anterior[0], punto[1] - anterior[1])
        for anterior, punto in zip(puntos, puntos[1:])
        if not punto[2]
    )


def elige(comienzo, intentos, regla):
    """El número del intento de sketch-rnn con mejor nota, entre los que da por acabados y añaden
    algo. Añadir algo es pintar lo mismo que le pide la página a «La que dibuja». Si no hay
    ninguno, el de mejor nota de todos."""
    empezado = comienzo["d"][: comienzo["k"]]
    escala = escala_de_pagina(comienzo["d"])
    minimo = min(150, max(30, 190 - 0.4 * pintado(empezado) * escala)) * 0.3
    nota = REGLAS[regla]

    def orden(numero):
        intento = intentos[numero]
        anade = pintado(empezado[-1:] + intento["p"]) * escala
        return intento["fin"] and anade > minimo, nota(intento["s"], len(intento["p"]))

    return max(range(len(intentos)), key=orden)


# ---------- lo que reconoce el juez ----------


def a_la_pagina(dibujo):
    """Una función que lleva los puntos de `dibujo`, y los que se le añadan, de sus medidas (0 a
    255) a las de la página: centrado en 128 y con 170 de lado mayor."""
    xy = np.array([punto[:2] for punto in dibujo])
    escala = escala_de_pagina(dibujo)
    margen_x = 6 + 0.5 * (244 - np.ptp(xy[:, 0]) * escala)
    margen_y = 6 + 0.5 * (244 - np.ptp(xy[:, 1]) * escala)
    min_x, min_y = xy.min(0)

    def lleva(puntos):
        return [
            [
                round((x - min_x) * escala + margen_x, 2),
                round((y - min_y) * escala + margen_y, 2),
                int(empieza),
            ]
            for x, y, empieza in puntos
        ]

    return lleva


def lee_pickle(nombre):
    with open(busca(nombre), "rb") as fichero:
        return pickle.load(fichero)


def junta():
    """terminados.json, con nu0.json a nu3.json (nuestra.js) y pr_1.pkl y pr_48.pkl (rival.py)."""
    ajustes = lee_json("ajustes.json")
    nuestros = {x["i"]: x for parte in range(4) for x in lee_json(f"nu{parte}.json")}
    con_1, con_48 = lee_pickle("pr_1.pkl"), lee_pickle("pr_48.pkl")
    mejor_temperatura = con_1["temps"].index(ajustes["temp1"])
    temperatura_pagina = con_1["temps"].index(0.62)
    terminados = []
    for comienzo in lee_json("comienzos.json")["prueba"]:
        i = comienzo["i"]
        nuestro = nuestros[i]
        lleva = a_la_pagina(comienzo["d"])
        # las dos parten del mismo comienzo, y al mismo tamaño
        for suyo, propio in zip(lleva(comienzo["d"][: comienzo["k"]]), nuestro["b"]):
            assert max(abs(a - b) for a, b in zip(suyo, propio)) < 0.02
        suya1 = con_1["res"][i][mejor_temperatura][0]
        suya62 = con_1["res"][i][temperatura_pagina][0]
        intentos = con_48["res"][i][0]
        suya48 = intentos[elige(comienzo, intentos, ajustes["regla"])]
        terminados.append(
            dict(
                i=i,
                c=comienzo["c"],
                n=comienzo["n"],
                f=comienzo["f"],
                es=comienzo["es"],
                b=nuestro["b"],
                persona=nuestro["persona"],
                nuestra1=nuestro["n1"]["p"],
                nuestra48=nuestro["n48"]["p"],
                suya1=lleva(suya1["p"]),
                suya62=lleva(suya62["p"]),
                suya48=lleva(suya48["p"]),
                fin=[suya1["fin"], suya62["fin"], suya48["fin"]],
                ya=nuestro["n48"]["ya"],
            )
        )
    return terminados


def pasa_el_juez(terminados, cual):
    """aciertos.json."""
    juez = carga_juez(cual)
    cosas = [t["c"] for t in terminados]
    aciertos = {q: reconoce(juez, [t["b"] + t[q] for t in terminados], cosas) for q in QUIENES}
    aciertos["nada"] = reconoce(juez, [t["b"] for t in terminados], cosas)
    return {quien: [int(acierto) for acierto in lista] for quien, lista in aciertos.items()}


def cuenta_juez(terminados, aciertos):
    """juez.json: de cada quien, cuántos se reconocen y cuántos son de cada 100. Y las
    diferencias, de cada 100, con su margen del 95 %: para él se sortean las cosas enteras, con sus
    ocho dibujos."""
    ajustes = lee_json("ajustes.json")
    redes = lee_json(ajustes["redes"])
    aciertos = {quien: np.array(lista, bool) for quien, lista in aciertos.items()}
    cosa_de = np.array([t["c"] for t in terminados])
    cosas = sorted(set(cosa_de.tolist()))
    azar = np.random.default_rng(SEMILLA)

    def media_y_margen(diferencia, cosas=cosas):
        """La media y los dos extremos del margen, de cada 100."""
        medias = np.array([diferencia[cosa_de == cosa].mean() for cosa in cosas])
        sorteos = medias[azar.integers(0, len(cosas), (SORTEOS, len(cosas)))].mean(1)
        extremos = np.percentile(sorteos, [2.5, 97.5])
        return [round(100 * float(v), 1) for v in (medias.mean(), *extremos)]

    cuenta = dict(
        casos=len(terminados),
        cosas=len(cosas),
        reconoce={
            quien: [int(lista.sum()), round(100 * float(lista.mean()), 1)]
            for quien, lista in aciertos.items()
        },
        diferencias={
            f"{una} menos {otra}": media_y_margen(aciertos[una].astype(float) - aciertos[otra])
            for una, otra in COMPARACIONES
        },
        ajustes=ajustes,
        sin_acabar={
            quien: sum(not t["fin"][k] for t in terminados)
            for k, quien in enumerate(("suya1", "suya62", "suya48"))
        },
        comienzo_dado_por_acabado=sum(t["ya"] for t in terminados),
    )
    con_grande = np.array([redes[t["f"]]["n"] == ANCHO_GRANDE for t in terminados])
    cuenta["donde la suya es de 4,3 millones"] = (
        {quien: round(100 * float(aciertos[quien][con_grande].mean()), 1) for quien in QUIENES}
        if 0 < con_grande.sum() < len(terminados)
        else None
    )
    cosas_con_grande = sorted(set(cosa_de[con_grande].tolist()))
    cuenta["y ahí, la diferencia"] = {
        f"{una} menos {otra}": media_y_margen(
            aciertos[una].astype(float) - aciertos[otra], cosas_con_grande
        )
        for una, otra in COMPARACIONES[:2]
        if cosas_con_grande
    }
    return cuenta


def cuenta_temperaturas(ficheros, cual):
    """[temperatura, con un intento, con 48] de lo que reconoce el juez en los comienzos de ajuste,
    de cada 100. Con uno, la media de cuatro."""
    casos = [caso for fichero in ficheros for caso in lee_json(fichero)]
    juez = carga_juez(cual)
    cuenta = []
    for k, temperatura in enumerate(casos[0]["temperaturas"]):
        sueltos = [caso["b"] + puntos for caso in casos for puntos in caso["uno"][k]]
        cosas = [caso["c"] for caso in casos for _ in caso["uno"][k]]
        con_1 = reconoce(juez, sueltos, cosas).mean()
        con_48 = reconoce(
            juez, [caso["b"] + caso["n48"][k] for caso in casos], [caso["c"] for caso in casos]
        ).mean()
        cuenta.append([temperatura, round(100 * float(con_1), 1), round(100 * float(con_48), 1)])
    return cuenta


# ---------- los votos de los revisores ----------

# Las hojas de hojas.py: cuántas casillas por fila y cuántas en total
FILA_PAREJAS, HOJA_PAREJAS = 3, 18
FILA_NOTAS, HOJA_NOTAS = 8, 64
GRUPOS_PAREJAS = ("48", "1", "48 contra 1")


def reparte_votos():
    """votos.json: las claves de las hojas con lo que dijeron los revisores en cada casilla.

    respuestas.json es una lista con lo que devolvió cada revisor: t, "p" si vio parejas y "v" si
    puso notas; r, su número; h, sus hojas: h, el nombre (p07), y filas, una letra o cifra por
    casilla. Voto de una pareja: 1, a la nuestra; -1, a la suya; 0, iguales."""
    respuestas = lee_json("respuestas.json")
    parejas = [dict(clave, votos=[]) for clave in lee_json("claves/parejas.json")]
    notas = [dict(clave, notas=[]) for clave in lee_json("claves/notas.json")]
    for respuesta in respuestas:
        for hoja in respuesta["h"] or []:
            numero = int(hoja["h"][1:])
            for j, letra in enumerate("".join(hoja["filas"])):
                if respuesta["t"] == "p":
                    casilla = numero * HOJA_PAREJAS + j
                    if casilla < len(parejas) and letra in "IDE":
                        pareja = parejas[casilla]
                        a_la_nuestra = (letra == "I") == (pareja["izq"] == "nuestra")
                        pareja["votos"].append(0 if letra == "E" else 1 if a_la_nuestra else -1)
                else:
                    casilla = numero * HOJA_NOTAS + j
                    if casilla < len(notas):
                        notas[casilla]["notas"].append(int(letra))
    return dict(parejas=parejas, notas=notas)


def cuenta_parejas(parejas, azar):
    """Votos a cada una y parte de la nuestra, sin contar los iguales, con su margen del 95 %."""
    cosas = sorted({pareja["c"] for pareja in parejas})
    por_cosa = {cosa: [v for p in parejas if p["c"] == cosa for v in p["votos"]] for cosa in cosas}
    votos = np.array([[por_cosa[cosa].count(1), por_cosa[cosa].count(-1)] for cosa in cosas])
    sorteos = votos[azar.integers(0, len(cosas), (SORTEOS, len(cosas)))].sum(1)
    partes = 100 * sorteos[:, 0] / sorteos.sum(1)
    ganador = [np.sign(sum(pareja["votos"])) for pareja in parejas]
    return dict(
        parejas=len(parejas),
        nuestra=int(votos[:, 0].sum()),
        suya=int(votos[:, 1].sum()),
        igual=sum(pareja["votos"].count(0) for pareja in parejas),
        parte=round(100 * votos[:, 0].sum() / votos.sum(), 1),
        margen=[round(float(v), 1) for v in np.percentile(partes, [2.5, 97.5])],
        mayoria=[ganador.count(1), ganador.count(-1), ganador.count(0)],
    )


def cuenta_notas(notas):
    """Flojos, las notas de 0 o 1; rotos, las de 0. De cada 100."""
    notas = np.array(notas)
    return dict(
        notas=len(notas),
        media=round(float(np.mean(notas)), 2),
        flojos=round(100 * float(np.mean(notas < 2)), 1),
        rotos=round(100 * float(np.mean(notas == 0)), 1),
    )


def cuenta_revisores(votos):
    """revisores.json."""
    parejas, dibujos = votos["parejas"], votos["notas"]
    azar = np.random.default_rng(SEMILLA)
    cuenta = {
        "votos por pareja": sorted({len(pareja["votos"]) for pareja in parejas}),
        "notas por dibujo": sorted({len(dibujo["notas"]) for dibujo in dibujos}),
    }
    for grupo in GRUPOS_PAREJAS:
        cuenta[f"parejas {grupo}"] = cuenta_parejas([p for p in parejas if p["q"] == grupo], azar)
    cuenta["notas"] = {
        quien: cuenta_notas([nota for d in dibujos if d["q"] == quien for nota in d["notas"]])
        for quien in ("nuestra48", "suya48", "nuestra1", "suya1", "persona")
    }
    # de cada 100 veces que dos revisores ven la misma pareja, en cuántas votan lo mismo
    coinciden = [
        pareja["votos"][a] == pareja["votos"][b]
        for pareja in parejas
        for a in range(len(pareja["votos"]))
        for b in range(a)
    ]
    cuenta["coinciden"] = round(100 * float(np.mean(coinciden)), 1)
    return cuenta


# ---------- lo que se cuenta sin dejar fichero ----------

# Sobre 255: por debajo, dos dibujos de vistos.json se dan por el mismo. No quedó apuntado con qué
# límite se contó; con este salen los 468 que se publicaron
DISTANCIA_MISMO = 1.5
TRAZOS_SEGUROS = 3  # con menos trazos, dos dibujos distintos pueden parecerse por casualidad


def di_redes():
    """Cuántas redes de Google hay de cada versión y cuántos números suman."""
    redes = lee_json(lee_json("ajustes.json")["redes"]).values()
    versiones = [red["version"] for red in redes]
    reparto = ", ".join(f"{versiones.count(v)} de {v}" for v in sorted(set(versiones)))
    total = sum(red["numeros"] for red in redes)
    print(f"\nLas de sketch-rnn: {len(redes)} redes ({reparto}), {total} números en total.")


def di_vistos(terminados, aciertos):
    """Cuántos de los dibujos de la prueba publicó Google para entrenar a sketch-rnn, y si se le
    nota."""
    vistos = lee_json("vistos.json")["r"]  # número del dibujo: [distancia, parte]
    publicado = []
    for terminado in terminados:
        distancia, parte = vistos[str(terminado["i"])]
        trazos = sum(punto[2] for punto in terminado["b"] + terminado["persona"])
        publicado.append(
            distancia < DISTANCIA_MISMO and parte == "train" and trazos >= TRAZOS_SEGUROS
        )
    publicado = np.array(publicado)
    suya = np.array(aciertos["suya1"])
    print(
        f"Seguro que publicados para entrenarla: {publicado.sum()} de {len(publicado)}. "
        f"A un intento, sketch-rnn acierta {100 * suya[publicado].mean():.1f} de cada 100 de esos "
        f"y {100 * suya[~publicado].mean():.1f} de los demás."
    )


# ---------- las órdenes ----------


def guarda_y_di(nombre, cuenta):
    guarda_json(nombre, cuenta, indent=1)
    print(json.dumps(cuenta, ensure_ascii=False, indent=1))


def cuenta_todo(cual_juez):
    """Lo que hace el programa sin más: todo, desde lo guardado."""
    if not cual_juez:
        print(f"Los aciertos del juez se leen de {busca('aciertos.json')}")
    terminados = lee_json("terminados.json")
    aciertos = pasa_el_juez(terminados, cual_juez) if cual_juez else lee_json("aciertos.json")
    votos = reparte_votos()
    guarda_json("aciertos.json", aciertos)
    guarda_json("votos.json", votos)
    guarda_y_di("juez.json", cuenta_juez(terminados, aciertos))
    guarda_y_di("revisores.json", cuenta_revisores(votos))
    di_redes()
    di_vistos(terminados, aciertos)


def main():
    ordenes = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    ordenes.add_argument("que", nargs="?", choices=("junta", "temperaturas"))
    ordenes.add_argument("ficheros", nargs="*")
    ordenes.add_argument("--juez", choices=("numpy", "pytorch"))
    pide = ordenes.parse_args()
    if pide.que == "junta":
        terminados = junta()
        guarda_json("terminados.json", terminados)
        aciertos = pasa_el_juez(terminados, pide.juez or "numpy")
        guarda_json("aciertos.json", aciertos)
        guarda_y_di("juez.json", cuenta_juez(terminados, aciertos))
    elif pide.que == "temperaturas":
        cuenta = cuenta_temperaturas(pide.ficheros, pide.juez or "numpy")
        guarda_json("nuestra_temperaturas.json", cuenta)
        print(json.dumps(cuenta))
    else:
        cuenta_todo(pide.juez)


if __name__ == "__main__":
    main()
