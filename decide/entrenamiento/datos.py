"""Junta las medidas de medidas/*/*.csv en datos.js, el fichero del que salen los textos y las
cifras de la página. Nada se escribe a mano salvo los textos: las cifras de las medidas salen de
los ficheros. Las del entrenamiento (partidas y minutos) están copiadas de registros/linaje.txt y
de los registros.

    python3 datos.py

Escribe también medidas/medido.json, las cifras sueltas que usa la animación. En la carpeta de
trabajo, donde están datos/ y web/, lee de datos/, escribe en web/datos.js y pone esas mismas
cifras en web/decide.js.
"""

import collections
import csv
import glob
import gzip
import json
import os
import re

# en la carpeta de trabajo, datos/ y web/; en la que se entrega, medidas/ y al lado
EN_TRABAJO = os.path.isdir("datos")
MEDIDAS = "datos" if EN_TRABAJO else "medidas"
SALIDA = "web/datos.js" if EN_TRABAJO else "datos.js"
TURNO = 0.2  # segundos

# Configuraciones: quién lleva a las cazadoras, como lo escribe medir.cpp en los CSV
RED = "s2.bin:1200"  # la red publicada, imaginando 1.200 futuros
RED_SOLA = "s2.bin:0"  # la misma sin imaginar: cada cuerpo elige por su cuenta
RED_UN_PASO = "uno:pesos.bin"  # valora cada jugada de las tres a la vez, un solo movimiento
RED_REPITE = "s2.bin:1200:repite"  # sin la regla de no repetir situación
AL_AZAR = "r/foto-0:1200"  # una red sin entrenar, imaginando lo mismo
DIRECTAS = "directas"  # sin red: las tres, por el camino más corto
MANO = "mano:1200:1:1"  # la búsqueda con un valor escrito a mano (mano.h) en vez de la red
CIEGAS = "mano:1200:0:0"  # la búsqueda sin nada que la guíe


# ---------- leer las medidas ----------
# Una partida se nombra con su clave: (semilla, mundo, número de partida)
def nombre(config):
    """El nombre de siempre de una configuración. Se puede medir con los de la carpeta entregada:
    pesos.bin es s2.bin y registros/fotos/foto-N, r/foto-N."""
    red, *opciones = config.split(":")
    fichero = os.path.basename(red)
    if fichero == "pesos.bin":
        red = "s2.bin"
    elif fichero.startswith("foto-"):
        red = "r/" + fichero
    elif red.startswith("registros/"):
        red = fichero
    return ":".join([red] + opciones)


def lee_partidas(carpeta):
    """{configuración: {clave: (turnos que tarda en cazarla o 0, los que bastaban)}}"""
    partidas = collections.defaultdict(dict)
    for fichero in sorted(glob.glob(f"{MEDIDAS}/{carpeta}/*-partidas.csv")):
        for fila in csv.DictReader(open(fichero)):
            clave = (int(fila["semilla"]), int(fila["mundo"]), int(fila["partida"]))
            partidas[nombre(fila["config"])][clave] = (int(fila["turnos"]), int(fila["minimo"]))
    return partidas


def lee_mundos(carpeta):
    """{(semilla, mundo): fila del CSV}"""
    return {
        (int(fila["semilla"]), int(fila["mundo"])): fila
        for fichero in sorted(glob.glob(f"{MEDIDAS}/{carpeta}/*-mundos.csv"))
        for fila in csv.DictReader(open(fichero))
    }


def lee_calculos(carpeta, config):
    """Turnos que calcula que faltan y turnos que faltan de verdad, en situaciones sueltas."""
    return [
        (float(fila["calcula"]), int(fila["real"]))
        for fichero in sorted(glob.glob(f"{MEDIDAS}/{carpeta}/*-calculo.csv"))
        for fila in csv.DictReader(open(fichero))
        if nombre(fila["config"]) == config
    ]


def lee_traza(carpeta, clave, config):
    """Dónde estaban los cuatro en cada paso de una partida: [(celda, celda, celda, presa)...]"""
    semilla, mundo, partida = clave
    fichero = f"{MEDIDAS}/{carpeta}/{semilla}-trazas.txt"
    if os.path.exists(fichero):
        lineas = open(fichero)
    else:
        lineas = gzip.open(fichero + ".gz", "rt")
    for linea in lineas:
        campos = linea.split(" ")
        if campos[:2] == [str(mundo), str(partida)] and nombre(campos[2]) == config:
            return [tuple(map(int, paso.split("."))) for paso in campos[3:] if paso.strip()]


def lee_dichos():
    """{clave: turnos que la red calcula que va a tardar, dicho antes de empezar}"""
    return {
        (int(fila["semilla"]), int(fila["mundo"]), int(fila["partida"])): float(fila["dice"])
        for fichero in glob.glob(f"{MEDIDAS}/dice/*.csv")
        for fila in csv.DictReader(open(fichero))
    }


# ---------- contar ----------
def completa(partidas, config, n=480):
    """¿Están todas las partidas de esa configuración?"""
    return config in partidas and len(partidas[config]) == n


def ganadas(partidas, config):
    return sum(1 for turnos, _ in partidas[config].values() if turnos)


def media(partidas, config):
    """Segundos que tarda en cazarla, de media en las que gana."""
    total = sum(turnos for turnos, _ in partidas[config].values())
    return round(total * TURNO / max(1, ganadas(partidas, config)), 1)


def en_las_que_ganan_las_dos(unas, otras):
    """Cuántas partidas ganan las dos configuraciones, y los segundos de media de cada una en
    ellas."""
    comunes = [clave for clave in CLAVES if unas[clave][0] and otras[clave][0]]
    return (
        len(comunes),
        segundos(sum(unas[clave][0] for clave in comunes) / len(comunes)),
        segundos(sum(otras[clave][0] for clave in comunes) / len(comunes)),
    )


