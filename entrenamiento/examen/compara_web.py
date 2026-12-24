"""Compara el examen que se lanza desde la página con el de examen.cpp.

    python3 compara_web.py web1.json

web1.json es lo que devolvió escribe-examen.js en Node: unos cuantos casos con las dos redes. De
cada momento se compara su media con la de los mismos casos en examen.cpp y con la de los 2.304, y
se dice si cabe en el margen del azar. Escribe comprobacion_web_<semilla>.json.
"""

import json
import sys
from pathlib import Path

import numpy as np

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI.parent))
from examen.resume import UMBRAL, en_el_paso, lee_casos, se_leen

# Cada momento y de dónde sale en el registro: la columna y el paso.
MOMENTOS = {
    "antes": ("parecido", 100),
    "herida": ("base_parecido", 100),
    "curada": ("parecido", 200),
    "final": ("parecido", 2000),
}


def compara(red, momento, casos_web, registro):
    """Una fila de la comparación: un momento de una red."""
    columna, paso = MOMENTOS[momento]
    filas = en_el_paso(registro, "A", paso)
    todos = registro[columna][filas]
    formas = registro["forma"][filas]
    por_caso = dict(zip(zip(formas, registro["rep"][filas]), todos))

    web = np.array([caso[red][momento] for caso in casos_web])
    mismos = np.array([por_caso[caso["forma"], caso["rep"]] for caso in casos_web])
    # el margen del azar, con el mismo reparto de letras que tocó en la web
    varianzas = [np.var(todos[formas == caso["forma"]]) for caso in casos_web]
    margen = 1.96 * np.sqrt(sum(varianzas)) / len(web)

    fila = dict(
        red=red,
        momento=momento,
        web=round(float(web.mean()), 4),
        nativo_mismos=round(float(mismos.mean()), 4),
        nativo_todos=round(float(todos.mean()), 4),
        margen95=round(float(margen), 4),
        bien_web=round(100 * float((web >= UMBRAL).mean()), 1),
        bien_nativo=round(100 * float((todos >= UMBRAL).mean()), 1),
    )
    fila["dentro"] = bool(abs(fila["web"] - fila["nativo_todos"]) <= fila["margen95"] + 1e-9)
    return fila


def main():
    if len(sys.argv) != 2:
        sys.exit("uso: python3 compara_web.py web.json")
    web = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    comparacion = dict(semilla=web["semilla"], casos=len(web["casos"]), filas=[])
    for red in ("con", "sin"):
        _, registro = lee_casos(AQUI / f"casos_{red}.csv")
        for momento in MOMENTOS:
            fila = compara(red, momento, web["casos"], registro)
            comparacion["filas"].append(fila)
            print(fila)
        en_la_web = float(np.mean([caso[red]["seLee"] for caso in web["casos"]]))
        nativo = float(se_leen(registro, 2000).mean())
        print(f"{red} se lee web {en_la_web:.3f} nativo {nativo:.3f}")
        comparacion[f"se_lee_{red}"] = [round(en_la_web, 4), round(nativo, 4)]
    salida = AQUI / f"comprobacion_web_{web['semilla']}.json"
    salida.write_text(json.dumps(comparacion, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
