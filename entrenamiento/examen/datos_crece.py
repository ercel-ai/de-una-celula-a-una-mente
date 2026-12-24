"""De los registros y del examen a las cifras de la página.

    (cd .. && python3 targets.py)
    g++ -O3 -march=native -ffast-math -fno-finite-math-only -fopenmp examen.cpp -o examen
    python3 datos_crece.py        # escribe datos.js

Cuenta el ensayo de las tres redes: la que practicó con averías y memoria larga («con»), la que no
tuvo ninguna de las dos («sin») y la que tuvo memoria larga pero no averías («memoria»). Todas las
cifras salen de los ficheros; aquí no se escribe ninguna a mano. Las frases están en frases.py. Lo
de las letras de la marca y dormirse lo cambia después ../nuevared/duerme.py en la página.
"""

import csv
import json
import sys
from dataclasses import dataclass
from pathlib import Path

import numpy as np

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI.parent))
from examen.dibuja import corre_caso
from examen.frases import redacta
from examen.resume import abre, en_el_paso, lee_casos, parecidos
from examen.tablas import nombre
from exporta import dibujo
from mira import LETRAS, Formas, carga_formas, formas_en_uso
from registro import VUELTAS_POR_LINEA, lee_registro, minutos_de_reloj

ENTRENAMIENTO = AQUI.parent
# De cada red: sus pesos, su registro y la letra de sus exámenes cortos en hitos/. «p» son las 5.000
# vueltas comunes a todas.
REDES = {
    "con": ("red-ercel-30000.bin", "c"),
    "sin": ("sin-averias-30000.bin", "s"),
    "memoria": ("memoria-sin-averias-30000.bin", "m"),
}
VUELTAS = 30000
REPETICIONES_EN_HITOS = 4
MOMENTOS = {100: "antes", -100: "herida", 200: "curada", 2000: "final"}

# Las líneas que acaban en \ siguen en la de abajo: en datos.js es una sola.
CABECERA = """\
// Generado por datos_crece.py a partir de c.log, s.log, p.log y examen.json. No editar a mano.
// Dibujos (el objetivo de cada forma está en aprendio.muestra): base64 de 1.600 bytes \
(40x40 células, por filas). byte>>4 es la opacidad (0 a 15); byte&15, el tono, de azul (0) \
a hielo (15).
{const D="""
PIE = """;
const n=x=>(x/100).toLocaleString('es-ES',{minimumFractionDigits:2});
for(const k of ['ensayo','ensayoCura','ensayoLee'])D[k].caso=i=>{\
const c=D.casos,t=k==='ensayoCura'?'curada':'final';\
return`${c.nombres[i/c.repeticiones|0]}, herida ${i%c.repeticiones+1}<br>\
Parecido <b>${n(c.con[t][i])}</b><br>\
Sin averías ni memoria larga, <b>${n(c.sin[t][i])}</b>`};
Object.assign((window.DATOS??={}).crece??={},D)}
"""


class Entrenamiento:
    """El registro de una red, con las medidas de cada 100 vueltas en columnas."""

    def __init__(self, fichero):
        lineas = lee_registro(fichero)
        self.vuelta = np.array([linea.vuelta for linea in lineas])
        self.perdida = np.array([linea.perdida for linea in lineas])
        self.semilla = np.array([linea.semilla for linea in lineas])
        self.segundos = np.array([linea.segundos for linea in lineas])
        self.tirada = np.array([linea.tirada for linea in lineas])
        # el reloj del registro va con un decimal: sumando los segundos por vuelta sale más fino
        self.minutos = np.cumsum(self.segundos * VUELTAS_POR_LINEA / 60)
        self.minutos_de_reloj = minutos_de_reloj(lineas)

    def minuto(self, vuelta):
        return round(float(np.interp(vuelta, self.vuelta, self.minutos)), 1)

    def minutos_parada(self):
        """Lo que se fue en líneas tres veces más lentas que las demás, con la máquina ocupada."""
        perdidos = 0
        for tirada in np.unique(self.tirada):
            segundos = self.segundos[self.tirada == tirada]
            normal = np.median(segundos)
            lentas = segundos[segundos > 3 * normal]
            perdidos += float((lentas - normal).sum() * VUELTAS_POR_LINEA / 60)
        return perdidos


@dataclass
class Hito:
    """El examen corto de una red en un momento guardado de su entrenamiento."""

    vuelta: int
    minuto: float
    crecida: float
    curada: float
    paso_1000: float
    casos: int


@dataclass
class Red:
    """Lo que se sabe de una de las tres redes."""

    pesos: Path
    entrenamiento: Entrenamiento
    casos: dict
    resumen: dict
    hitos: list


