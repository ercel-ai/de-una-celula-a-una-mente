"""Un vistazo a uno o varios exámenes, por pantalla: todas las formas juntas y cada una por su lado.

    python3 sueno/porletra.py sueno/oficial/con_duerme.csv.gz [otro.csv ...]

De cada registro y de cada brazo de examen.cpp (A con la herida en el paso 100, B sin ella...)
escribe una línea con todas las formas y otra por cada una. En cada paso va el parecido medio, qué
parte se reconoce, qué parte llega a 0,90 y qué parte vuelve de lo arrancado, que cuenta como -1
donde la herida no se llevó nada o no la hubo. Las cifras que se publican las saca examen/resume.py.
"""

import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI.parent))
from examen.resume import UMBRAL, en_el_paso, lee_casos
from mira import LETRAS

PASOS_DE_TODAS = (100, 200, 300, 500, 1000, 2000)
PASOS_DE_UNA = (100, 200, 300, 2000)


def pasos_que_se_ven(casos, brazo, preferidos):
    """De los pasos en los que se midió un brazo, los preferidos; si no hay ninguno, todos."""
    medidos = sorted(set(casos["paso"][casos["brazo"] == brazo]))
    return [paso for paso in medidos if paso in preferidos] or medidos


def cuenta(casos, brazo, pasos, ademas=True):
    """Cuántos casos hay y cómo están en cada paso. «ademas» es otra condición sobre las filas."""
    partes = []
    for paso in pasos:
        filas = en_el_paso(casos, brazo, paso, ademas)
        parecido = casos["parecido"][filas]
        se_leen = (casos["se_lee_como"][filas] == casos["forma"][filas]).mean()
        bien = (parecido >= UMBRAL).mean()
        repuesto = casos["repuesto"][filas].mean()
        partes.append(
            f"{paso}:{parecido.mean():.3f}/lee{100 * se_leen:.0f}%/bien{100 * bien:.0f}%"
            f"/rep{repuesto:.2f}"
        )
    return f"{len(parecido)} {' '.join(partes)}"


def main():
    if len(sys.argv) < 2:
        sys.exit("uso: python3 sueno/porletra.py registro.csv [registro.csv ...]")
    for registro in sys.argv[1:]:
        _, casos = lee_casos(registro)
        for brazo in sorted(set(casos["brazo"])):
            pasos = pasos_que_se_ven(casos, brazo, PASOS_DE_TODAS)
            print(registro, brazo, "todas", cuenta(casos, brazo, pasos))
            pasos = pasos_que_se_ven(casos, brazo, PASOS_DE_UNA)
            for forma in sorted(set(casos["forma"])):
                de_ella = casos["forma"] == forma
                print(registro, brazo, LETRAS[forma], cuenta(casos, brazo, pasos, de_ella))


if __name__ == "__main__":
    main()
