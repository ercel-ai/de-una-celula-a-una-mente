"""El examen que se lanza desde la página: la plantilla con el motor compilado dentro.

    python3 monta_examen.py ../../web        # ../../web/escribe-examen.js

Mete en plantilla-examen.js el motor, ../nav/nav.wasm (nav.cpp dice cómo se compila), y lo que
cuesta un caso con las dos redes, medido en el examen grande: la página lo usa para saber cuántos
casos le da tiempo a hacer. Con las redes nuevas lo llama ../nuevared/monta.py.
"""

import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI.parent))
from examen.resume import lee_casos, multiplicaciones_por_caso
from exporta import en_base64

# La red de la página se duerme al acabar; la que solo practicó crecer, no.
REGISTROS = ("con_duerme.csv", "sin_despierta.csv")


def rellena(plantilla, motor, operaciones):
    """La plantilla con el motor y el gasto en su sitio."""
    texto = plantilla.replace("@@WASM@@", en_base64(motor)).replace("@@OPS@@", str(operaciones))
    assert "@@" not in texto
    return texto


def escribe_examen(carpeta_web):
    operaciones = 0
    for registro in REGISTROS:
        _, casos = lee_casos(AQUI.parent / "sueno/oficial" / registro)
        operaciones += multiplicaciones_por_caso(casos)
    plantilla = (AQUI / "plantilla-examen.js").read_text(encoding="utf-8")
    motor = (AQUI.parent / "nav/nav.wasm").read_bytes()
    texto = rellena(plantilla, motor, operaciones)
    Path(carpeta_web, "escribe-examen.js").write_text(texto, encoding="utf-8")
    print("ops por par", operaciones)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("uso: python3 monta_examen.py carpeta-web")
    escribe_examen(sys.argv[1])
