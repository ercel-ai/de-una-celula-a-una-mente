"""Pone en la página las redes de las letras de la marca.

    python3 nuevared/glifos.py                # targets.npz, las formas
    python3 nuevared/monta.py ../web

Escribe enteros red.js, sin-averias.js y escribe-examen.js. En hitos.js añade la red de ahora como
último momento; en objetivos.js y placas.js cambia los números y deja lo demás. Las redes son las de
junta/ (las letras) y las de placas/ (el símbolo). Las cifras las escribe después duerme.py.
"""

import json
import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI.parent))
from examen.monta_examen import escribe_examen
from exporta import escribe_red, escribe_sin_averias, mascaras, momento, separa_json
from mira import carga_formas, formas_en_uso
from placas.js import numeros_de_placas

VUELTAS_CON_ARCHIVO = 30000  # hasta aquí las letras de la marca eran las de la tipografía
CABECERA_SIN = (
    "// La misma red, entrenada las mismas vueltas pero creciendo siempre desde cero, sin romperla "
    "nunca. Es el ensayo que se ve al «quitarle la escuela de averías».\nwindow.SIN_AVERIAS="
)


def renueva_hitos(fichero, red, usadas):
    """La red de ahora, un momento más en la regla del aprendizaje."""
    antes, hitos, despues = separa_json(fichero.read_text(encoding="utf-8"), "const HITOS=")
    hitos = [hito for hito in hitos if hito["v"] <= VUELTAS_CON_ARCHIVO]
    hitos.append(momento(red, usadas, m=0))
    fichero.write_text(antes + json.dumps(hitos) + despues, encoding="utf-8")


def renueva_objetivos(fichero, formas, usadas):
    """Las formas del examen: dónde nace cada una y qué células debería tener dibujadas."""
    texto = fichero.read_text(encoding="utf-8")
    antes, objetivos, despues = separa_json(texto, "window.ESCRIBE_OBJETIVOS=")
    objetivos["sem"] = formas.semillas.tolist()
    objetivos["mascara"] = mascaras(formas.dibujos, usadas)
    texto = antes + json.dumps(objetivos, ensure_ascii=False) + despues
    fichero.write_text(texto, encoding="utf-8")


def renueva_placas(fichero):
    """Los números de las nueve placas. Sus parcelas son las mismas."""
    antes, placas, despues = separa_json(fichero.read_text(encoding="utf-8"), "window.PLACAS=")
    for red in ("con", "sin"):
        placas[red] = numeros_de_placas(AQUI / f"placas/{red}.bin")
    texto = antes + json.dumps(placas, separators=(",", ":")) + despues
    fichero.write_text(texto, encoding="utf-8")


def main():
    if len(sys.argv) != 2:
        sys.exit("uso: python3 nuevared/monta.py carpeta-web")
    web = Path(sys.argv[1])
    con, sin = AQUI / "junta/con.bin", AQUI / "junta/sin.bin"
    formas = carga_formas(AQUI / "targets.npz")
    usadas = formas_en_uso()
    escribe_red(con, web, formas)
    escribe_sin_averias(sin, web, CABECERA_SIN)
    renueva_hitos(web / "hitos.js", con, usadas)
    renueva_objetivos(web / "objetivos.js", formas, usadas)
    renueva_placas(web / "placas.js")
    escribe_examen(web)


if __name__ == "__main__":
    main()
