"""Lee los registros que deja el entrenador: una línea cada 100 vueltas.

    30000 perdida 0.01539 semilla 0.01176 0.099s/it 56.5m
    51000 perdida 0.01578 creciendo 0.00774 curandose 0.01855 (74) 0.055s/it 9.9m edad 266 max 661

Son la vuelta, el error medio de esas 100 vueltas, el de las formas recién sembradas, los segundos
por vuelta y los minutos de reloj. Si practicaba durmiéndose, la línea es como la segunda: no dice
el error de las recién sembradas, y lo que trae de más aquí no se usa. Cuando se siguió desde una
red guardada, delante hay un «sigo desde V»: ahí empieza otra tirada, con el reloj a cero.
"""

from collections import namedtuple

VUELTAS_POR_LINEA = 100

# semilla es None en las líneas que no la traen.
Linea = namedtuple("Linea", "tirada vuelta perdida semilla segundos minutos")


def lee_registro(fichero):
    """Las líneas con medidas, en orden. De las demás solo cuentan los «sigo desde»."""
    lineas = []
    tirada = 0
    with open(fichero, encoding="utf-8") as registro:
        for texto in registro:
            palabras = texto.split()
            if texto.startswith("sigo desde"):
                tirada += 1
            if len(palabras) < 6 or palabras[1] != "perdida":
                continue
            segundos = next(palabra for palabra in palabras if palabra.endswith("s/it"))
            minutos = palabras[palabras.index(segundos) + 1]
            lineas.append(
                Linea(
                    tirada=tirada,
                    vuelta=int(palabras[0]),
                    perdida=float(palabras[2]),
                    semilla=float(palabras[4]) if palabras[3] == "semilla" else None,
                    segundos=float(segundos.removesuffix("s/it")),
                    minutos=float(minutos.removesuffix("m")),
                )
            )
    return lineas


def minutos_de_reloj(lineas):
    """Lo que duraron todas las tiradas juntas."""
    al_acabar = {linea.tirada: linea.minutos for linea in lineas}
    return sum(al_acabar.values())
