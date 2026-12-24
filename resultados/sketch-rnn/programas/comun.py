"""Lo que comparten los programas: qué cosas se comparan, dónde está cada pieza y cómo se leen
los datos.

Todos leen lo que necesitan de la carpeta donde se lanzan y, si ahí no está, de los datos
guardados con los resultados (resultados/sketch-rnn/). Escriben siempre en la carpeta donde se
lanzan.

En los ficheros de datos, un dibujo es una lista de puntos [x, y, empieza]. `empieza` es 1 si el
lápiz llega a ese punto levantado, o sea, si ahí empieza un trazo.
"""

import gzip
import importlib.util
import json
from pathlib import Path
from typing import NamedTuple

DATOS = Path(__file__).absolute().parents[1]  # resultados/sketch-rnn
DIBUJO = DATOS.parents[1] / "dibujo"
RESPALDO = DIBUJO / "fuente" / "datos" / "respaldo"  # el juez de fotos y los dibujos del examen

# Las 94 que tienen «La que dibuja» y large_models, como se llaman en los ficheros de Google
COSAS_COMUNES = """
alarm_clock angel ant backpack barn bat bear bee bicycle bird book brain bridge bulldozer bus
butterfly cactus calendar cannon castle cat chair computer couch crab cruise_ship diamond dog
dolphin duck eiffel_tower elephant eye face fan fire_hydrant firetruck flamingo flower frog hand
hedgehog helicopter hot_air_balloon kangaroo key lantern lighthouse lion lobster mermaid monkey
mosquito mountain octopus owl paintbrush palm_tree parrot peas penguin pig pineapple purse rabbit
radio rain rhinoceros roller_coaster sandwich scorpion sea_turtle sheep skull snail snowflake spider
squirrel stop_sign strawberry sun swan swing_set syringe tent the_mona_lisa tiger toaster toilet
toothbrush tractor truck whale windmill
""".split()


class Cosa(NamedTuple):
    """Una de las cosas que se dibujan, con sus nombres en cada sitio."""

    fichero: str  # cómo se llama en los ficheros de Google: alarm_clock
    ingles: str  # cómo se llama en Quick, Draw!: alarm clock
    numero: int  # el suyo entre las 256 de «La que dibuja»
    nombre: str  # en español


def importa(ruta):
    """Un módulo de otra carpeta del repositorio, por su ruta."""
    ficha = importlib.util.spec_from_file_location(Path(ruta).stem, ruta)
    modulo = importlib.util.module_from_spec(ficha)
    ficha.loader.exec_module(modulo)
    return modulo


def cosas_comunes(solo=None):
    """Las cosas que se comparan. `solo`: nombres de fichero separados por comas, para no hacerlas
    todas."""
    clases = importa(DIBUJO / "fuente" / "datos" / "clases.py")

    def sin_articulo(nombre):  # The Eiffel Tower es eiffel_tower en los ficheros de sus redes
        return nombre.lower().replace(" ", "_").removeprefix("the_")

    numeros = {sin_articulo(nombre): i for i, nombre in enumerate(clases.EN)}
    pedidas = solo.split(",") if solo else COSAS_COMUNES
    cosas = []
    for fichero in pedidas:
        numero = numeros[sin_articulo(fichero)]
        cosas.append(Cosa(fichero, clases.EN[numero], numero, clases.ES[numero]))
    return cosas


def busca(nombre):
    """Dónde está un fichero de datos, comprimido o no: aquí o con los resultados guardados."""
    for carpeta in (Path(), DATOS):
        for ruta in (carpeta / nombre, carpeta / f"{nombre}.gz"):
            if ruta.exists():
                return ruta
    raise SystemExit(f"No está {nombre}, ni aquí ni en {DATOS}")


def lee_json(nombre):
    """Lo que hay en un fichero de datos: aquí o, si no está, con los resultados guardados."""
    ruta = busca(nombre)
    abre = gzip.open if ruta.suffix == ".gz" else open
    with abre(ruta, "rt", encoding="utf8") as fichero:
        return json.load(fichero)


def guarda_json(nombre, datos, **opciones):
    """Lo escribe en la carpeta donde se lanza. `opciones`, las de json.dump."""
    Path(nombre).parent.mkdir(parents=True, exist_ok=True)
    with open(nombre, "w", encoding="utf8") as fichero:
        json.dump(datos, fichero, ensure_ascii=False, **opciones)
