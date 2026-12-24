"""La parte de sketch-rnn: termina los comienzos con las redes de Google y busca los ajustes que
mejor le van.

    python3 rival.py ajuste salida.pkl temperaturas copias redes.json [cosas]
    python3 rival.py prueba salida.pkl temperaturas copias redes.json [cosas]
        termina los comienzos de ese grupo de comienzos.json, `copias` veces a cada temperatura.
        redes.json, el que deja tamanos.py, dice qué red y qué escala usar en cada cosa
    python3 rival.py mide intentos.pkl salida.json [numpy|pytorch]
        con lo que dejó `ajuste`, cuántos reconoce el juez de fotos a cada temperatura. Sin decir
        qué juez, el de numpy

Las temperaturas y las cosas van separadas por comas; sin cosas, las 94.

salida.pkl: temps, las temperaturas; cop, las copias; res, por cada comienzo (su i), una lista
[temperatura][copia] de intentos. De cada intento:
    p     los puntos que añade [x, y, empieza], en las medidas del comienzo, de 0 a 255
    s     la suma de los logaritmos de la probabilidad que daba ella a cada paso
    fin   si dio por acabado el dibujo antes del tope de puntos
"""

import pickle
import sys
import time
from itertools import product

import numpy as np
import torch

from comun import busca, cosas_comunes, guarda_json, lee_json
from cuenta import REGLAS, carga_juez, elige, reconoce
from sketch_rnn import ACABA, LEVANTA, SIGUE, Red, log_densidad, temperatura_de_sorteo

TOPE = 200  # puntos de un dibujo entero, contando con el comienzo más corto de su cosa


def lee_comienzo(red, puntos, escala):
    """La memoria de la red después de leer el comienzo menos su último punto, y el desplazamiento
    hasta ese punto, que falta por leer: si después levanta el lápiz lo decide ella."""
    estado = red.lee(torch.tensor([[0, 0, 1.0, 0, 0]]), red.estado_inicial(1))
    for j in range(1, len(puntos)):
        dx = (puntos[j][0] - puntos[j - 1][0]) / escala
        dy = (puntos[j][1] - puntos[j - 1][1]) / escala
        if j == len(puntos) - 1:
            return estado, [dx, dy]
        levanta = puntos[j + 1][2] == 1
        lapiz = [0.0, 1.0, 0.0] if levanta else [1.0, 0.0, 0.0]
        estado = red.lee(torch.tensor([[dx, dy] + lapiz]), estado)


def sortea_desplazamiento(prediccion, temperatura_sorteo, raiz_temperatura, azar):
    """Un desplazamiento por dibujo, dividido por la escala: se sortea una campana y un punto de
    ella."""
    n = len(prediccion.peso)
    prob_campana = torch.softmax(prediccion.peso / temperatura_sorteo, 1)
    campana = torch.multinomial(prob_campana, 1, generator=azar)
    normales = torch.randn(n, 2, generator=azar)
    media_x, media_y, desviacion_x, desviacion_y, correlacion = (
        valores.gather(1, campana)[:, 0] for valores in prediccion[2:]
    )
    dx = media_x + desviacion_x * raiz_temperatura[:, 0] * normales[:, 0]
    dy = media_y + desviacion_y * raiz_temperatura[:, 0] * (
        correlacion * normales[:, 0]
        + torch.sqrt((1 - correlacion * correlacion).clamp_min(0)) * normales[:, 1]
    )
    return dx, dy


