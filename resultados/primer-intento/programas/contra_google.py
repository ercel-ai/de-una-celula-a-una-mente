"""La parte de la prueba contra sketch-rnn, la red de Google, con los programas de la comparación
anterior (resultados/sketch-rnn/programas/). Lo que reconoce el juez lo cuenta prueba.py; aquí van
sus dibujos y los revisores.

    python3 contra_google.py dibuja [cosas]
                                        termina los comienzos con las redes de Google, que tienen
                                        que estar en grandes/, m2/ y v3/ (ver ORDENES.md). Deja
                                        prueba_1, prueba_62, prueba_48, flojas_1 y flojas_48.pkl.
                                        cosas: solo esas, como bicycle,ant
    python3 contra_google.py hojas [semilla]
                                        pinta las hojas a ciegas, en ciego/, y deja las claves en
                                        claves/. También terminados.json, con otros nombres. Sin
                                        semilla, la de la comparación anterior
    python3 contra_google.py cuenta     cuenta los votos y las notas: votos.json y revisores.json. Y
                                        dice cuántos dibujos había visto sketch-rnn

`hojas` y `cuenta` escriben en contra-google/, en la carpeta donde se lanzan.

Aquellos programas llaman «nuestra» a «La que dibuja» y «suya» a sketch-rnn. Aquí «nuestra» es la
nueva. A los 752 comienzos de las 94 cosas que tienen las dos se les cambian los nombres.
"""

import os
import sys
from pathlib import Path

from rutas import CON_GOOGLE, DE_SKETCH, comun, guarda_json, importa, lee_json

NOMBRES = {
    "nueva1": "nuestra1",
    "nueva48": "nuestra48",
    "google1": "suya1",
    "google62": "suya62",
    "google48": "suya48",
}
# Qué grupo, con cuántos intentos y a qué temperatura. Las temperaturas de uno y de 48 y la red de cada
# cosa son las que se buscaron a su favor en la comparación anterior; 0,62 es la de la página
TANDAS = (
    ("prueba", 1, 0.1, "prueba_1"),
    ("prueba", 1, 0.62, "prueba_62"),
    ("flojas", 1, 0.1, "flojas_1"),
    ("flojas", 48, 0.4, "flojas_48"),
    ("prueba", 48, 0.4, "prueba_48"),
)
REDES = DE_SKETCH.parent / "elegidas.json"


def dibuja(solo=None):
    rival = importa(DE_SKETCH / "rival.py")
    pedidas = [cosa.fichero for cosa in comun.cosas_comunes(solo)]
    for grupo, intentos, temperatura, salida in TANDAS:
        # en las flojas solo hay comienzos de una de las cosas de Google
        las_que_hay = {comienzo["f"] for comienzo in lee_json("comienzos.json")[grupo]}
        cosas = ",".join(cosa for cosa in pedidas if cosa in las_que_hay)
        if cosas:
            rival.dibuja(grupo, f"{salida}.pkl", str(temperatura), intentos, str(REDES), cosas)


def con_sus_nombres(dibujo):
    return {NOMBRES.get(campo, campo): valor for campo, valor in dibujo.items()}


def los_752():
    """Los dibujos de las cosas que tienen las dos y, en el mismo orden, los aciertos."""
    dibujos = [con_sus_nombres(x) for x in lee_json("terminados.json")["prueba"] if x["f"]]
    aciertos = con_sus_nombres(lee_json("aciertos.json")["las 94 comunes"])
    assert aciertos["i"] == [dibujo["i"] for dibujo in dibujos]
    return dibujos, aciertos


def en_su_carpeta():
    """Los programas de sketch-rnn leen y escriben en la carpeta de trabajo, y lo que no está ahí lo
    buscan entre lo guardado."""
    Path("contra-google").mkdir(exist_ok=True)
    os.chdir("contra-google")
    comun.DATOS = CON_GOOGLE  # respuestas.json, claves/ y vistos.json


def hojas(dibujos, *semilla):
    en_su_carpeta()
    guarda_json("terminados.json", dibujos)  # de ahí los leen las hojas
    importa(DE_SKETCH / "hojas.py").main(*(int(numero) for numero in semilla))


def cuenta(dibujos, aciertos):
    de_google = importa(DE_SKETCH / "cuenta.py")
    en_su_carpeta()
    votos = de_google.reparte_votos()
    guarda_json("votos.json", votos)
    de_google.guarda_y_di("revisores.json", de_google.cuenta_revisores(votos))
    de_google.di_vistos(dibujos, aciertos)


if __name__ == "__main__":
    if sys.argv[1:2] == ["dibuja"] and len(sys.argv) < 4:
        dibuja(*sys.argv[2:])
    elif sys.argv[1:2] == ["hojas"] and len(sys.argv) < 4:
        hojas(los_752()[0], *sys.argv[2:])
    elif sys.argv[1:] == ["cuenta"]:
        cuenta(*los_752())
    else:
        raise SystemExit(__doc__)
