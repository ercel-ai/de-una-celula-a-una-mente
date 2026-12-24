"""Junta las notas que pusieron los revisores a las hojas de hojas.py.

    python3 junta_notas.py votos.jsonl hojas1 lab1.json

En votos.jsonl cada línea es un objeto; valen los de type "result", uno por revisor (agentId), con
sus hojas: h, el nombre (h007), y filas, ocho de ocho cifras de 0 a 3.
A cada revisor se le quita su manía: sus notas se llevan a la media y a la desviación de todos, que
es justo porque las hojas se repartieron al azar.
Lee qué dibujo es cada uno en hojas1/clave.json y deja lab1.json: los mismos objetos con
    y        la nota, media de las que le pusieron
    v        cuántas le pusieron
    prueba   si se aparta para medir (la décima parte): los finales de un comienzo van todos juntos
"""

import json
import sys

import numpy as np

POR_HOJA = 64


def lee_votos(fichero):
    """De cada revisor, sus hojas: {número: 64 notas}. Salta las hojas que no están completas."""
    votos = {}
    with open(fichero) as f:
        lineas = [json.loads(linea) for linea in f]
    for linea in lineas:
        if linea.get("type") != "result":
            continue
        revisor = linea["agentId"]
        for hoja in linea["result"]["hojas"]:
            filas = hoja["filas"]
            if len(filas) == 8 and all(len(fila) == 8 for fila in filas):
                notas = np.array([[int(cifra) for cifra in fila] for fila in filas]).ravel()
                votos.setdefault(revisor, {})[int(hoja["h"][1:])] = notas
    return votos


def notas_por_dibujo(votos):
    """{número de dibujo: sus notas, ya sin la manía de cada revisor}."""
    todas = np.concatenate([notas for hojas in votos.values() for notas in hojas.values()])
    media, desviacion = todas.mean(), todas.std()
    print("revisores", len(votos), "hojas", sum(len(hojas) for hojas in votos.values()))
    print("media %.2f desv %.2f" % (media, desviacion), np.bincount(todas) / len(todas))
    suyas = {revisor: np.concatenate(list(hojas.values())) for revisor, hojas in votos.items()}
    for revisor, notas in suyas.items():
        print(revisor[:6], "%.2f %.2f" % (notas.mean(), notas.std()), len(votos[revisor]))
    por_dibujo = {}
    for revisor, hojas in votos.items():
        su_media, su_desviacion = suyas[revisor].mean(), suyas[revisor].std()
        for hoja, notas in hojas.items():
            for k, nota in enumerate(notas):
                corregida = (nota - su_media) / su_desviacion * desviacion + media
                por_dibujo.setdefault(hoja * POR_HOJA + k, []).append(corregida)
    return por_dibujo


def di_acuerdo(por_dibujo):
    """Cuánto coinciden dos revisores que han visto el mismo dibujo."""
    repetidos = [notas for notas in por_dibujo.values() if len(notas) > 1]
    if not repetidos:
        return
    parejas = [
        (una, otra)
        for notas in repetidos
        for i, una in enumerate(notas)
        for j, otra in enumerate(notas)
        if i != j
    ]
    acuerdo = np.corrcoef(np.array(parejas).T)[0, 1]
    print("dibujos con varias notas", len(repetidos), "acuerdo entre dos %.3f" % acuerdo)


def con_nota(dibujos, por_dibujo):
    return [
        dict(
            t=d["t"],
            a=d.get("a", -1),
            c=d["c"],
            b=d["b"],
            p=d["p"],
            n=d.get("n"),
            y=float(np.mean(por_dibujo[k])),
            v=len(por_dibujo[k]),
        )
        for k, d in enumerate(dibujos)
        if k in por_dibujo
    ]


def aparta_prueba(valorados):
    azar = np.random.default_rng(0)
    comienzos = list({d["a"] for d in valorados if d["t"] == "red"})
    azar.shuffle(comienzos)
    apartados = set(comienzos[: len(comienzos) // 10])
    for d in valorados:
        d["prueba"] = bool(d["a"] in apartados if d["t"] == "red" else azar.random() < 0.1)


def resume(valorados):
    de_la_red = [d for d in valorados if d["t"] == "red"]
    notas = [d["y"] for d in de_la_red]
    de_personas = [d["y"] for d in valorados if d["t"] != "red"]
    print(
        len(valorados),
        "red %.2f" % np.mean(notas),
        "personas %.2f" % np.mean(de_personas),
        "corr con la nota de ahora (relectura) %.3f"
        % np.corrcoef([d["n"] for d in de_la_red], notas)[0, 1],
    )
    # si de los cuatro finales de un comienzo se eligiera al azar, por la nota de la red o el mejor
    casos = {}
    for d in de_la_red:
        casos.setdefault((d["a"], d["c"]), []).append(d)
    casos = [finales for finales in casos.values() if len(finales) == 4]
    print(
        "de 4: azar %.2f, relectura %.2f, mejor %.2f"
        % (
            np.mean([d["y"] for finales in casos for d in finales]),
            np.mean([max(finales, key=lambda d: d["n"])["y"] for finales in casos]),
            np.mean([max(d["y"] for d in finales) for finales in casos]),
        )
    )


def main():
    fichero_votos, carpeta, salida = sys.argv[1:4]
    por_dibujo = notas_por_dibujo(lee_votos(fichero_votos))
    di_acuerdo(por_dibujo)
    with open(carpeta + "/clave.json") as f:
        valorados = con_nota(json.load(f), por_dibujo)
    aparta_prueba(valorados)
    with open(salida, "w") as f:
        json.dump(valorados, f)
    resume(valorados)


if __name__ == "__main__":
    main()