def termina(red, comienzos, escala, temperaturas, copias, azar):
    """Termina cada comienzo `copias` veces a cada temperatura, todos a la vez.

    comienzos: listas de puntos de 0 a 255. escala: entre cuánto se dividen los desplazamientos
    antes de dárselos a la red. Devuelve los intentos: [comienzo][temperatura][copia].
    """
    # el lote lleva una fila por intento: el número de su comienzo, su temperatura y su copia
    filas = list(product(range(len(comienzos)), range(len(temperaturas)), range(copias)))
    n = len(filas)
    comienzo_de = torch.tensor([comienzo for comienzo, _, _ in filas])
    temperatura = torch.tensor([temperaturas[t] for _, t, _ in filas], dtype=torch.float32)[:, None]
    temperatura_sorteo = temperatura_de_sorteo(temperatura)
    raiz_temperatura = temperatura.sqrt()

    # cada comienzo se lee una sola vez
    leidos = [lee_comienzo(red, puntos, escala) for puntos in comienzos]
    estado = tuple(torch.cat([memoria[k] for memoria, _ in leidos])[comienzo_de] for k in (0, 1))
    ultimo = torch.tensor([desplazamiento for _, desplazamiento in leidos])[comienzo_de]
    sigue_o_levanta = red.predice(estado).lapiz[:, :2]  # acabar aquí no se le deja
    prob_levanta = torch.softmax(sigue_o_levanta / temperatura_sorteo, 1)[:, LEVANTA]
    levantado = (torch.rand(n, generator=azar) < prob_levanta).float()
    log_lapiz = torch.log_softmax(sigue_o_levanta, 1).gather(1, levantado.long()[:, None])[:, 0]

    puntos_nuevos = [[] for _ in filas]
    suma_log = log_lapiz.clone()
    acabado = np.zeros(n, bool)
    # desde aquí el lote solo lleva los intentos sin acabar; `vivos` dice qué fila es cada uno
    vivos = torch.arange(n)
    posicion = torch.tensor([puntos[-1][:2] for puntos in comienzos], dtype=torch.float32)
    posicion = posicion[comienzo_de]
    paso = torch.cat([ultimo, 1 - levantado[:, None], levantado[:, None], torch.zeros(n, 1)], 1)
    puntos_que_caben = max(TOPE - min(len(puntos) for puntos in comienzos), 20)
    for _ in range(puntos_que_caben):
        estado = red.lee(paso, estado)
        prediccion = red.predice(estado)
        dx, dy = sortea_desplazamiento(prediccion, temperatura_sorteo, raiz_temperatura, azar)
        prob_lapiz = torch.softmax(prediccion.lapiz / temperatura_sorteo, 1)
        lapiz = torch.multinomial(prob_lapiz, 1, generator=azar)[:, 0]
        acaba = lapiz == ACABA

        log_lapiz = torch.log_softmax(prediccion.lapiz, 1).gather(1, lapiz[:, None])[:, 0]
        log_punto = log_densidad(prediccion, dx, dy)
        suma_log[vivos] += log_lapiz + torch.where(acaba, torch.zeros(len(vivos)), log_punto)
        posicion = posicion + torch.stack([dx, dy], 1) * escala
        for fila, (x, y), empieza, fin in zip(
            vivos.tolist(), posicion.tolist(), levantado.tolist(), acaba.tolist()
        ):
            if fin:
                acabado[fila] = True
            else:
                puntos_nuevos[fila].append((x, y, int(empieza)))

        sigue = ~acaba
        if not sigue.any():
            break
        levantado = (lapiz == LEVANTA).float()
        paso = torch.stack(
            [dx, dy, (lapiz == SIGUE).float(), levantado, torch.zeros(len(vivos))], 1
        )
        if acaba.any():
            vivos, posicion, paso, levantado = (
                valores[sigue] for valores in (vivos, posicion, paso, levantado)
            )
            estado = tuple(memoria[sigue] for memoria in estado)
            temperatura_sorteo = temperatura_sorteo[sigue]
            raiz_temperatura = raiz_temperatura[sigue]

    intentos = [[[None] * copias for _ in temperaturas] for _ in comienzos]
    for fila, (comienzo, t, copia) in enumerate(filas):
        intentos[comienzo][t][copia] = dict(
            p=puntos_nuevos[fila], s=float(suma_log[fila]), fin=bool(acabado[fila])
        )
    return intentos


