# Junta lo medido (motor/d_*.json, cuadernos del entrenamiento) en datos.js para el respaldo
import json, re, glob, os

S = "./"
M = S + "motor/"
J = lambda n: json.load(open(M + n))
ex, su, cu, po, pa, co, ct = [
    J("d_%s.json" % n) for n in "examen suelos curva posturas pasos corta controles".split()
]
# cuadernos de los cinco tramos que quedaron en la red final: minuto en que empieza cada uno y hora de reloj
tr = [("f", 0), ("g", 5.7), ("h", 10.0), ("k", 12.0), ("k2", 18.0)]
pts = []
for n, o in tr:
    for l in open(M + "run/%s.log" % n):
        g = re.search(r"([\d.]+)M.*? 5:(-?[\d.]+) .*suelta (-?[\d.]+).*min ([\d.]+)", l)
        if g:
            pts.append((round(o + float(g[4]), 1), float(g[2]), float(g[3]), float(g[1])))
V = lambda k, d=ex: d[k]


def fila(que, k, d=ex, **m):  # m: nota
    r = d[k]
    return dict(
        que=que,
        valor=r["media"],
        mediana=r["mediana"],
        min=r["min"],
        max=r["max"],
        p10=r["p10"],
        p90=r["p90"],
        casos=r["casos"],
        parados=r["parados"],
        valores=r["valores"],
        **m
    )


MO = lambda n: json.load(open(S + "mon/%s.json" % n))


def monta(que, f, nota, espera):
    d = MO(f)
    b = sorted(t for t in d["tiempos"] if t < 99)
    assert len(b) == d["bien"] and (not b or max(b) <= d["limite"])
    return dict(
        que=que,
        bien=len(b),
        total=d["total"],
        mediana=d["mediana"] if b else None,
        min=min(b) if b else None,
        max=max(b) if b else None,
        unidad="s",
        espera=espera,
        limite=d["limite"],
        ayudas=bool(d["ayuda"]),
        antes=dict(hasta=9, bien=sum(t <= 9 for t in b), que="en los primeros 9 segundos"),
        valores=b,
        nota=nota,
        **({"porPatas": dict(zip(("4", "5", "6"), d["porPatas"]))} if d.get("porPatas") else {})
    )


es = lambda x, d=2: ("%.*f" % (d, x)).replace(".", ",")
c = ex
N = 192
dec = [
    dict(
        problema="De 10 a 19 piezas tienen que ponerse de acuerdo para andar.",
        decision="Cada pieza lee la memoria de las que toca. Las patas no se hablan entre sí: todo pasa por el centro, que lleva la misma red.",
        con=V("sorteados_5")["media"],
        sin=V("sorteados_sin")["media"],
        unidad="m/s",
        casos=N,
        que="velocidad media, si se le pide 1 m/s",
        valoresCon=V("sorteados_5")["valores"],
        valoresSin=V("sorteados_sin")["valores"],
        nota="Es la misma red, ya entrenada, con el cable cortado: no otra entrenada sin mensajes. Sin ellos, %d de %d casi se paran. Y no basta con que llegue algo: con los mensajes de otro cuerpo va a %s."
        % (V("sorteados_sin")["parados"], N, es(ct["ajenos"]["media"])),
        control=dict(
            que="con los mensajes de otro cuerpo",
            valor=ct["ajenos"]["media"],
            parados=ct["ajenos"]["parados"],
            valores=ct["ajenos"]["valores"],
        ),
        grados=[
            dict(oye=float(k[7:]), v=co[k]["media"], parados=co[k]["parados"], casos=co[k]["casos"])
            for k in co
            if k.startswith("nervio")
        ],
        notaGrados="Aquí se bajan los mensajes en marcha, tras 6 segundos andando, y se mide de los 2 a los 12 segundos después. Por eso el cero no coincide con el examen, donde nunca los tuvo.",
        alCortar=dict(
            ejex="segundos",
            ejey="m/s",
            corta=6,
            devuelve=9,
            x=[p[0] for p in co["corta"]],
            y=[p[1] for p in co["corta"]],
            alto=[p[2] for p in co["corta"]],
            casos=192,
        ),
    )
]
if os.path.exists(M + "d_ensayos.json"):
    E = J("d_ensayos.json")
    dec += E.get("decisiones", [])
    if "notaMensajes" in E:
        dec[0]["nota"] += " " + E["notaMensajes"]
    if "desdeCero" in E:
        dec[0]["desdeCero"] = E["desdeCero"]
