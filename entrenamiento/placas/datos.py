"""Las cifras del símbolo en nueve placas, para «Los datos» de la página.

    python3 placas/datos.py ../web        # ../web/datos-placas.js

Salen de con.json y sin.json, que escribe mide_placas.cpp con 64 veces: la red con averías y memoria
larga y la que solo practicó crecer, las dos sin dormirse. Después, nuevared/duerme.py vuelve a
escribir el fichero, con las mismas funciones, para las redes que se duermen.
"""

import base64
import json
import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI.parent))
from examen.resume import UMBRAL

MOMENTOS = ("p100", "herida", "p200", "p2000")
CABECERA = (
    "// El símbolo de Ercel en nueve placas. Lo escribe entrenamiento/ercel/placas/datos.py desde "
    "mide_placas.cpp.\n"
)
MINUTOS = 7.4  # lo que practicaron las placas
QUE = (
    "El símbolo, en nueve placas: cada una nace de su célula y tiene sus 128 números. La red "
    "compartida no se tocó. 64 veces, con las reglas del examen: 100 pasos, una herida de 4 a 12 "
    "células de radio y 1.900 pasos más."
)


def cuantas_bien(medida, momento):
    return sum(parecido >= UMBRAL for parecido in medida[momento])


def en_centesimas(parecido):
    """Redondeado, sin que quien no llega al umbral parezca que llega."""
    centesimas, umbral = round(100 * parecido), round(100 * UMBRAL)
    return min(centesimas, umbral - 1) if parecido < UMBRAL else centesimas


def resume_placas(medida):
    """Lo que enseña la página de una red: cada una de las veces en centésimas, y sus cuentas."""
    veces = len(medida["repuesto"])
    return dict(
        **{
            momento: [en_centesimas(parecido) for parecido in medida[momento]]
            for momento in MOMENTOS
        },
        repuesto=round(100 * sum(medida["repuesto"]) / veces),
        bien={momento: cuantas_bien(medida, momento) for momento in ("p100", "p2000")},
        media={momento: round(sum(medida[momento]) / veces, 2) for momento in MOMENTOS},
    )


def dibujos_de(medida):
    """La vez que acaba en el medio: crecida, recién herida y al final."""
    return [base64.b64encode(bytes(dibujo)).decode() for dibujo in medida["dibujos"]]


def en_corto(datos):
    """Las cuentas de las dos redes, para enseñarlas por pantalla."""
    return {
        red: tuple(datos[red][cual] for cual in ("bien", "media", "repuesto"))
        for red in ("con", "sin")
    }


def escribe_datos_placas(datos, cabecera, carpeta_web):
    texto = (
        cabecera
        + "Object.assign((window.DATOS??={}).crece??={},{placas:"
        + json.dumps(datos, ensure_ascii=False, separators=(",", ":"))
        + "});\n"
    )
    Path(carpeta_web, "datos-placas.js").write_text(texto, encoding="utf-8")


def main():
    if len(sys.argv) != 2:
        sys.exit("uso: python3 placas/datos.py carpeta-web")
    medidas = {red: json.loads((AQUI / f"{red}.json").read_text()) for red in ("con", "sin")}
    datos = {red: resume_placas(medida) for red, medida in medidas.items()}
    datos["con"]["g"] = dibujos_de(medidas["con"])
    datos["minutos"] = MINUTOS
    datos["que"] = QUE
    escribe_datos_placas(datos, CABECERA, sys.argv[1])
    print(en_corto(datos))


if __name__ == "__main__":
    main()
