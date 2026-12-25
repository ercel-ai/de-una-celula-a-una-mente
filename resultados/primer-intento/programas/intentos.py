"""Cuántos reconoce el juez según entre cuántos intentos elige la red nueva.

    python3 intentos.py [numpy|pytorch]      deja intentos.json

Lee i-0.json a i-3.json, de intentos.js, y terminados.json, de donde sale el intento suelto. Sin
decir qué juez, el de numpy. intentos.json: por cada número de intentos, cuántos de los 1.024 se
reconocen y cuántos son de cada 100. En `sola`, con 48 y eligiendo solo por la nota.
"""

import json
import sys

from rutas import DE_SKETCH, importa, lee_json, lee_partes

de_google = importa(DE_SKETCH / "cuenta.py")  # para el juez de fotos
MANERAS = ("1", "4", "16", "32", "48", "64", "sola")

if __name__ == "__main__":
    juez = de_google.carga_juez(sys.argv[1] if len(sys.argv) > 1 else "numpy")
    buscados = {caso["i"]: caso for caso in lee_partes("i")}
    guardados = [caso for caso in lee_json("terminados.json")["prueba"] if caso["n"] < 4]
    assert len(buscados) == len(guardados)
    iguales = sum(buscados[caso["i"]]["48"] == caso["nueva48"] for caso in guardados)
    print(f"Con 48, iguales que los guardados: {iguales} de {len(guardados)}")
    cuentas = {}
    for manera in MANERAS:
        dibujos = [
            caso["b"] + (caso["nueva1"] if manera == "1" else buscados[caso["i"]][manera])
            for caso in guardados
        ]
        aciertos = de_google.reconoce(juez, dibujos, [caso["c"] for caso in guardados])
        cuentas[manera] = [int(aciertos.sum()), round(100 * float(aciertos.mean()), 1)]
    with open("intentos.json", "w", encoding="utf8") as fichero:
        json.dump(cuentas, fichero)
    print(cuentas)