dec.append(
    dict(
        problema="Con las rodillas cruzadas, si la red nueva no tantea, %d de 192 cuerpos casi se paran."
        % V("sorteados_cruz2seco")["parados"],
        decision="Se le deja el mismo punto de azar con el que practicó: 0,165 en cada gesto.",
        con=V("sorteados_cruz2")["media"],
        sin=V("sorteados_cruz2seco")["media"],
        unidad="m/s",
        casos=N,
        que="velocidad media con las rodillas cruzadas, tras volver a practicar",
        valoresCon=V("sorteados_cruz2")["valores"],
        valoresSin=V("sorteados_cruz2seco")["valores"],
        nota="Con seis patas y sin azar es peor: %d de 192 casi se paran. Y al aprender esto olvida lo anterior: con las rodillas bien, esta red va a %s m/s. Al descruzarlas, la pieza vuelve a poner la red de antes."
        % (ct["cruz6_seco"]["parados"], es(ct["cruz_vuelta"]["media"])),
    )
)
F = [
    fila("5 patas", "sorteados_5"),
    fila("Recién perdida una", "sorteados_quita1"),
    fila("Recién perdidas dos", "sorteados_quita2"),
    fila("Recién perdidas tres", "sorteados_quita3"),
    fila("Sin mensajes entre piezas", "sorteados_sin"),
    fila("Con los mensajes de otro cuerpo", "ajenos", ct),
    fila("Rodillas cruzadas, sin practicar", "sorteados_cruz"),
    fila(
        "Rodillas cruzadas y 13,5 minutos más de práctica",
        "sorteados_cruz2",
        nota="Con un poco de azar en cada gesto (0,165), el mismo con el que practicó. Sin él va a %s m/s y %d de 192 casi se paran."
        % (es(V("sorteados_cruz2seco")["media"]), V("sorteados_cruz2seco")["parados"]),
    ),
    fila("6 patas", "sorteados_6"),
    fila("4 patas de nacimiento", "sorteados_4"),
    fila("3 patas de nacimiento", "sorteados_3"),
    fila(
        "Hielo",
        "sorteados_hielo",
        nota="Cuanto menos roza el suelo, más deprisa va: %s m/s con mucho roce y %s en hielo. También practicó en hielo."
        % (es(ct["roce_1.2"]["media"]), es(ct["roce_0.16"]["media"])),
    ),
    fila("Gravedad de la Luna", "sorteados_luna"),
    fila("Empieza volcada", "sorteados_volcada"),
    fila("Las mismas colinas, con altura al azar entre nada y toda", "mezcla", ct),
    fila("Las mismas colinas a altura al azar, sin mensajes", "mezcla_sin", ct),
    fila("Colinas", "suelo_colinas", su),
    fila("Escalones", "suelo_escalones", su),
]
D = dict(
    frase="Aprende a andar y se vuelve a montar.",
    cifras=[
        dict(v="1536", que="cuerpos practicando a la vez"),
        dict(v="25 días", que="de práctica, sumando los 1536 cuerpos: 23 minutos cada uno"),
        dict(v="8690", que="números, los mismos en cada pieza del cuerpo"),
    ],
    aprendio=dict(
        texto="No ha visto a nadie andar. Practicó con cuerpos sorteados de 3 a 6 patas, de distinto tamaño y fuerza, en llano, cuestas, escalones y hielo, con empujones y patas que se caían. Se le premia por ir hacia donde se le pide, alta y derecha, y por levantar los pies al dar pasos. Se le resta por arrastrarlos, malgastar fuerza y apartarse de una postura de reposo elegida a mano. El orden de los pasos no se lo ha dibujado nadie.",
        muestra=dict(
            tipo="posturas",
            orden="centro x,y,z y, por pata, cadera, rodilla, tobillo y pie; en centímetros",
            fps=po["posturas"][0]["fps"],
            nota="Grabadas con el azar que llevaban los gestos en ese momento del entrenamiento.",
            momentos=[
                dict(min=p["min"], azar=p["azar"], cuadros=p["cuadros"]) for p in po["posturas"]
            ],
        ),
    ),
    curva=[
        dict(
            nombre="andar",
            x=[p[0] for p in pts],
            y=[round(p[1] * 100) for p in pts],
            millones=[p[3] for p in pts],
            ejex="minutos de entrenamiento",
            ejey="% de la velocidad que se le pide, con 5 patas",
            marcas=[
                dict(x=3.6, t="empiezan las cuestas y los empujones"),
                dict(x=10, t="entran mundos con solo patas sueltas"),
                dict(x=12, t="cambia cómo se puntúa a las patas sueltas"),
                dict(x=18, t="menos azar en los gestos"),
            ],
            fecha="23 de diciembre de 2026, de 15:57 a 16:36 (hora universal)",
            nota="Del cuaderno del entrenamiento, medido mientras practica: con azar en los gestos y un terreno que se va complicando, por eso no llega al 100. Son los cinco tramos que quedaron en la red final; los intentos descartados no están aquí, están en los registros.",
        ),
        dict(
            nombre="pata suelta",
            x=[p[0] for p in pts],
            y=[p[2] for p in pts],
            ejex="minutos de entrenamiento",
            ejey="metros por segundo de una pata suelta",
            marcas=[dict(x=12, t="cambia cómo se puntúa a las patas sueltas")],
            nota="El mismo cuaderno. Hasta el minuto 10 solo practicaban las patas que se rompían en marcha. Del 10 al 12 ya había mundos enteros de patas sueltas y seguían sin aprender. En el 12 se cambiaron nueve cosas a la vez (premio, castigos, reparto de mundos y ajustes), así que no sabemos cuál lo arregló.",
        ),
        dict(
            nombre="rodillas cruzadas",
            x=[p["min"] for p in cu["cruzadas"]],
            y=[p["v"] for p in cu["cruzadas"]],
            p10=[p["p10"] for p in cu["cruzadas"]],
            p90=[p["p90"] for p in cu["cruzadas"]],
            ejex="minutos de práctica con las rodillas cruzadas",
            ejey="metros por segundo",
            marcas=[],
            fecha="23 de diciembre de 2026, de 16:41 a 16:56 (hora universal)",
            nota="Medido después, sobre los pesos guardados: 48 cuerpos en cada punto, se pide 1 m/s, con el azar que se le deja puesto.",
        ),
        dict(
            nombre="sin azar, en llano",
            x=[p["min"] for p in cu["curva"]],
            y=[p["v"] for p in cu["curva"]],
            p10=[p["p10"] for p in cu["curva"]],
            p90=[p["p90"] for p in cu["curva"]],
            parados=[p["parados"] for p in cu["curva"]],
            ejex="minutos de entrenamiento",
            ejey="metros por segundo, si se le pide 1",
            marcas=[],
            nota="Los pesos guardados, examinados después sin azar en los gestos y en llano: 48 cuerpos en cada punto. Hay momentos en que sin ese azar muchas se paran: 14 de 48 en el minuto 18 y 34 de 48 en el 28. La red del minuto 12 ya andaba más deprisa que la final, %s m/s frente a %s; el resto del tiempo fue para enseñar a la pata suelta y quitar azar."
            % (es(ct["min12"]["media"]), es(V("sorteados_5")["media"]))
            + "",
        ),
    ],
    decisiones=dec,
    examen=dict(
        pregunta="¿A qué velocidad va si se le pide 1 metro por segundo?",
        unidad="m/s",
        condiciones="192 cuerpos por caso, sorteados con semillas que no se usaron al practicar: tamaño (de 0,85 a 1,15 veces), largo de cada tramo (de 0,82 a 1,2), sitio de cada pata, fuerza (de 0,85 a 1,2) y roce con el suelo (de 0,5 a 1,2); el peso sale de las medidas. Están dentro de los márgenes con los que practicó. Es una sola red, de un solo entrenamiento que se paró a mano: son 192 cuerpos distintos, no 192 redes. Suelo llano salvo donde se dice; colinas y escalones son un solo terreno cada uno, el de la pieza. Sin azar en los gestos, menos en «rodillas cruzadas y 13,5 minutos más». Se les deja arrancar 6 segundos y se mide durante 10; con patas recién perdidas, de los 2 a los 10 segundos después. «Casi parados»: menos de 0,2 m/s. Cada punto es un cuerpo.",
        filas=F,
        condicionesMontaje="100 intentos por caso con el cuerpo de la página, en llano, sin otras criaturas y andando tras una luz que pasea. Para arrancar una pata, cuerpos de 4, 5 y 6 patas. Sin ayudas quiere decir que el programa no empuja a nadie y que el imán alcanza siempre lo mismo. Sí se dan hechos la dirección hacia el cuerpo y ese imán, que engancha a medio metro. Con las ayudas de la pieza, a la que se atasca se la empuja y, pasados 9 segundos, el imán alcanza cada vez más, hasta 0,9 metros.",
        montaje=[
            monta(
                "Desmontada entera, se vuelve a montar",
                "arma_sola",
                "Sin ayudas. Los primeros 2,4 segundos las patas no se pueden enganchar.",
                2.4,
            ),
            monta(
                "Lo mismo, con los mensajes cortados",
                "arma_mudo_sola",
                "Sin ayudas. La misma red, sin mensajes entre piezas desde que se desmonta.",
                2.4,
            ),
            monta(
                "Lo mismo, con la red de las patas apagada",
                "arma_off_sola",
                "Sin ayudas. Las patas no mueven sus músculos: el imán solo no basta.",
                2.4,
            ),
            monta(
                "Le arrancan una pata y la pata vuelve",
                "vuelta_sola",
                "Sin ayudas. Los primeros 5 segundos no se puede enganchar. A los 4,4 segundos el cuerpo también va a su encuentro.",
                5,
            ),
            monta(
                "Lo mismo, con los mensajes cortados",
                "vuelta_mudo_sola",
                "Sin ayudas. La misma red, sin mensajes entre piezas desde que se le arranca.",
                5,
            ),
            monta(
                "Lo mismo, con la red de esa pata apagada",
                "vuelta_off_sola",
                "Sin ayudas. La pata no se mueve: es el cuerpo el que va a buscarla.",
                5,
            ),
            monta(
                "Si el cuerpo se va y no la espera, la pata lo alcanza",
                "lejos",
                "Con las ayudas de la pieza. La luz está tan lejos que el cuerpo no para de andar. Con seis patas corre más y la pata casi nunca lo alcanza: 2 de 33.",
                5,
            ),
            monta(
                "Desmontada entera, con las ayudas de la pieza",
                "arma",
                "Lo que se ve en la obra.",
                2.4,
            ),
            monta(
                "Con las ayudas y los mensajes cortados",
                "arma_mudo",
                "Ninguna antes de los 9 segundos.",
                2.4,
            ),
            monta(
                "Con las ayudas y la red de las patas apagada",
                "arma_off",
                "Ninguna antes de los 9 segundos.",
                2.4,
            ),
            monta(
                "Le arrancan una pata, con las ayudas de la pieza",
                "vuelta",
                "Lo que se ve en la obra.",
                5,
            ),
            monta("Una pata, con las ayudas y los mensajes cortados", "vuelta_mudo", "", 5),
            monta("Una pata, con las ayudas y su red apagada", "vuelta_off", "", 5),
        ],
        pasos=dict(
            que="En un solo cuerpo, qué patas pisan, 30 veces por segundo durante 5 segundos",
            antes=pa["pasos"]["antes"],
            despues=pa["pasos"]["despues"],
            quitada=pa["pasos"]["quitada"],
        ),
    ),
    falla=[
        dict(
            t="Con dos patas menos, %d de %d casi se paran."
            % (c["sorteados_quita2"]["parados"], N),
            muestra=dict(
                tipo="posturas",
                que="la que peor salió de 48: %s m/s" % es(po["peor2"]["v"]),
                sueltas=po["peor2"]["sueltas"],
                fps=po["peor2"]["fps"],
                cuadros=po["peor2"]["cuadros"],
            ),
        ),
        dict(
            t="En colinas va a %s m/s y %d de %d casi se paran."
            % (es(su["suelo_colinas"]["media"]), su["suelo_colinas"]["parados"], N)
        ),
        dict(
            t="Recién perdida una pata la mayoría sigue, pero %d de %d casi se paran."
            % (c["sorteados_quita1"]["parados"], N)
        ),
        dict(
            t="En escalones va a %s m/s y %d de %d casi se paran."
            % (es(su["suelo_escalones"]["media"]), su["suelo_escalones"]["parados"], N)
        ),
        dict(
            t="Con tres patas de nacimiento va a %s m/s y %d de %d casi se paran, aunque también practicó así."
            % (es(c["sorteados_3"]["media"]), c["sorteados_3"]["parados"], N)
        ),
        dict(
            t="Si el cuerpo se va y no espera a su pata, %d de 100 no lo alcanzan en 40 segundos."
            % (100 - MO("lejos")["bien"])
        ),
        dict(
            t="Desmontada entera y sin ninguna ayuda, %d de 100 no se rehacen en 30 segundos."
            % (100 - MO("arma_sola")["bien"])
        ),
        dict(
            t="No es un robot: vive en una física simulada y se le da hecha la dirección de la luz. La pata suelta sabe dónde está su cuerpo y se engancha con un imán que, pasados 9 segundos, alcanza más. Si una pata o un cuerpo se atascan, el programa los empuja. Sus sentidos son perfectos: sabe su velocidad y su altura exactas, sin error ni retraso."
        ),
    ],
    coste=dict(
        minutos=32,
        minutosExtra=13.5,
        nota="32 minutos son los tramos que quedaron en la red final. Con los intentos descartados pasaron 46 minutos de reloj.",
        nucleos=4,
        maquina="cuatro núcleos de un procesador de servidor, sin tarjeta gráfica",
        numeros=8690,
        kb=17,
        multiplicaciones=dict(
            porCriatura=251566,
            red=136704,
            resto=114862,
            fisica=114862,
            que="por decisión, 30 veces por segundo, con 5 patas y 6 huecos aparte",
        ),
    ),
    fuentes=[
        "Repetir la misma red en cada pieza del cuerpo: Pathak y otros (NeurIPS 2019) y Huang, Mordatch y Pathak (ICML 2020).",
        "Hablar solo con los vecinos: Mordvintsev y otros (Distill, 2020).",
        "El método de aprendizaje, PPO, que prueba, puntúa y corrige la red a pasos cortos: Schulman y otros (2017). Con muchas copias a la vez: Rudin y otros (2021).",
        "La física: pasos pequeños de Macklin y otros (2019) y uniones blandas de Erin Catto (2024).",
        "Los datos: medidos con datos.mjs, montaje.mjs y cuentas/cuenta.sh, en entrenamiento/, sobre el mismo motor que corre en la página. Registros en entrenamiento/registros/.",
    ],
)
D["coste"]["multiplicaciones"][
    "que"
] = "por decisión de una criatura de 5 patas, 30 decisiones por segundo; contadas una a una. «fisica» incluye también los sentidos y la memoria de cada pieza"
s = (
    "// Datos medidos de «La que anda». Los escribe genera_datos.py a partir de lo que miden datos.mjs y montaje.mjs, en entrenamiento/, y de los cuadernos.\n(window.DATOS??={}).cuerpo="
    + json.dumps(D, ensure_ascii=False, separators=(",", ":"))
    + ";\n"
)
open(S + "cuerpo/datos.js", "w").write(s)
print(len(s), "puntos", len(pts))