# ---------- escribir números ----------
def segundos(turnos):
    return round(turnos * TURNO, 1) if turnos else None


def con_puntos(n):
    """12345 -> 12.345"""
    return f"{n:,}".replace(",", ".")


def con_coma(x):
    """12.345 -> 12,3"""
    return f"{x:.1f}".replace(".", ",")


def lista(cosas):
    """[1, 2, 3] -> 1, 2 y 3"""
    return ", ".join(map(str, cosas[:-1])) + " y " + str(cosas[-1])


def en_letras(pasos):
    """Una traza en ocho letras por paso: dos por cuerpo, su celda en base 36."""
    cifras = "0123456789abcdefghijklmnopqrstuvwxyz"
    return "".join(cifras[celda // 36] + cifras[celda % 36] for paso in pasos for celda in paso)


# ---------- las medidas ----------
EXAMEN = lee_partidas("examen")
# Si falta algo del examen, se usan las medidas sueltas que haya en la carpeta de medidas
ES_EXAMEN = all(
    completa(EXAMEN, config)
    for config in (RED, RED_SOLA, "s2.bin:10", "s2.bin:50", "s2.bin:200", DIRECTAS)
)
CARPETA_EXAMEN = "examen" if ES_EXAMEN else ""
if not ES_EXAMEN:
    EXAMEN = lee_partidas("")
MUNDOS = lee_mundos(CARPETA_EXAMEN)
CLAVES = sorted(EXAMEN[RED])
N = len(CLAVES)
PARTES = lee_partidas("b")  # el examen, quitando una parte o cambiándola
CURVA = lee_partidas("c")  # redes a medio entrenar, en una de las tres semillas
MUCHOS = lee_partidas("d")  # imaginando 5.000 futuros
ANTES_DE_AFINAR = lee_partidas("e")  # r6, las otras dos semillas
SEGUIR = lee_partidas("f")  # los intentos de seguir entrenando la red entera
A_MANO = lee_partidas("mano")
UN_PASO = lee_partidas("unpaso")  # reglas y red sin búsqueda, mirando un solo movimiento
SIN_GUIA = lee_partidas("ciegas")
PAGINA = lee_partidas("pagina")  # lo que corre en el navegador
SIN_FMA = lee_partidas("sinfma")  # el mismo programa sin instrucciones FMA
OTRO_PROCESADOR = lee_partidas("otroprocesador")
OTROS_MUNDOS = lee_partidas("otrosmundos")
SIN_TERRENO_CORTA = lee_partidas("sinterreno")  # una red sin ese dato, que se entrenó menos
# Siete redes desde cero en el mismo examen: con el terreno calculado y sin él. La primera de cada
# lista es la de siempre (la publicada; la que dio sus mismos pasos)
CON_TERRENO = [
    ("s2.bin", EXAMEN),
    ("nueva.bin", lee_partidas("repite")),
    ("con2.bin", lee_partidas("repite-2")),
    ("con3.bin", lee_partidas("repite-3")),
]
SIN_TERRENO = [
    ("sin-terreno-igual.bin", lee_partidas("sinterreno-igual")),
    ("sin2.bin", lee_partidas("sinterreno-otra")),
    ("sin3.bin", lee_partidas("sinterreno-otra2")),
]

# ---------- lo que sale de ellas y se usa en varios sitios ----------
GANA = ganadas(EXAMEN, RED)
GANA_SOLA = ganadas(EXAMEN, RED_SOLA)
GANAN_DIRECTAS = ganadas(EXAMEN, DIRECTAS)
# segundos que tardarían unas cazadoras perfectas
MINIMO = round(sum(EXAMEN[RED][clave][1] for clave in CLAVES) * TURNO / N, 1)
PERDIDAS = [clave for clave in CLAVES if not EXAMEN[RED][clave][0]]


def elige_regla():
    """La mejor regla a mano sin búsqueda: entre todas las jugadas de las tres, la que menos
    terreno le deja a la presa (mueve_a_un_paso() en medir.cpp). El peso que lleva se elige en otros
    mundos: la que más gana y, si empatan, la que menos tarda. None si no está o no se ha
    examinado."""
    ajuste = {**lee_partidas("ajuste"), **lee_partidas("ajuste2")}
    if not ajuste:
        return None
    # (partidas que gana, menos los turnos que tarda en total; 300 si no la caza)
    puntos = {
        config: (
            sum(1 for turnos, _ in partidas.values() if turnos),
            -sum(turnos or 300 for turnos, _ in partidas.values()),
        )
        for config, partidas in ajuste.items()
        if len(partidas) == 320
    }
    regla = max(puntos, key=puntos.get) if puntos else None
    print(
        "ajuste",
        {config: gana for config, (gana, _) in puntos.items()},
        regla,
        "| examen",
        {config: (ganadas(UN_PASO, config), len(UN_PASO[config])) for config in UN_PASO},
    )
    return regla if regla and completa(UN_PASO, regla) else None


def compara_siete():
    """Qué hacen las siete redes; None si falta alguna."""
    todas = CON_TERRENO + SIN_TERRENO
    if not all(completa(en, red + futuros) for red, en in todas for futuros in (":1200", ":0")):
        return None
    siete = {
        grupo: {
            "imaginando": [ganadas(en, red + ":1200") for red, en in redes],
            "sola": [ganadas(en, red + ":0") for red, en in redes],
            "segundos": [media(en, red + ":1200") for red, en in redes],
        }
        for grupo, redes in (("con", CON_TERRENO), ("sin", SIN_TERRENO))
    }
    assert siete["con"]["imaginando"][0] == GANA
    return siete


def errores_al_calcular():
    """Cuánto falla, en segundos, al calcular cuánto falta para cazarla."""
    casos = lee_calculos(CARPETA_EXAMEN, RED)
    errores = sorted(abs(calcula - real) * TURNO for calcula, real in casos)
    # con qué comparar ese error: lo que fallaría quien dijera siempre lo mismo (la mediana), sin
    # mirar nada
    mediana = sorted(real for _, real in casos)[len(casos) // 2]
    return {
        "casos": casos,
        "errores": errores,
        "medio": sum(errores) / len(errores),
        "mediana": mediana,
        "diciendo_siempre": sum(abs(mediana - real) for _, real in casos) / len(casos) * TURNO,
        "de_mas": sum(calcula - real for calcula, real in casos) / len(casos) * TURNO,
    }


REGLA = elige_regla()
SIETE = compara_siete()
CALCULO = errores_al_calcular()
HAY_UN_PASO = completa(UN_PASO, RED_UN_PASO)


# ---------- las partes de datos.js ----------
def cifras(cuadro):
    """Las tres que cuentan el trabajo."""
    tres = [
        {
            "v": f"{GANA} de {N}",
            "que": "partidas ganadas a una presa que juega perfecto",
        },
        {
            "v": f"{GANA_SOLA} de {N}",
            "que": "las que gana la misma red si no imagina antes de moverse",
        },
        {
            "v": "34 minutos",
            "que": "de entrenamiento, en cuatro núcleos y sin tarjeta gráfica",
        },
    ]
    if cuadro:
        tres[2] = {
            "v": f"{ganadas(UN_PASO, REGLA)} de {N}",
            "que": "las que gana una regla escrita a mano, sin red",
        }
    return tres


def aprendio():
    mundos = []
    for linea in open(MEDIDAS + "/mundos-muestra.txt"):
        ancho, alto, casillas = linea.split()
        mundos.append(dict(ancho=int(ancho), alto=int(alto), casillas=casillas))
    return {
        "texto": "Nadie le enseñó una jugada. Empezó con números al azar y jugó 41.422 partidas"
        " contra sí misma, moviendo ella a los tres cuerpos y también a la presa, en mundos"
        " generados al azar. De cada situación aprende dos cosas: qué jugada prefirió después de"
        " imaginar y cuánto faltaba, según lo que calculó y cómo acabó la partida.",
        "muestra": {
            "tipo": "mundos",
            "que": "Doce mundos del generador con el que se entrenó. Rejilla de hexágonos: las"
            " filas impares van medio sitio a la derecha. 1 es suelo y 0, hueco.",
            "mundos": mundos,
        },
    }


def curva():
    """La misma prueba a la red en distintos momentos de su entrenamiento."""
    # la red y las partidas que llevaba jugadas
    hitos = [
        ("r/foto-300", 535),
        ("r/foto-949", 977),
        ("r/foto-1687", 1713),
        ("r/foto-3000", 3034),
        ("r/foto-5335", 5352),
        ("r/foto-9487", 9518),
        ("r/foto-16870", 17335),
        ("r6.bin", 20435),
        ("s1.bin", 30155),
    ]
    if not all(completa(CURVA, red + ":1200", 160) for red, _ in hitos):
        return None
    claves = [clave for clave in CLAVES if clave[0] == 424201]

    def gana_en_esas(partidas):
        return sum(1 for clave in claves if partidas[clave][0])

    gana = [ganadas(CURVA, red + ":1200") for red, _ in hitos]
    return [
        {
            "x": [0] + [jugadas for _, jugadas in hitos] + [41422],
            "y": [gana_en_esas(PARTES[AL_AZAR])] + gana + [gana_en_esas(EXAMEN[RED])],
            "ejex": "partidas jugadas contra sí misma",
            "ejey": "partidas ganadas de 160",
            "marcas": [
                {"x": 20435, "t": "desde aquí afina solo cómo elige"},
                {"x": 30155, "t": "y desde aquí, también cómo calcula el tiempo"},
            ],
            "nota": "Copias guardadas durante el entrenamiento, examinadas todas en las mismas 160"
            " partidas contra la presa perfecta, con 1.200 futuros. El punto 0 es otra red al"
            " azar: la de partida no se guardó. Desde las 17.335 partidas este examen ya no"
            " distingue cuál es mejor.",
        }
    ]


def cuadro():
    """Qué pone cada parte. El rival de verdad no es una red al azar, que es buscar guiado por
    ruido: es la misma búsqueda con un valor escrito a mano (mano.h)."""
    if not (completa(PARTES, AL_AZAR) and completa(A_MANO, MANO) and REGLA):
        return None
    casos = [
        {
            "red": "entrenada",
            "futuros": 1200,
            "gana": GANA,
            "segundos": media(EXAMEN, RED),
            "que": "La red e imaginar",
        },
        {
            "red": "regla a mano",
            "futuros": 0,
            "gana": ganadas(UN_PASO, REGLA),
            "segundos": media(UN_PASO, REGLA),
            "que": "Una buena regla escrita a mano, sin imaginar",
        },
        {
            "red": "regla a mano",
            "futuros": 1200,
            "gana": ganadas(A_MANO, MANO),
            "segundos": media(A_MANO, MANO),
            "que": "Imaginar 1.200 futuros con una regla parecida",
        },
        {
            "red": "entrenada",
            "futuros": 0,
            "gana": GANA_SOLA,
            "segundos": media(EXAMEN, RED_SOLA),
            "que": "La red sola: cada cuerpo elige por su cuenta",
        },
        {
            "red": "sin entrenar",
            "futuros": 1200,
            "gana": ganadas(PARTES, AL_AZAR),
            "segundos": None,
            "que": "Imaginar con la red sin entrenar",
        },
        {
            "red": None,
            "futuros": 0,
            "gana": GANAN_DIRECTAS,
            "segundos": None,
            "que": "Directas a por ella",
        },
    ]
    if HAY_UN_PASO:
        un_paso = {
            "red": "entrenada",
            "futuros": 0,
            "gana": ganadas(UN_PASO, RED_UN_PASO),
            "segundos": media(UN_PASO, RED_UN_PASO),
            "que": "La red mirando un solo paso: el mismo trato que la regla",
            "paso": 1,
        }
        casos.insert(3, un_paso)
    if completa(SIN_GUIA, CIEGAS):
        # imaginar sin saber nada: todas las jugadas iguales y el mismo valor para cualquiera
        a_ciegas = {
            "red": None,
            "futuros": 1200,
            "gana": ganadas(SIN_GUIA, CIEGAS),
            "segundos": None,
            "que": "Imaginar a ciegas: sin red ni regla para valorar",
        }
        casos.insert(-1, a_ciegas)
    return {
        "pregunta": "¿Qué pone la red y qué pone imaginar?",
        "de": N,
        "casos": casos,
        "nota": "La regla a mano: en cada turno, la jugada de las tres que menos sitios le deja a"
        " la presa y más cerca las pone, sin repetir situación. Gana más sin imaginar que"
        " imaginando. El peso de la que no imagina se eligió en otros mundos. La que imagina pesa"
        " distinto las distancias: es la mejor de tres versiones probadas en estos mismos.",
    }


def dosis():
    """Cuánto gana según lo que imagina."""
    medidos = [(futuros, EXAMEN) for futuros in (0, 10, 50, 100, 200, 300, 1200)]
    medidos.append((5000, MUCHOS))
    puntos = [
        (futuros, partidas, f"s2.bin:{futuros}")
        for futuros, partidas in medidos
        if completa(partidas, f"s2.bin:{futuros}")
    ]
    parte = {
        "ejex": "futuros que imagina antes de cada movimiento",
        "ejey": f"partidas ganadas de {N}",
        "x": [futuros for futuros, _, _ in puntos],
        "gana": [ganadas(partidas, config) for _, partidas, config in puntos],
        "segundos": [media(partidas, config) for _, partidas, config in puntos],
        "de": N,
        "nota": "Los segundos son la media de las partidas que gana. Con 0 se mueve por instinto:"
        " una sola pasada de la red. Mismas partidas y misma presa perfecta en todos los puntos.",
    }
    a_mano = [x for x in (50, 200, 1200, 5000) if completa(A_MANO, f"mano:{x}:1:1")]
    if len(a_mano) > 1:
        parte["a_mano"] = {
            "que": "La misma búsqueda con la regla escrita a mano en vez de la red",
            "x": a_mano,
            "gana": [ganadas(A_MANO, f"mano:{x}:1:1") for x in a_mano],
            "segundos": [media(A_MANO, f"mano:{x}:1:1") for x in a_mano],
        }
    return parte


def decisiones():
    """Qué problema había, qué se decidió y cuánto cambia: con ello y sin ello."""
    comun = {
        "unidad": f"partidas ganadas de {N}",
        "casos": N,
        "que": "partidas ganadas a la presa perfecta",
    }
    imaginar = {
        "problema": "Corre la mitad que su presa. Yendo a donde está no llega nunca.",
        "decision": "Antes de cada movimiento imagina 1.200 futuros con su propia red y elige con"
        " lo que ve.",
        "con": GANA,
        "sin": GANA_SOLA,
        **comun,
    }
    if HAY_UN_PASO:
        imaginar["nota"] = (
            "Sin imaginar, cada cuerpo elige por su cuenta. Mirando un solo paso, con las tres a"
            f" la vez, la misma red gana {ganadas(UN_PASO, RED_UN_PASO)}."
        )
    todas = [imaginar]
    if REGLA:
        n, con, sin = en_las_que_ganan_las_dos(EXAMEN[RED], UN_PASO[REGLA])
        aprender = {
            "problema": "Una buena regla escrita a mano, cerrarle el terreno, ya caza casi"
            " siempre.",
            "decision": "Que aprenda sola a juzgar cada situación, jugando contra sí misma.",
            "con": GANA,
            "sin": ganadas(UN_PASO, REGLA),
            **comun,
            "segundos_con": con,
            "segundos_sin": sin,
            "nota": f"Los segundos son los de las {n} partidas que ganan las dos. La regla no usa"
            " la red ni imagina.",
        }
        todas.append(aprender)
    if completa(PARTES, RED_REPITE):
        no_repetir = {
            "problema": "Daba vueltas. Volvía a la misma situación y la partida no acababa.",
            "decision": "Una regla dada a mano: repetir una situación cuenta como no cazarla"
            " nunca.",
            "con": GANA,
            "sin": ganadas(PARTES, RED_REPITE),
            **comun,
        }
        todas.append(no_repetir)
    if SIETE:
        con_dato, sin_dato = SIETE["con"]["imaginando"], SIETE["sin"]["imaginando"]
        red, partidas = SIN_TERRENO[0]
        _, con, sin = en_las_que_ganan_las_dos(EXAMEN[RED], partidas[red + ":1200"])
        nota = (
            f"Son siete redes entrenadas desde cero. Con el dato, {lista(con_dato)}; sin él,"
            f" {lista(sin_dato)}. "
        )
        corta = gana_la_corta()
        if corta:
            nota += (
                f"Hubo otra antes, sin él, que ganó {corta}: se había entrenado menos y no"
                " cuenta."
            )
        terreno = {
            "problema": "Con las distancias, quién llega antes y la forma del mundo no bastaba:"
            f" se le escapan {N - sin_dato[0]} de {N}.",
            "decision": "Darle calculado el terreno que le queda a la presa antes de que la"
            " corten.",
            "con": GANA,
            "sin": sin_dato[0],
            **comun,
            "segundos_con": con,
            "segundos_sin": sin,
            "nota": nota,
        }
        todas[1:2] = [terreno]  # en el sitio de la segunda
    return todas


def gana_la_corta():
    """Partidas que gana la primera red sin terreno, que se entrenó menos; None si no están."""
    config = "sin-terreno.bin:1200"
    if not completa(SIN_TERRENO_CORTA, config):
        return None
    return ganadas(SIN_TERRENO_CORTA, config)


def dicho_antes_de_empezar():
    """Lo que calcula antes de cada partida y lo que tarda, en las que gana: segundos que calcula
    de media y parte de las partidas en la que dice de menos. None si no está medido."""
    dichos = lee_dichos()
    if len(dichos) != N:
        return None
    tarda = {clave: EXAMEN[RED][clave][0] for clave in CLAVES if EXAMEN[RED][clave][0]}
    calcula = sum(dichos[clave] for clave in tarda) / len(tarda) * TURNO
    de_menos = sum(dichos[clave] < tarda[clave] for clave in tarda) / len(tarda)
    return calcula, de_menos


def examen(dicho):
    condiciones = (
        f"{N} partidas en {len(MUNDOS)} mundos que no había visto. La presa corre el doble y juega"
        " con la solución exacta. Límite de un minuto. Quedan fuera los mundos de más de 158"
        " sitios, uno de cada seis de los que salen del generador."
    )
    if ES_EXAMEN:
        condiciones += (
            " Las semillas se eligieron antes de mirarlas. Con los mismos mundos se hicieron"
            " después las demás comparaciones, y ninguna sirvió para cambiar la red. Los segundos"
            " son la media de las partidas que gana."
        )
    filas = [
        {
            "que": "La red, imaginando 1.200 futuros antes de moverse",
            "gana": GANA,
            "de": N,
            "segundos": media(EXAMEN, RED),
        },
        {
            "que": "La misma red sola, sin imaginar: cada cuerpo elige por su cuenta",
            "gana": GANA_SOLA,
            "de": N,
            "segundos": media(EXAMEN, RED_SOLA),
        },
        {
            "que": "Sin red: los tres van directos a por ella",
            "gana": GANAN_DIRECTAS,
            "de": N,
            "segundos": None,
        },
    ]
    if REGLA:
        de_la_regla = {
            "que": "Sin red ni imaginación: una buena regla escrita a mano",
            "gana": ganadas(UN_PASO, REGLA),
            "de": N,
            "segundos": media(UN_PASO, REGLA),
        }
        filas.insert(1, de_la_regla)
    errores = CALCULO["errores"]
    calculo = {
        "que": "Segundos que ella calcula que faltan y segundos que faltarían si los dos lados"
        " jugaran perfecto. Contra eso se mide, no contra lo que ella tarda, que es más. Tres"
        " situaciones al azar por partida. «diciendo_siempre» es lo que fallaría quien"
        " respondiera siempre lo mismo.",
        "diciendo_siempre": {
            "respuesta": round(CALCULO["mediana"] * TURNO, 1),
            "error": round(CALCULO["diciendo_siempre"], 2),
        },
        "de_mas": round(CALCULO["de_mas"], 2),
        "error_medio": round(CALCULO["medio"], 2),
        "error_9_de_cada_10": round(errores[int(0.9 * len(errores))], 1),
        "casos": len(errores),
        "pares": [
            [round(calcula * TURNO, 1), round(real * TURNO, 1)]
            for calcula, real in CALCULO["casos"][::3]
        ],
    }
    if dicho:
        calcula, de_menos = dicho
        calculo["al_empezar"] = {
            "que": "Lo que calcula antes de empezar cada partida del examen y lo que tarda de"
            " verdad, de media en las que gana",
            "calcula": round(calcula, 1),
            "tarda": media(EXAMEN, RED),
            "dice_de_menos": round(de_menos, 2),
        }
    parte = {
        "pregunta": "¿Caza a quien huye jugando perfecto?",
        "condiciones": condiciones,
        "unidad": "segundos hasta cazarla",
        "semillas": sorted({semilla for semilla, _, _ in CLAVES}),
        "filas": filas,
        "minimo": MINIMO,
        **en_la_pagina(),
        "partidas": {
            "que": "Una posición por partida, en el mismo orden en las cuatro listas. Segundos"
            " hasta cazarla; null si no la cazó en un minuto. «minimo» es lo que tardarían unas"
            " cazadoras perfectas contra esa misma presa.",
            "minimo": [segundos(EXAMEN[RED][clave][1]) for clave in CLAVES],
            "imaginando": [segundos(EXAMEN[RED][clave][0]) for clave in CLAVES],
            "red_sola": [segundos(EXAMEN[RED_SOLA][clave][0]) for clave in CLAVES],
            "directas": [segundos(EXAMEN[DIRECTAS][clave][0]) for clave in CLAVES],
        },
        "calculo": calculo,
    }
    parte.update(repeticiones())
    return parte


def en_la_pagina():
    """Una a una, las partidas con lo que corre en el navegador: la página las enseña."""
    if not completa(PAGINA, "pagina:1200"):
        return {}
    return {
        "pagina": {
            "que": "Las mismas 480 partidas con los números redondeados que lleva la página",
            "imaginando": [segundos(PAGINA["pagina:1200"][clave][0]) for clave in CLAVES],
            "red_sola": [segundos(PAGINA["pagina:0"][clave][0]) for clave in CLAVES],
        }
    }


def repeticiones():
    """El mismo examen con otras redes, en otros mundos, en la página y en otro procesador."""
    partes = {}
    if SIETE:
        con, sin = SIETE["con"], SIETE["sin"]
        partes["repetido"] = {
            "que": "Otras tres redes, entrenadas desde cero con la misma receta y en otra máquina,"
            " en las mismas partidas. La de la página se eligió antes de tenerlas y no se cambia"
            " por la mejor: sería escogerla mirando el examen",
            "imaginando": con["imaginando"][1:],
            "sola": con["sola"][1:],
            "de": N,
            "segundos": con["segundos"][1:],
        }
        partes["sin_terreno"] = {
            "que": "Tres redes entrenadas desde cero con la misma receta, pero sin darles"
            " calculado el terreno que le queda a la presa, en las mismas partidas. La primera dio"
            " los mismos pasos que la publicada",
            "imaginando": sin["imaginando"],
            "sola": sin["sola"],
            "de": N,
            "segundos": sin["segundos"],
        }
    if completa(OTROS_MUNDOS, RED):
        partes["otros_mundos"] = {
            "que": "La misma red en otros 30 mundos, medida después y en otra máquina (semilla"
            " 2026)",
            "imaginando": ganadas(OTROS_MUNDOS, RED),
            "de": N,
            "segundos": media(OTROS_MUNDOS, RED),
        }
    if completa(PAGINA, "pagina:1200"):
        partes["en_la_pagina"] = {
            "que": "Lo mismo con lo que corre en la página: WebAssembly y los números de la red"
            " redondeados a 16 bits",
            "imaginando": ganadas(PAGINA, "pagina:1200"),
            "sola": ganadas(PAGINA, "pagina:0"),
            "de": N,
        }
    if hay_otro_redondeo():
        partes["otro_redondeo"] = {
            "que": "El mismo programa y los mismos números, compilado sin instrucciones FMA."
            " Redondea de otra forma, cambia cada partida un poco y se ve cuánto se mueve el"
            " resultado",
            "gana": ganadas(SIN_FMA, RED),
            "de": N,
            "otro_procesador": ganadas(OTRO_PROCESADOR, RED),
        }
    return partes


def hay_otro_redondeo():
    return completa(SIN_FMA, RED) and completa(OTRO_PROCESADOR, RED)


def millones_por_mundo():
    """Situaciones que tiene de media un mundo del examen."""
    return sum(float(mundo["posiciones"]) for mundo in MUNDOS.values()) / len(MUNDOS) / 1e6


def exacta():
    """La solución exacta: desde qué parte de las situaciones se escapa la presa y, casilla a
    casilla, un mundo entero (zonas.cpp)."""
    if not os.path.exists(MEDIDAS + "/zonas.json"):
        return None
    zonas = json.load(open(MEDIDAS + "/zonas.json"))
    con_dos = [round(float(mundo["escapa_con_dos"]), 4) for mundo in MUNDOS.values()]
    escapan = [parte for parte in con_dos if parte > 0.5]
    texto = (
        "Para saber si juega bien se ha resuelto el juego entero en cada mundo del examen:"
        f" {con_puntos(round(millones_por_mundo()))} millones de situaciones de media. Con tres"
        f" cuerpos bien llevados la presa cae siempre. Con dos, en {len(escapan)} de los"
        f" {len(con_dos)} mundos se escapa desde más del {int(min(escapan) * 100)} % de las"
        " posiciones, si mueve ella primero."
    )
    if len(escapan) < len(con_dos):
        texto += f" En {len(con_dos) - len(escapan)}, dos bastan."
    campos = ("ancho", "alto", "casillas", "cuerpos", "dos", "tres", "sitios", "escapan")
    return {
        "texto": texto,
        "escapa_con_dos": con_dos,
        "escapa_con_tres": [float(mundo["escapa_con_tres"]) for mundo in MUNDOS.values()],
        "mundo": {
            "que": "«cuerpos» son las casillas de los tres; con dos solo están los dos primeros."
            " «dos»: 1 si desde ahí la presa se escapa siempre, 0 si la cogen, - si es hueco."
            " «tres»: turnos que aguanta jugando perfecto (0,2 s cada uno), -1 si es hueco.",
            **{campo: zonas[campo] for campo in campos},
        },
    }


def muestra_de_fallo(clave, ganada):
    """Una partida que salió mal, para verla: junto a otra ganada en el mismo mundo y a la misma
    salida jugada de otras dos maneras."""

    def partida(clave, config=RED):
        pasos = lee_traza(CARPETA_EXAMEN, clave, config)
        if pasos is None:
            return None
        semilla, mundo, _ = clave
        turnos, minimo = EXAMEN[config][clave]
        return {
            "mundo": mundo,
            "semilla": semilla,
            "segundos": segundos(turnos),
            "minimo": segundos(minimo),
            "pasos": en_letras(pasos),
        }

    mundo = MUNDOS[clave[:2]]
    return {
        "forma": "Rejilla de hexágonos (filas impares, medio sitio a la derecha). «pasos»: ocho"
        " letras por paso, dos por cuerpo en base 36: cazadora 1, 2, 3 y presa; cada par es la"
        " casilla (fila por ancho más columna). El primer paso es la salida. Después se repite:"
        " mueve la presa, mueven las tres, mueve la presa. Cada movimiento de la presa son 0,2 s"
        " y ellas responden 0,09 s después.",
        "mundo": {
            "ancho": int(mundo["ancho"]),
            "alto": int(mundo["alto"]),
            "casillas": mundo["casillas"],
        },
        "partida": partida(clave),
        "ganada": partida(ganada),
        "misma_sin_imaginar": partida(clave, RED_SOLA),
        "misma_directas": partida(clave, DIRECTAS),
    }


def falla(dicho):
    """Dónde falla: la primera partida que pierde o, si las gana todas, la que más le cuesta, y lo
    que se ve en el resto."""

    def tarda(clave):
        return EXAMEN[RED][clave][0]

    def la_del_medio(claves):
        return sorted(claves, key=tarda)[len(claves) // 2]

    if PERDIDAS:
        clave = PERDIDAS[0]
        del_mismo_mundo = [otra for otra in CLAVES if otra[:2] == clave[:2] and tarda(otra)]
        se_escapan = "se le escapó" if len(PERDIDAS) == 1 else "se le escaparon"
        texto = f"{len(PERDIDAS)} de {N} partidas {se_escapan}: un minuto rondándola sin cerrar."
    else:
        clave = max(CLAVES, key=tarda)
        del_mismo_mundo = [otra for otra in CLAVES if otra[:2] == clave[:2] and otra != clave]
        turnos, minimo = EXAMEN[RED][clave]
        texto = (
            f"La que más le costó: {con_coma(turnos * TURNO)} segundos, cuando bastaban"
            f" {con_coma(minimo * TURNO)}."
        )
    fallos = [{"t": texto, "muestra": muestra_de_fallo(clave, la_del_medio(del_mismo_mundo))}]
    media_red = con_coma(media(EXAMEN, RED))
    fallos.append(
        {
            "t": f"Caza, pero no por el camino más corto: tarda {media_red} segundos de media y"
            f" bastaban {con_coma(MINIMO)}."
        }
    )
    if dicho:
        calcula, de_menos = dicho
        fallos.append(
            {
                "t": "Cree que juega mejor de lo que juega: antes de empezar calcula"
                f" {con_coma(calcula)} segundos y tarda {media_red}. En el"
                f" {round(de_menos * 100)} % de las partidas dice de menos."
            }
        )
    fallos.append(
        {
            "t": "Al calcular cuánto quedaría si los dos jugaran perfecto falla"
            f" {con_coma(CALCULO['medio'])} segundos de media. Respondiendo siempre"
            f" {con_puntos(round(CALCULO['mediana'] * TURNO))} se fallaría"
            f" {con_coma(CALCULO['diciendo_siempre'])}: acierta, pero no por mucho."
        }
    )
    estanco = se_estanco()
    if estanco:
        fallos.append({"t": estanco})
    return fallos


def se_estanco():
    """Lo que pasó al seguir entrenando la red entera desde r6; None si no está medido."""
    r6 = {**CURVA.get("r6.bin:1200", {}), **ANTES_DE_AFINAR.get("r6.bin:1200", {})}
    intentos = ("r/i.bin:1200", "r/j.bin:1200")
    if len(r6) != N or not all(completa(SEGUIR, config) for config in intentos):
        return None
    ganaba = sum(1 for turnos, _ in r6.values() if turnos)
    gana_i, gana_j = (ganadas(SEGUIR, config) for config in intentos)
    n, tardaba, tarda = en_las_que_ganan_las_dos(r6, EXAMEN[RED])
    que_paso = "la empeoró" if max(gana_i, gana_j) < ganaba else "no la mejoró"
    return (
        f"Seguir entrenando la red entera {que_paso}: de {ganaba} partidas ganadas de {N} a"
        f" {gana_i} y {gana_j}, los dos intentos que se midieron en el examen entero. Salió de ahí"
        " congelando lo que ya sabía ver y afinando solo cómo elige y cómo calcula el tiempo: en"
        f" las {n} partidas que ganan las dos, tarda {con_coma(tarda)} segundos en vez de"
        f" {con_coma(tardaba)}."
    )


def coste():
    if os.path.exists("web/motor.wasm"):
        with open(MEDIDAS + "/motor-bytes.json", "w") as f:
            json.dump(os.path.getsize("web/motor.wasm"), f)
    bytes_motor = json.load(open(MEDIDAS + "/motor-bytes.json"))
    numeros = 48800
    return {
        "minutos": 34,
        "nucleos": 4,
        "numeros": numeros,
        "kb": round(numeros * 2 / 1000),
        "nota": "34 minutos cuenta la línea que acaba en esta red. Con lo que se descartó por el"
        " camino, más de una hora. Los números, con 16 bits cada uno, son 98 kB. El programa que"
        f" imagina, otros {round(bytes_motor / 1000)}.",
    }


def dado():
    """Lo que no aprende: se lo dan sus autores."""
    terreno = "El terreno que le queda a la presa antes de que la corten."
    if SIETE:
        terreno += (
            " Ayuda: sin él, tres redes entrenadas igual ganan"
            f" {lista(SIETE['sin']['imaginando'])} de {N}."
        )
    return [
        "Las reglas y las distancias entre sitios.",
        "Quién llega antes a cada sitio.",
        terreno,
        "La forma del mundo alrededor de cada sitio.",
        "Que volver a una situación ya vista es perder el tiempo.",
    ]


FUENTES = [
    "La búsqueda guiada por una red que aprende jugando sola es de AlphaZero (Silver y otros,"
    " 2018).",
    "Enseñar lo que piensa una máquina mientras juega: Thinking Machine, de Martin Wattenberg y"
    " Marek Walczak (2004).",
    "El juego de policías y ladrones: Nowakowski y Winkler, y Quilliot. Aigner y Fromme (1984)"
    " demostraron que, a igual velocidad, tres bastan en un grafo plano.",
    "Una presa más rápida que sus cazadores: Fomin, Golovach, Kratochvíl, Nisse y Suchan (2010).",
    "Los mundos, las partidas y la solución exacta se han generado aquí. No hay datos de nadie.",
]


def limites():
    todos = [
        "No se ha medido contra personas.",
        "En la animación, la salida se elige para que la caza dure poco, y empieza a imaginar"
        " cuando calcula que le falta poco. En el examen no: las tres salen al azar y la presa,"
        " donde más aguanta.",
        "La presa que huye sola en la animación la mueve la misma red, imaginando. La presa"
        " perfecta solo está en el examen.",
        "Solo conoce este juego, en mundos de este tamaño.",
        "Las partidas del entrenamiento no se pueden repetir iguales: se usó la hora como"
        " semilla.",
    ]
    if completa(PAGINA, "pagina:1200"):
        en_la_pagina = (
            "Las cifras son del programa de medir. Tal como corre en la página, con los números"
            f" redondeados a 16 bits, gana {ganadas(PAGINA, 'pagina:1200')} de {N}."
        )
        todos.insert(1, en_la_pagina)
    if hay_otro_redondeo():
        redondeo = (
            "El resultado se mueve unas pocas partidas según cómo redondee el procesador:"
            f" {GANA} aquí, {ganadas(SIN_FMA, RED)} compilado de otra forma."
        )
        todos.insert(2, redondeo)
    return todos


# ---------- las cifras sueltas para la animación ----------
def medido(datos):
    """Lo que decide.js guarda en MEDIDO. Los segundos van escritos, con su coma."""
    casos = {
        (caso["red"], caso["futuros"]): caso for caso in datos.get("cuadro", {}).get("casos", [])
    }

    def del_cuadro(red, futuros, campo="gana"):
        return casos[red, futuros][campo] if (red, futuros) in casos else None

    segundos_regla = del_cuadro("regla a mano", 0, "segundos")
    en_la_pagina = datos["examen"].get("en_la_pagina", {})
    con_dos = datos.get("exacta", {}).get("escapa_con_dos", [])
    escapan = [parte for parte in con_dos if parte > 0.5]
    return {
        "con": GANA,
        "sola": GANA_SOLA,
        "azar": del_cuadro("sin entrenar", 1200),
        "regla": del_cuadro("regla a mano", 0),
        "reglaseg": segundos_regla if segundos_regla is None else con_coma(segundos_regla),
        "mano": del_cuadro("regla a mano", 1200),
        "pag": en_la_pagina.get("imaginando"),
        "pagsola": en_la_pagina.get("sola"),
        "otras": SIETE and SIETE["con"]["imaginando"][1:],
        "otrassola": SIETE and SIETE["con"]["sola"][1:],
        "sinterreno": SIETE and SIETE["sin"]["imaginando"],
        "uno": ganadas(UN_PASO, RED_UN_PASO) if HAY_UN_PASO else None,
        "unoseg": con_coma(media(UN_PASO, RED_UN_PASO)) if HAY_UN_PASO else None,
        "corta": gana_la_corta(),
        "ciegas": del_cuadro(None, 1200),
        "otros": datos["examen"].get("otros_mundos", {}).get("imaginando"),
        "rectas": GANAN_DIRECTAS,
        "de": N,
        "segundos": con_coma(media(EXAMEN, RED)),
        "minimo": con_coma(MINIMO),
        "error": con_coma(CALCULO["medio"]),
        "siempre": con_coma(CALCULO["diciendo_siempre"]),
        "dos": len(escapan),
        "mundos": len(con_dos),
        "sitios": int(min(escapan) * 100),
        "millones": round(millones_por_mundo() / 10) * 10,
    }


def pon_en_la_pieza(cifras_sueltas):
    """Las escribe en web/decide.js, donde pone MEDIDO, como un objeto de JavaScript."""
    if not os.path.exists("web/decide.js"):
        return
    objeto = re.sub(r'"(\w+)":', r"\1:", json.dumps(cifras_sueltas, separators=(",", ":")))
    codigo = open("web/decide.js").read()
    codigo, cambios = re.subn(
        r"const MEDIDO\s*=\s*\{[^}]*\};", lambda _: f"const MEDIDO = {objeto};", codigo
    )
    assert cambios == 1
    with open("web/decide.js", "w") as f:
        f.write(codigo)


def main():
    el_cuadro = cuadro()
    dicho = dicho_antes_de_empezar()
    datos = {
        "frase": "Corre la mitad que tú. Te caza imaginando lo que vas a hacer.",
        "cifras": cifras(el_cuadro),
        "aprendio": aprendio(),
        "curva": curva(),
        "cuadro": el_cuadro,
        "dosis": dosis(),
        "decisiones": decisiones(),
        "examen": examen(dicho),
        "exacta": exacta(),
        "falla": falla(dicho),
        "coste": coste(),
        "dado": dado(),
        "fuentes": FUENTES,
        "limites": limites(),
    }
    datos = {parte: valor for parte, valor in datos.items() if valor is not None}
    with open(SALIDA, "w") as f:
        f.write(
            "// Datos medidos de «decide». Los escribe datos.py a partir de"
            " entrenamiento/medidas/*.csv; no se tocan a mano.\n"
            "(window.DATOS??={}).decide="
            + json.dumps(datos, ensure_ascii=False, separators=(",", ":"))
            + ";\n"
        )
    print(
        "examen nuevo" if ES_EXAMEN else "examen viejo",
        GANA,
        GANA_SOLA,
        GANAN_DIRECTAS,
        "de",
        N,
        "| dosis",
        list(zip(datos["dosis"]["x"], datos["dosis"]["gana"])),
        "| perdidas",
        PERDIDAS,
        "| error",
        round(CALCULO["medio"], 2),
        "|",
        os.path.getsize(SALIDA) // 1024,
        "kB |",
        [parte for parte in ("curva", "cuadro") if parte in datos],
        len(datos["decisiones"]),
    )
    cifras_sueltas = medido(datos)
    with open(MEDIDAS + "/medido.json", "w") as f:
        json.dump(cifras_sueltas, f)
    pon_en_la_pieza(cifras_sueltas)


main()
