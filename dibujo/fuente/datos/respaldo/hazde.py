"""De las salidas en bruto de cada prueba a los trozos que usa hazdatos.py.

    python3 hazde.py

Lee y deja, donde se lance:
    d_memoria.json     de memoria.txt, de mide_memoria.js con la tercera red y la segunda
                       (registros/premio/). Vale la primera que sale, que es la tercera: era la de
                       la página, y por eso el texto dice «la red de ahora». La noche de la segunda
                       red se midió ella sola, en memoria5.txt
    d_juez.json        de juez_crudo.json, de juzga.py, y sin_mirar/juez_crudo.json, lo mismo sin
                       releer los dibujos
    descartados.json   de desc/exd0.json a exd3.json, de exdesc.js, y junta.npz, de junta.py
    rival.json         de rival_crudo.json, de rival.py, y junta.npz
    aprende.json       de aprende_crudo.json, de aprende.js, y elige48.json, de elige48.js, si están
Las cifras salen de los resultados, menos tres escritas a mano en el texto del juez: 89,6
(registros/juez/juez_np.txt) y 309 de 380 (resultados/a-ciegas/resultado/despues.txt).
d_practica.json, d_premio.json y d_variedad.json no salen de aquí: están escritos a mano con las
cifras de resultados/a-ciegas y registros/noche/a-ciegas, el primero, de resultados/primer-intento, el
segundo, y de resultados/variedad, el tercero.
Las cuentan otra vez las pruebas del repositorio.
"""

import json
import os
import re
import sys

import numpy as np

CORTES = [15, 25, 50, 75, 100]  # % de lo pintado
DESCARTADOS = 0.073  # la parte de los dibujos que el juego no reconoció

junta = np.load("junta.npz")
# por dibujo del examen y corte, cuántas clases ve la red más probables que la buena
delante, numero = junta["R"], junta["I"]


def deja(fichero, trozo):
    json.dump(trozo, open(fichero, "w"), ensure_ascii=False)


def en_cien(parte):
    return round(100 * float(parte), 1)


def dos_cifras(numero):
    """Redondea a dos cifras: 4.607 son 4.600. Lo medido no tiene más."""
    return int(float(f"{numero:.1e}"))


def con_coma(cifra):
    return str(cifra).replace(".", ",")


def memoria():
    texto = open("memoria.txt").read()

    def medianas(cual):
        """Dibujos por segundo y miles de millones de multiplicaciones por segundo."""
        patron = cual + r" dibujos/s.*mediana ([\d.]+) \| miles.*mediana ([\d.]+)"
        return [float(cifra) for cifra in re.search(patron, texto).groups()]

    con, sin = medianas("con"), medianas("sin")
    return dict(
        problema="Para poner cada punto, la red tiene que haber leído todo el dibujo hasta ahí. "
        "Hecho de la forma directa, lo relee entero cada vez y no da tiempo a imaginar casi nada.",
        decision="Memoria. Tu trazo se lee una sola vez y todos los dibujos salen de esa lectura; "
        "cada uno recuerda lo suyo y solo calcula el punto nuevo.",
        con=round(con[0]),
        sin=round(sin[0], 1),
        unidad="dibujos por segundo",
        que="dibujos terminados por segundo en un solo hilo",
        casos="mediana de cinco tandas alternadas",
        multiplicaciones=dict(
            con=con[1], sin=sin[1], unidad="miles de millones de multiplicaciones por segundo"
        ),
        porDibujo=dict(
            con=dos_cifras(con[1] * 1000 / con[0]),
            sin=dos_cifras(sin[1] * 1000 / sin[0]),
            unidad="millones de multiplicaciones por dibujo",
        ),
        nota="El procesador hace en los dos casos parecidas multiplicaciones por segundo; sin la memoria, cada dibujo necesita muchas más. Los dibujos salen idénticos, bit a "
        "bit: la memoria no cambia lo que dibuja, solo lo que cuesta. Medido con la red de ahora, en "
        "un núcleo de servidor y con el mismo motor que usa esta página, 24 dibujos a la vez.",
    )


def con_48(juzgado):
    """Lo que reconoce el juez con 48 intentos, los de la página, en %."""
    return next(fila["valor"] for fila in juzgado["filas"] if fila["intentos"] == 48)


