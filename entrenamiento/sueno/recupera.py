"""Cuánto se recuperan las letras de una herida, con la fórmula de otros: la de M. Spitznagel y
J. Keuper, «A New Kind of Network? Review and Reference Implementation of Neural Cellular Automata»
(https://arxiv.org/abs/2604.24990, ecuación 3).

    python3 sueno/recupera.py sueno/oficial/con_duerme.csv.gz [otro.csv ...]

    recuperación = 100 * (al final - recién herida) / (antes de la herida - recién herida)

100 es volver a estar como antes; 0, quedarse como recién herida; menos de 0, ir a peor. Cada
término es la media de todos los casos. Aquí la medida es el parecido de examen.cpp, y ellos usan
otra (LPIPS), con otros dibujos y otras heridas: la fórmula es la misma, pero sus cifras y las
nuestras no se pueden comparar.
"""

import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI.parent))
from examen.resume import en_el_paso, lee_casos

HERIDA = 100  # el paso en el que se le arranca el trozo; lo medido en ese paso es de justo antes


def main():
    if len(sys.argv) < 2:
        sys.exit("uso: python3 sueno/recupera.py registro.csv [registro.csv ...]")
    for registro in sys.argv[1:]:
        _, casos = lee_casos(registro)
        antes = en_el_paso(casos, "A", HERIDA)
        sana = casos["parecido"][antes].mean()
        herida = casos["base_parecido"][antes].mean()
        partes = []
        for paso in sorted(set(casos["paso"][casos["brazo"] == "A"]) - {HERIDA}):
            ahora = casos["parecido"][en_el_paso(casos, "A", paso)].mean()
            partes.append(f"{paso - HERIDA}: {100 * (ahora - herida) / (sana - herida):.1f}")
        print(f"{registro} {antes.sum()} heridas, de {sana:.3f} a {herida:.3f}")
        print("  % recuperado, por pasos después de la herida |", " | ".join(partes))


if __name__ == "__main__":
    main()