def dibuja(grupo, salida, temperaturas, copias, fichero_redes, solo=None):
    """Las órdenes `ajuste` y `prueba`."""
    temperaturas = [float(t) for t in temperaturas.split(",")]
    comienzos = lee_json("comienzos.json")[grupo]
    redes = lee_json(fichero_redes)
    resultado = {}
    hora_inicio = time.time()
    for cosa in cosas_comunes(solo):
        red = Red(redes[cosa.fichero]["fichero"])
        suyos = [comienzo for comienzo in comienzos if comienzo["f"] == cosa.fichero]
        semilla = 2612 * 1000 + cosa.numero + (500 if grupo == "prueba" else 0)
        with torch.no_grad():
            intentos = termina(
                red,
                [comienzo["d"][: comienzo["k"]] for comienzo in suyos],
                redes[cosa.fichero]["esc"],
                temperaturas,
                int(copias),
                torch.Generator().manual_seed(semilla),
            )
        for comienzo, sus_intentos in zip(suyos, intentos):
            resultado[comienzo["i"]] = sus_intentos
        print(cosa.fichero, round(time.time() - hora_inicio), flush=True)
    with open(salida, "wb") as fichero:
        pickle.dump(dict(temps=temperaturas, cop=int(copias), res=resultado), fichero)


def mide(fichero_intentos, salida, cual_juez="numpy"):
    """Por cada temperatura (temp), qué parte de los dibujos de ajuste reconoce el juez, de 0 a 1:
        uno       con un intento, de media entre todas las copias
        algunos   si bastara con que reconociera una de las copias
        y, con cada una de las REGLAS, cuando sketch-rnn elige una de las copias con su propia nota
    Además:
        acaban    qué parte de los intentos da ella por acabados
        puntos    cuántos añade cada intento, de media
    """
    juez = carga_juez(cual_juez)
    with open(busca(fichero_intentos), "rb") as fichero:
        dibujado = pickle.load(fichero)
    intentos_de = dibujado["res"]
    comienzos = [c for c in lee_json("comienzos.json")["ajuste"] if c["i"] in intentos_de]
    empezados = [comienzo["d"][: comienzo["k"]] for comienzo in comienzos]
    cosas = [comienzo["c"] for comienzo in comienzos]
    print(
        "comienzo sin terminar",
        reconoce(juez, empezados, cosas).mean().round(3),
        "dibujo de la persona",
        reconoce(juez, [comienzo["d"] for comienzo in comienzos], cosas).mean().round(3),
    )
    medidas = []
    for t, temperatura in enumerate(dibujado["temps"]):
        intentos = [intentos_de[comienzo["i"]][t] for comienzo in comienzos]
        todos = [intento for suyos in intentos for intento in suyos]
        aciertos = reconoce(
            juez,
            [
                empezado + intento["p"]
                for empezado, suyos in zip(empezados, intentos)
                for intento in suyos
            ],
            [cosa for cosa, suyos in zip(cosas, intentos) for _ in suyos],
        ).reshape(len(comienzos), -1)
        medida = dict(
            temp=temperatura,
            uno=round(float(aciertos.mean()), 4),
            algunos=round(float(aciertos.any(1).mean()), 4),
            acaban=round(float(np.mean([intento["fin"] for intento in todos])), 3),
            puntos=round(float(np.mean([len(intento["p"]) for intento in todos])), 1),
        )
        for regla in REGLAS:
            elegidos = [elige(c, suyos, regla) for c, suyos in zip(comienzos, intentos)]
            medida[regla] = round(float(aciertos[np.arange(len(comienzos)), elegidos].mean()), 4)
        medidas.append(medida)
        print(medida, flush=True)
    guarda_json(salida, medidas)


if __name__ == "__main__":
    argumentos = sys.argv[1:]
    if argumentos[:1] in (["ajuste"], ["prueba"]) and len(argumentos) in (5, 6):
        dibuja(*argumentos)
    elif argumentos[:1] == ["mide"] and len(argumentos) in (3, 4):
        mide(*argumentos[1:])
    else:
        raise SystemExit(__doc__)
