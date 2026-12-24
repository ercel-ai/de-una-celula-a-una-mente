# De las salidas en bruto de cada prueba a los trozos que usa hazdatos.py: memoria, juez, descartados, rival y cómo aprende. Las cifras salen de los resultados, menos tres escritas a mano en el texto del juez: 89,6 (registros/juez/juez_np.txt) y 309 de 380 (resultados/a-ciegas/resultado/despues.txt). d_practica.json no sale de aquí: está escrito a mano con las cifras de resultados/a-ciegas y de registros/noche/a-ciegas; las cuenta otra vez pruebas/dibujo.test.mjs
import json, re, os, numpy as np

esc = lambda f, o: json.dump(o, open(f, "w"), ensure_ascii=False)
z = np.load("junta.npz")
R, I = z["R"], z["I"]
pc = lambda x: round(100 * float(x), 1)
P = [15, 25, 50, 75, 100]
# memoria: mide_memoria.js
t = open("memoria5.txt").read()
g = lambda k: [
    float(x)
    for x in re.search(k + r" dibujos/s.*mediana ([\d.]+) \| miles.*mediana ([\d.]+)", t).groups()
]
con, sin = g("con"), g("sin")
esc(
    "d_memoria.json",
    dict(
        problema="Para poner cada punto, la red tiene que haber leído todo el dibujo hasta ahí. Hecho de la forma directa, lo relee entero cada vez y no da tiempo a imaginar casi nada.",
        decision="Memoria. Tu trazo se lee una sola vez y todos los dibujos salen de esa lectura; cada uno recuerda lo suyo y solo calcula el punto nuevo.",
        con=round(con[0]),
        sin=round(sin[0], 1),
        unidad="dibujos por segundo",
        que="dibujos terminados por segundo en un solo hilo",
        casos="mediana de cinco tandas alternadas",
        multiplicaciones=dict(
            con=con[1], sin=sin[1], unidad="miles de millones de multiplicaciones por segundo"
        ),
        porDibujo=dict(
            con=round(con[1] * 1000 / con[0]),
            sin=round(sin[1] * 1000 / sin[0]),
            unidad="millones de multiplicaciones por dibujo",
        ),
        nota="El procesador trabaja lo mismo en los dos casos. Los dibujos salen idénticos, bit a bit: la memoria no cambia lo que dibuja, solo lo que cuesta. Medido en un núcleo de servidor a 2,1 GHz con el mismo motor que usa esta página, 24 dibujos a la vez.",
    ),
)
# juez distinto: juzga.py
j = json.load(open("juez_crudo.json"))
f = [dict(intentos=x["intentos"], valor=x["valor"]) for x in j["filas"]]
pag = next(x for x in f if x["intentos"] == 48)
ant = next(
    x["valor"] for x in json.load(open("sin_mirar/juez_crudo.json"))["filas"] if x["intentos"] == 48
)
co = lambda x: str(x).replace(".", ",")
per, vie, aho = co(j["personas"]), co(ant), co(pag["valor"])
esc(
    "d_juez.json",
    dict(
        problema="Al primer intento, muchos dibujos no se entienden.",
        decision="Que haga varios, se ponga nota y enseñe uno. Empieza varios dibujos a la vez, a medias abandona los que prometen menos y sigue por varios caminos los que prometen más. A los ocho con mejor nota los vuelve a mirar enteros, sin decirse qué quería dibujar, y baja la nota a los que ni ella reconoce.",
        con=pag["valor"],
        sin=f[0]["valor"],
        unidad="% de dibujos que reconoce otra IA",
        que="dibujos que reconoce un juez distinto: otra red, entrenada aparte, que solo ve la foto del dibujo acabado",
        casos=j["casos"],
        filas=f,
        personas=j["personas"],
        descubrio=dict(
            antes=ant,
            ahora=pag["valor"],
            t=f"El juez encontró un fallo nuestro: eligiendo solo por la nota que se pone ella, algunos dibujos quedaban bonitos y no se entendían. Ahora también los vuelve a mirar: de {str(ant).replace('.',',')} a {str(pag['valor']).replace('.',',')} de cada 100.",
        ),
        juez=dict(numeros=1618016, acierta=j["juezEn25600"], casos=25600),
        nota=f"Se le da la primera cuarta parte de 1.024 dibujos que no ha visto, cuatro de cada cosa, y se le dice qué tiene que ser. «Sin» es enseñar el primer intento. Lo que sube es hacer varios y elegir uno. Eligiendo solo por la nota ya pasa de {co(f[0]['valor'])} a {vie}, pero la regla sencilla de la primera sube más: con esta misma red, haciendo 32 y quedándose con el que mejor reconoce, el juez reconoce 89,6 de cada 100. Se midió después de cerrar la regla. Lo que mejora con la regla nueva es lo que dicen los revisores, y eso se midió con otros dibujos, los de los 32 comienzos de la prueba a ciegas: la prefieren 309 veces de 380. Ahí el juez reconoce casi lo mismo con las dos reglas, 90,6 y 92,2. Los 1.024 dibujos, terminados por las personas que los empezaron, el juez los reconoce {per} de cada 100 veces. Que la red saque más no quiere decir que dibuje mejor: elige los más típicos. El juez no ha entrenado la red, pero por él se cambió la regla, que antes elegía solo por la nota. Se vio en estos mismos 1.024 dibujos, así que el {aho} no es independiente. La página empieza 48 dibujos de su idea favorita en un ordenador con seis núcleos o más, y 32 en los demás y en los móviles.",
    ),
)
# descartados por el juego: desc/exdesc.js
o = np.array(
    [
        [r[2 + 3 * k] for k in range(5)]
        for i in range(4)
        for r in json.load(open(f"desc/exd{i}.json"))
    ]
)
w = 0.073
esc(
    "descartados.json",
    dict(
        t="El examen solo usa dibujos que el juego de Google reconoció cuando se hicieron. Los que no reconoció (7 de cada 100) se quitaron antes de entrenar. Con esos acierta mucho menos.",
        casos=len(o),
        proporcion=7.3,
        casosProporcion=338951,
        filas=[
            dict(
                que=f"con el {P[k]} % del dibujo",
                valor=pc((o[:, k] < 1).mean()),
                tres=pc((o[:, k] < 3).mean()),
                juntos=pc((1 - w) * (R[:, k] < 1).mean() + w * (o[:, k] < 1).mean()),
            )
            for k in range(5)
        ],
        nota="«juntos» es lo que saldría con los dibujos tal como llegaron, mezclando los dos grupos en su proporción. 20 descartados de cada una de las 256 cosas.",
    ),
)
# el rival no cambia: lo que cambia es la red, con los mismos 5.120
c = json.load(open("rival_crudo.json"))
p = I % 100 < 20
esc(
    "rival.json",
    dict(
        que="Buscar, entre un millón de dibujos guardados, los que más se parecen a lo que lleva dibujado",
        casos=int(p.sum()),
        guardados=1024000,
        mbGuardados=803,
        filas=[
            dict(
                que=f"con el {P[k]} % del dibujo",
                rival=max(x["1"], x["20"], x["50"]),
                vecino=x["1"],
                red=pc((R[p, k] < 1).mean()),
            )
            for k, x in enumerate(c)
        ],
        nota="4.000 dibujos de cada cosa, de los mismos con los que entrenó la red, como fotos de 28x28 puntos. «vecino» es fiarse del más parecido; «rival», lo mejor que sale votando entre los 20 o los 50 más parecidos. Es una búsqueda sencilla, no la mejor posible. La red no guarda ningún dibujo: ocupa 3,4 MB.",
    ),
)
# cómo aprende: aprende.js; la última columna, elige48.js
if os.path.exists("aprende_crudo.json"):
    from sys import path

    path.insert(0, "trabajo/")
    from clases import ES

    a = json.load(open("aprende_crudo.json"))
    el = json.load(open("elige48.json"))
    esc(
        "aprende.json",
        dict(
            elige=dict(intentos=el["intentos"], trazos=el["t"]),
            t="El mismo encargo en ocho momentos de su entrenamiento, siempre al primer intento y con el mismo azar.",
            clases=[ES.index(q) for q in a["Q"]],
            momentos=[dict(dibujos=x["dibujos"], trazos=x["t"][:: len(a["SE"])]) for x in a["o"]],
            nota="Las seis cosas y la tirada las hemos elegido nosotros: es la segunda de tres. Los primeros momentos salen de repetir el principio del entrenamiento con las mismas órdenes, porque la primera vez no se guardaron fotos tan pronto. El penúltimo es justo antes de practicar y el último, el de la red que usa esta página, después: la red termina dibujos, otra red les pone nota y aprende cuáles son los buenos. La última columna es esa misma red, pero trabajando como en esta página: con la misma tirada empieza 48 dibujos, deja a medias los que van mal, vuelve a mirar los ocho mejores y enseña uno. Es lo que salió a la primera. En móviles y en ordenadores de pocos núcleos empieza 32.",
        ),
    )