def juez():
    juzgado = json.load(open("juez_crudo.json"))
    filas = [dict(intentos=fila["intentos"], valor=fila["valor"]) for fila in juzgado["filas"]]
    al_primero = filas[0]["valor"]
    ahora = con_48(juzgado)
    antes = con_48(json.load(open("sin_mirar/juez_crudo.json")))  # eligiendo solo por la nota
    return dict(
        problema="Al primer intento, muchos dibujos no se entienden.",
        decision="Que haga varios, se ponga nota y enseñe uno. Empieza varios dibujos a la vez, a "
        "medias abandona los que prometen menos y sigue por varios caminos los que prometen más. A "
        "los ocho con mejor nota los vuelve a mirar enteros, sin decirse qué quería dibujar, y "
        "baja la nota a los que ni ella reconoce.",
        con=ahora,
        sin=al_primero,
        unidad="% de dibujos que reconoce otra IA",
        que="dibujos que reconoce un juez distinto: otra red, entrenada aparte, que solo ve la "
        "foto del dibujo acabado",
        casos=juzgado["casos"],
        filas=filas,
        personas=juzgado["personas"],
        descubrio=dict(
            antes=antes,
            ahora=ahora,
            t="El juez encontró un fallo nuestro: eligiendo solo por la nota que se pone ella, "
            "algunos dibujos quedaban bonitos y no se entendían. Ahora también los vuelve a mirar: "
            f"de {con_coma(antes)} a {con_coma(ahora)} de cada 100.",
        ),
        juez=dict(numeros=1618016, acierta=juzgado["juezEn25600"], casos=25600),
        nota="Se le da el primer cuarto de cada uno de 1.024 dibujos que no ha visto, cuatro de cada "
        "cosa, y se le dice qué tiene que ser. «Sin» es enseñar el primer intento. Lo que sube es "
        "hacer varios y elegir uno. Eligiendo solo por la nota ya pasa de "
        f"{con_coma(al_primero)} a {con_coma(antes)}, pero la regla sencilla de la primera sube "
        "más: con esta misma red, haciendo 32 y quedándose con el que mejor reconoce, el juez "
        "reconoce 89,6 de cada 100. Se midió después de cerrar la regla. Lo que mejora con la "
        "regla nueva es lo que dicen los revisores, y eso se midió con otros dibujos, los de los "
        "32 comienzos de la prueba a ciegas: la prefieren 309 veces de 380. Ahí el juez reconoce "
        "casi lo mismo con las dos reglas, 90,6 y 92,2. Los 1.024 dibujos, terminados por las "
        f"personas que los empezaron, el juez los reconoce {con_coma(juzgado['personas'])} de cada "
        "100 veces. Que la red saque más no quiere decir que dibuje mejor: elige los más típicos. "
        "El juez no ha entrenado la red, pero por él se cambió la regla, que antes elegía solo por "
        f"la nota. Se vio en estos mismos 1.024 dibujos, así que el {con_coma(ahora)} no es "
        "independiente. La página empieza 48 dibujos de su idea favorita en un ordenador con seis "
        "núcleos o más, y 32 en los demás y en los móviles.",
    )


def descartados():
    delante_descartados = np.array(
        [
            [fila[2 + 3 * k] for k in range(5)]
            for i in range(4)
            for fila in json.load(open(f"desc/exd{i}.json"))
        ]
    )

    def fila(k):
        suyos = delante_descartados[:, k]
        del_examen = (1 - DESCARTADOS) * (delante[:, k] < 1).mean()
        return dict(
            que=f"con el {CORTES[k]} % del dibujo",
            valor=en_cien((suyos < 1).mean()),
            tres=en_cien((suyos < 3).mean()),
            juntos=en_cien(del_examen + DESCARTADOS * (suyos < 1).mean()),
        )

    return dict(
        t="El examen solo usa dibujos que el juego de Google reconoció cuando se hicieron. Los que "
        "no reconoció (7 de cada 100) se quitaron antes de entrenar. Con esos acierta mucho menos.",
        casos=len(delante_descartados),
        proporcion=7.3,
        casosProporcion=338951,
        filas=[fila(k) for k in range(5)],
        nota="«juntos» es lo que saldría con los dibujos tal como llegaron, mezclando los dos "
        "grupos en su proporción. 20 descartados de cada una de las 256 cosas.",
    )


def rival():
    """El rival no cambia: lo que cambia es la red, con los mismos 5.120."""
    mismos = numero % 100 < 20
    return dict(
        que="Buscar, entre un millón de dibujos guardados, los que más se parecen a lo que lleva "
        "dibujado",
        casos=int(mismos.sum()),
        guardados=1024000,
        mbGuardados=803,
        filas=[
            dict(
                que=f"con el {CORTES[k]} % del dibujo",
                rival=max(corte["1"], corte["20"], corte["50"]),
                vecino=corte["1"],
                red=en_cien((delante[mismos, k] < 1).mean()),
            )
            for k, corte in enumerate(json.load(open("rival_crudo.json")))
        ],
        nota="4.000 dibujos de cada cosa, de los mismos con los que entrenó la red, como fotos de "
        "28x28 puntos. «vecino» es fiarse del más parecido; «rival», lo mejor que sale votando "
        "entre los 20 o los 50 más parecidos. Es una búsqueda sencilla, no la mejor posible. La "
        "red no guarda ningún dibujo: ocupa 3,4 MB.",
    )


def aprende():
    sys.path.insert(0, "trabajo/")
    from clases import ES

    crudo = json.load(open("aprende_crudo.json"))
    elegido = json.load(open("elige48.json"))
    semillas = len(crudo["SE"])
    return dict(
        elige=dict(intentos=elegido["intentos"], trazos=elegido["t"]),
        t="El mismo encargo en ocho momentos de su entrenamiento, siempre al primer intento y con "
        "el mismo azar.",
        clases=[ES.index(cosa) for cosa in crudo["Q"]],
        # de cada cosa, el dibujo de la primera semilla
        momentos=[
            dict(dibujos=momento["dibujos"], trazos=momento["t"][::semillas])
            for momento in crudo["o"]
        ],
        nota="Las seis cosas y la tirada las hemos elegido nosotros: es la segunda de tres. Los "
        "primeros momentos salen de repetir el principio del entrenamiento con las mismas órdenes, "
        "porque la primera vez no se guardaron fotos tan pronto. El penúltimo es justo antes de "
        "practicar y el último, el de la red que usa esta página, después: la red termina dibujos, "
        "otra red les pone nota y aprende cuáles son los buenos. La última columna es esa misma "
        "red, pero trabajando como en esta página: con la misma tirada empieza 48 dibujos, deja a "
        "medias los que van mal, vuelve a mirar los ocho mejores y enseña uno. Es lo que salió a "
        "la primera. En móviles y en ordenadores de pocos núcleos empieza 32.",
    )


deja("d_memoria.json", memoria())
deja("d_juez.json", juez())
deja("descartados.json", descartados())
deja("rival.json", rival())
if os.path.exists("aprende_crudo.json"):
    deja("aprende.json", aprende())
