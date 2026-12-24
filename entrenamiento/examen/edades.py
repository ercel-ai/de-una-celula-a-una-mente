"""¿Cuántos pasos seguidos llega a vivir una letra mientras se entrena?

    python3 edades.py        # escribe edades.json

Repite el sorteo del entrenador con memoria larga, pero sin la red: no cuenta las que se vuelven a
sembrar por salir mal, así que es un tope por arriba.
"""

import json
from pathlib import Path

import numpy as np

AQUI = Path(__file__).resolve().parent
POR_FORMA = 16  # letras guardadas de cada forma
LOTE = 10
EMPIEZA, ACABA = 5000, 30000  # vueltas con memoria larga
SE_CUENTA_DESDE = 10000


def edades_al_corregir(pesos, azar):
    """La edad con la que llega cada letra a su corrección, vuelta a vuelta."""
    guardadas = len(pesos) * POR_FORMA
    probabilidad = np.repeat(pesos[None], POR_FORMA, 0).ravel()
    probabilidad /= probabilidad.sum()
    edad = np.zeros(guardadas, int)
    edades = []
    for vuelta in range(EMPIEZA, ACABA):
        elegidas = azar.choice(guardadas, LOTE, replace=False, p=probabilidad)
        pasos = azar.integers(40, 67)
        # en cada tanda, dos huecos del lote (uno, si coinciden) vuelven a empezar de una célula
        desde_cero = azar.integers(0, LOTE, 2)
        edad[elegidas[desde_cero]] = 0
        edad[elegidas] += pasos
        if vuelta > SE_CUENTA_DESDE:
            edades.extend(edad[elegidas])
    return np.array(edades)


def main():
    pesos = np.fromfile(AQUI.parent / "peso.bin", "<f4")
    edades = edades_al_corregir(pesos, np.random.default_rng(1))
    mediana, p90, p99 = np.percentile(edades, (50, 90, 99))
    mas_de = {pasos: float((edades > pasos).mean()) for pasos in (500, 1000, 2000)}
    print(
        f"edad al corregir: media {edades.mean():.0f}, mediana {mediana:.0f}, p90 {p90:.0f}, "
        f"p99 {p99:.0f}; por encima de 500: {100 * mas_de[500]:.1f}%, "
        f"de 1000: {100 * mas_de[1000]:.2f}%, de 2000: {100 * mas_de[2000]:.3f}%"
    )
    resumen = dict(
        media=float(edades.mean()),
        p90=float(p90),
        **{f"mas_de_{pasos}": parte for pasos, parte in mas_de.items()},
    )
    (AQUI / "edades.json").write_text(json.dumps(resumen), encoding="utf-8")


if __name__ == "__main__":
    main()