@dataclass
class Medidas:
    """Todo lo medido, para que frases.py lo cuente."""

    redes: dict
    formas: Formas
    usadas: list
    cara_a_cara: dict
    cara_a_cara_memoria: dict
    repetidas: list  # parecido sin tocarlas de las dos redes repetidas desde cero
    edades: dict
    crecer_primero: tuple  # parecido en el paso 60, y casos
    averias_desde_el_principio: tuple
    minutos_de_procesador: float

    @property
    def casos_por_fila(self):
        return len(parecidos(self.redes["con"].casos, "A", 2000))

    @property
    def repeticiones(self):
        return self.casos_por_fila // len(self.usadas)

    def tipica(self, letra, paso=2000):
        """La repetición que queda en el medio, para no elegir a dedo."""
        casos = self.redes["con"].casos
        filas = en_el_paso(casos, "A", paso, casos["forma"] == LETRAS.index(letra))
        orden = np.argsort(casos["parecido"][filas])
        return int(casos["rep"][filas][orden[len(orden) // 2]])

    def muestra(self, letra, repeticion, red="con"):
        """Un caso del examen, con sus dibujos. Lo vuelve a correr ./examen."""
        forma = LETRAS.index(letra)
        casos = self.redes[red].casos
        es_el = (casos["forma"] == forma) & (casos["rep"] == repeticion)
        medidas = {
            momento: round(float(parecidos(casos, "A", paso, es_el)[0]), 3)
            for paso, momento in MOMENTOS.items()
            if paso > 0
        }
        radio = casos["radio"][en_el_paso(casos, "A", 200, es_el)][0]
        _, dibujos = corre_caso(self.redes[red].pesos, forma, repeticion, pasos="100,200,2000")
        return dict(
            letra=letra,
            nombre=nombre(letra),
            repeticion=repeticion,
            radio=round(float(radio), 1),
            parecido=medidas,
            **{MOMENTOS[paso]: dibujo(*hoja) for paso, hoja in dibujos.items()},
        )

    def muestra_tipica(self, letra, paso=2000):
        return self.muestra(letra, self.tipica(letra, paso))


def lee_hitos(serie, entrenamiento, formas):
    """El examen corto de cada momento guardado: las mismas heridas, cuatro por forma, en todos."""
    hitos = []
    ficheros = [*AQUI.glob("hitos/p*.csv.gz"), *AQUI.glob(f"hitos/{serie}*.csv.gz")]
    for fichero in ficheros:
        nombre_corto = fichero.name.removesuffix(".csv.gz")
        vuelta = int(nombre_corto[1:])
        _, casos = lee_casos(fichero.with_suffix(""))
        crecida, curada, mucho_despues = (
            casos["parecido"][(casos["paso"] == paso) & (casos["rep"] < REPETICIONES_EN_HITOS)]
            for paso in (100, 200, 1000)
        )
        assert len(curada) == formas * REPETICIONES_EN_HITOS
        hitos.append(
            Hito(
                vuelta=vuelta,
                minuto=entrenamiento.minuto(vuelta),
                crecida=round(float(crecida.mean()), 4),
                curada=round(float(curada.mean()), 4),
                paso_1000=round(float(mucho_despues.mean()), 4),
                casos=len(curada),
            )
        )
    return sorted(hitos, key=lambda hito: hito.vuelta)


def parecido_en_el_60(fichero):
    """El ensayo del orden: la media en el paso 60, sin herida, y cuántos casos son."""
    with abre(fichero) as registro:
        filas = csv.DictReader(linea for linea in registro if not linea.startswith("#"))
        valores = np.array([float(fila["parecido"]) for fila in filas if fila["paso"] == "60"])
    return round(float(valores.mean()), 3), len(valores)


def lee_minutos_de_procesador():
    """El tiempo de procesador que llevaba la red de la página en la última línea de cpu.log."""
    lineas = (AQUI / "cpu.log").read_text(encoding="utf-8").splitlines()
    de_la_pagina = [linea for linea in lineas if " c " in linea and "cpu_s" in linea]
    return int(de_la_pagina[-1].split()[4]) / 60


def lee_json(ruta):
    return json.loads(ruta.read_text(encoding="utf-8"))


def reune_medidas():
    examen = lee_json(AQUI / "examen.json")
    usadas = formas_en_uso()
    redes = {}
    for red, (pesos, serie) in REDES.items():
        entrenamiento = Entrenamiento(ENTRENAMIENTO / f"registros/{serie}.log")
        _, casos = lee_casos(AQUI / f"casos_{red}.csv")
        hitos = lee_hitos(serie, entrenamiento, len(usadas))
        redes[red] = Red(ENTRENAMIENTO / pesos, entrenamiento, casos, examen[red], hitos)

    repetidas = [
        lee_json(ENTRENAMIENTO.parent / f"resultados/desde-cero/escribe-{i}/examen.json")
        for i in (1, 2)
    ]
    medidas = Medidas(
        redes=redes,
        formas=carga_formas(),
        usadas=usadas,
        cara_a_cara=examen["cara_a_cara"],
        cara_a_cara_memoria=examen["cara_a_cara_memoria"],
        repetidas=[repetida["sin_tocar_paso_2000"]["media"] for repetida in repetidas],
        edades=lee_json(AQUI / "edades.json"),
        crecer_primero=parecido_en_el_60(AQUI / "orden_despues.csv"),
        averias_desde_el_principio=parecido_en_el_60(AQUI / "orden_desde_cero.csv"),
        minutos_de_procesador=lee_minutos_de_procesador(),
    )
    acabadas = all(f"vuelta {VUELTAS}" in registro for registro in examen["registros"])
    enteras = all(redes[red].entrenamiento.vuelta[-1] == VUELTAS for red in ("con", "sin"))
    assert acabadas and enteras and medidas.repeticiones >= 64, "esto no son las redes finales"
    return medidas


def main():
    datos = redacta(reune_medidas())
    salida = AQUI / "datos.js"
    cuerpo = json.dumps(datos, ensure_ascii=False, separators=(",", ":"))
    salida.write_text(CABECERA + cuerpo + PIE, encoding="utf-8")
    print(salida.name, len(CABECERA + cuerpo + PIE) // 1024, "KB")


if __name__ == "__main__":
    main()
