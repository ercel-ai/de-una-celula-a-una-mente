"""Junta lo medido en datos.js, los datos de la hoja de la obra: cifras, curvas, examen y fallos.

    python3 genera_datos.py [salida.js]      # sin decir cuál, el datos.js de la página

Lee, donde diga rutas.py, RED.json, los cuadernos del entrenamiento, d_*.json (los deja
datos.mjs) y lo de montaje.mjs. Y además, de cuentas/, cuenta.json; de controles/, lo medido con
las marchas escritas a mano; de libre/, los otros cuerpos; y de ../../resultados/desde-cero/, las
otras tres redes. No mide nada: solo cuenta casos y redacta. Las claves las lee la página.
"""

import json
import os
import re
import sys

from rutas import SALIDA, busca, lee

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(AQUI, "libre"))
import datos_raros  # los otros cuerpos: los miden libre/mide.mjs y libre/cadena/final.mjs

CASOS = 192  # cuerpos en cada prueba
VELOCIDAD, DE_PIE = 0.5, 0.9  # se levanta: m/s, y parte del tiempo que está de pie
NUMEROS = 8690  # los de la red
CUERPOS_A_LA_VEZ = 1536  # al practicar
DECISIONES_POR_SEGUNDO = 30


def abre(fichero):
    """Un JSON de esta carpeta."""
    with open(os.path.join(AQUI, fichero), encoding="utf8") as f:
        return json.load(f)


# ---------- lo medido ----------
examen, suelos, curva, cruzadas, posturas, pasos, corta, controles, primera = [
    lee(f"d_{parte}.json")
    for parte in "examen suelos curva cruzadas posturas pasos corta controles primera".split()
]
# de cada prueba, media, parados, valores...: lo que da resume() en datos.mjs
VELOCIDADES = {**examen, **suelos, **controles}
RED = lee("RED.json")
MILLONES, MINUTOS = RED["base"][-1]  # decisiones que practicó, y en cuánto tiempo
MINUTOS_CRUZADAS = RED["baseCruz"][-1][1]  # los de más, con las rodillas cruzadas
CORTE = RED["corte"]  # minuto en que a las patas se les deja de decir el rumbo
# lo que practicaron desde el corte las tres redes que se comparan (IMITANDO, CALLADA y A_SOLAS)
MILLONES_DESDE_EL_CORTE = RED["hablan"]

# cinco redes medidas igual: las dos de la primera versión, con mensajes y sin ellos, y las tres
# con las que se vio cómo aprende a hablarse: imitando, sin mensajes y a solas
CON_PRIMERA, SIN_PRIMERA = primera["con"], primera["sin"]
IMITANDO, CALLADA, A_SOLAS = primera["habla"], primera["calla"], primera["sola"]

# las otras tres redes, entrenadas desde cero, y quién se levanta si empieza volcada
OTRAS_REDES = [abre(f"../../resultados/desde-cero/anda-{i}/examen.json") for i in (1, 2, 3)]
VOLCADAS = abre("controles/volcada/medidas.json")
# dos marchas escritas a mano que se turnan, y las mismas con el azar que la red lleva en los gestos
MARCHA = abre("controles/marcha-18/medidas/relevo.json")
MARCHA_CON_AZAR = abre("controles/marcha-18/medidas/relevo-con-azar.json")
FORMULA_PATA_SUELTA = abre("controles/montarse/medidas/pata-desmontada.json")
OTROS_CUERPOS = abre("libre/raros.json")
POCAS_PATAS = abre("libre/pocas-patas.json")


def montaje(prueba):
    """Lo que midió montaje.mjs en una de sus pruebas."""
    return lee(f"mon/{prueba}.json", f"{prueba}.json")


# ---------- para redactar ----------
def coma(x, decimales=2):
    return f"{x:.{decimales}f}".replace(".", ",")


def media(prueba, medidas=VELOCIDADES):
    """La velocidad media, escrita con dos decimales."""
    return coma(medidas[prueba]["media"])


def parados(prueba, medidas=VELOCIDADES):
    """Cuántos cuerpos casi se paran."""
    return medidas[prueba]["parados"]


def enumera(cosas):
    return ", ".join(map(str, cosas[:-1])) + " y " + str(cosas[-1])


def se_levantan(quien):
    """Cuántos cuerpos de los que empiezan volcados acaban de pie y andando."""
    casos = zip(VOLCADAS[quien]["velocidad"], VOLCADAS[quien]["de_pie"])
    return sum(v >= VELOCIDAD and pie >= DE_PIE for v, pie in casos)


def no_se_rehacen(prueba):
    return montaje(prueba)["total"] - montaje(prueba)["bien"]


# ---------- las curvas ----------
def lee_cuadernos():
    """Lo apuntado al practicar, de los tramos que quedaron en la red final: minuto, qué parte de la
    velocidad que se le pide alcanza con 5 patas, m/s de una pata suelta y millones de decisiones.
    """
    apuntado = []
    for cuaderno, minuto_inicial, hasta_millones in RED["cuadernos"]:
        entregado = cuaderno.replace("/run/", "/").replace("/run2/", "/")
        with open(busca(cuaderno, entregado)) as f:
            for linea in f:
                dice = re.search(
                    r"([\d.]+)M.*? 5:(-?[\d.]+) .*suelta (-?[\d.]+).*min ([\d.]+)", linea
                )
                if not dice:
                    continue
                millones, anda, suelta, minuto = map(float, dice.groups())
                if millones <= hasta_millones:
                    apuntado.append((round(minuto_inicial + minuto, 1), anda, suelta, millones))
    return apuntado


def curvas(apuntado):
    minutos, anda, suelta, millones = map(list, zip(*apuntado))
    de = lambda puntos, clave: [punto[clave] for punto in puntos]
    con_cruzadas, en_llano = cruzadas["cruzadas"], curva["curva"]
    return [
        dict(
            nombre="andar",
            x=minutos,
            y=[round(parte * 100) for parte in anda],
            millones=millones,
            ejex="minutos de entrenamiento",
            ejey="% de la velocidad que se le pide, con 5 patas",
            marcas=RED["marcas"],
            fecha=RED["fecha"],
            nota="Del cuaderno del entrenamiento, medido mientras practica: con azar en los gestos "
            "y un terreno que se va complicando, por eso no llega al 100. "
            f"En el minuto {coma(CORTE, 0)} se les deja de decir a las patas hacia dónde ir: se "
            "paran del todo, y con unos 20 segundos más de entrenamiento vuelven a andar, ya con "
            "los mensajes. Son los tramos que quedaron en la red final; las pruebas descartadas "
            "están en los registros.",
        ),
        dict(
            nombre="pata suelta",
            x=minutos,
            y=suelta,
            ejex="minutos de entrenamiento",
            ejey="metros por segundo de una pata suelta",
            marcas=RED["marcas"][:1],
            nota="El mismo cuaderno. Desde el principio, en un tercio de los mundos solo hay patas "
            "sueltas. El rumbo de una pata suelta solo lo sabe su primer tramo.",
        ),
        dict(
            nombre="rodillas cruzadas",
            x=de(con_cruzadas, "min"),
            y=de(con_cruzadas, "v"),
            p10=de(con_cruzadas, "p10"),
            p90=de(con_cruzadas, "p90"),
            ejex="minutos de práctica con las rodillas cruzadas",
            ejey="metros por segundo",
            marcas=[],
            fecha=RED["fechaCruz"],
            nota="Medido después, sobre los pesos guardados: 48 cuerpos en cada punto, se pide "
            "1 m/s, con el azar que se le deja puesto.",
        ),
        dict(
            nombre="en llano, sin complicaciones",
            x=de(en_llano, "min"),
            y=de(en_llano, "v"),
            p10=de(en_llano, "p10"),
            p90=de(en_llano, "p90"),
            parados=de(en_llano, "parados"),
            ejex="minutos de entrenamiento",
            ejey="metros por segundo, si se le pide 1",
            marcas=RED["marcas"][:1],
            nota="Los pesos guardados, examinados después en llano y con el mismo azar que lleva "
            f"la página: 48 cuerpos en cada punto. Hasta el minuto {coma(CORTE, 0)}, diciéndole a "
            "cada pieza hacia dónde ir; desde ahí, solo al centro.",
        ),
    ]


# ---------- las decisiones: qué problema había, qué se hizo y cuánto cambia ----------
def compara(con, sin):
    """Dos medidas de la misma prueba, como las pide la página."""
    return dict(con=con["media"], sin=sin["media"], unidad="m/s", casos=CASOS)


def valores(con, sin):
    return dict(valoresCon=con["valores"], valoresSin=sin["valores"])


def decision_mensajes():
    con, sin, ajenos = (VELOCIDADES[k] for k in ("sorteados_5", "sorteados_sin", "ajenos"))
    corte = corta["corta"]  # [segundo, velocidad, altura] cada medio segundo
    grados = [prueba for prueba in corta if prueba.startswith("nervio_")]
    return dict(
        problema="Hacia dónde hay que ir solo lo sabe el centro. Las patas tienen que enterarse.",
        decision="Cada pieza lee la memoria de las que toca, 24 números, 30 veces por segundo. El "
        "rumbo llega a los pies de tramo en tramo.",
        **compara(con, sin),
        que="velocidad media hacia donde se le pide, si se le pide 1 m/s",
        **valores(con, sin),
        nota="Es la misma red, ya entrenada, con el cable cortado. "
        f"Sin mensajes, {sin['parados']} de {CASOS} no avanzan. Y no basta con que llegue algo: "
        f"con los mensajes de otro cuerpo va a {media('ajenos')} m/s.",
        control=dict(
            que="con los mensajes de otro cuerpo",
            valor=ajenos["media"],
            parados=ajenos["parados"],
            valores=ajenos["valores"],
        ),
        grados=[
            dict(
                oye=float(prueba.removeprefix("nervio_")),
                v=corta[prueba]["media"],
                parados=corta[prueba]["parados"],
                casos=corta[prueba]["casos"],
            )
            for prueba in grados
        ],
        notaGrados="Aquí se bajan los mensajes en marcha, tras 6 segundos andando, y se mide de "
        "los 2 a los 12 segundos después.",
        alCortar=dict(
            ejex="segundos",
            ejey="m/s",
            corta=6,
            devuelve=9,
            x=[segundo for segundo, _, _ in corte],
            y=[velocidad for _, velocidad, _ in corte],
            alto=[altura for _, _, altura in corte],
            casos=CASOS,
        ),
        desdeCero=dict(
            **compara(IMITANDO["anda"], CALLADA["anda"]),
            millones=MILLONES_DESDE_EL_CORTE,
            **valores(IMITANDO["anda"], CALLADA["anda"]),
            nota="Otra red que nunca pudo hablarse: la misma primera parte y los mismos "
            f"{coma(MILLONES_DESDE_EL_CORTE, 0)} millones de decisiones después de quitarles el "
            "rumbo a las patas. No llega a ninguna parte, porque sin mensajes sus patas no tienen "
            "cómo saber adónde ir. La que sí puede hablarse, con esas mismas decisiones, ya iba a "
            f"{media('anda', IMITANDO)} m/s.",
        ),
        primeraVersion=primera_version(),
    )


def primera_version():
    """Dos redes en las que a cada pieza se le decía el rumbo, una con mensajes y otra sin ellos."""
    con, sin = CON_PRIMERA, SIN_PRIMERA
    PRUEBAS = [
        ("5 patas", "anda"),
        ("Recién perdida una", "una"),
        ("Recién perdidas dos", "dos"),
        ("3 patas de nacimiento", "tres"),
        ("Colinas", "colinas"),
    ]
    return dict(
        **compara(con["anda"], sin["anda"]),
        millones=64.9,
        **valores(con["anda"], sin["anda"]),
        pruebas=[
            dict(
                que=que,
                con=con[prueba]["media"],
                sin=sin[prueba]["media"],
                paradosCon=con[prueba]["parados"],
                paradosSin=sin[prueba]["parados"],
                casos=con[prueba]["casos"],
                **valores(con[prueba], sin[prueba]),
            )
            for que, prueba in PRUEBAS
        ],
        nota="En la primera versión a cada pieza se le decía hacia dónde ir. Para comprobar si los "
        "mensajes servían, entrenamos desde cero dos redes con la misma receta, una con ellos y "
        "otra sin ellos. La que nunca se habló andaba parecido, "
        f"{media('anda', sin)} frente a {media('anda', con)} m/s, y aguantaba mejor perder una "
        f"pata: {media('una', sin)} frente a {media('una', con)}. Los mensajes sobraban. Por eso "
        "cambiamos el diseño: ahora el rumbo solo lo sabe el centro. Es una sola red de cada tipo.",
    )


def decision_imitar():
    con, sin = IMITANDO["anda"], A_SOLAS["anda"]
    return dict(
        problema="Al quitarles el rumbo a las patas, practicar a solas no bastaba para que "
        "aprendieran a hablarse.",
        decision="Durante un rato la red imita a la que era antes, cuando a cada pieza se le decía "
        "hacia dónde ir. Los movimientos ya los sabía: solo le faltaba contárselos.",
        **compara(con, sin),
        que=f"velocidad media tras {coma(MILLONES_DESDE_EL_CORTE, 0)} millones de decisiones sin "
        "decirles el rumbo a las patas",
        **valores(con, sin),
        nota="Misma red de partida y mismas decisiones. "
        f"Sin imitarse, {sin['parados']} de {CASOS} casi se paran. Las patas sueltas sí "
        "aprendieron: a su primer tramo se le sigue dando el rumbo. Es un entrenamiento de cada "
        "tipo.",
    )


def decision_cruzadas():
    con, sin = VELOCIDADES["sorteados_cruz2"], VELOCIDADES["sorteados_cruz"]
    return dict(
        problema="Con las rodillas cruzadas nunca había practicado, y lo que sabía se le queda "
        "corto.",
        decision="No se programa nada nuevo: se la pone a practicar otra vez, "
        f"{coma(MINUTOS_CRUZADAS, 0)} minutos, con las rodillas ya cruzadas.",
        **compara(con, sin),
        que="velocidad media con las rodillas cruzadas, después y antes de volver a practicar",
        **valores(con, sin),
        nota=f"Sin practicar, {sin['parados']} de {CASOS} casi se paran; después, "
        f"{con['parados']}. Primero empeora, porque se le sube el azar para que pruebe cosas "
        "nuevas. Y al aprender esto olvida buena parte de lo anterior: con las rodillas bien, esta "
        f"red va a {media('cruz_vuelta')} m/s. Al descruzarlas, la pieza vuelve a poner la red de "
        "antes.",
    )


# ---------- el examen ----------
def fila(que, prueba, **nota):
    medida = VELOCIDADES[prueba]
    iguales = "mediana min max p10 p90 casos parados valores".split()
    return dict(que=que, valor=medida["media"], **{k: medida[k] for k in iguales}, **nota)


def filas_del_examen():
    return [
        fila("5 patas", "sorteados_5"),
        fila("Recién perdida una", "sorteados_quita1"),
        fila("Recién perdidas dos", "sorteados_quita2"),
        fila("Recién perdidas tres", "sorteados_quita3"),
        fila("Sin mensajes entre piezas", "sorteados_sin"),
        fila("Con los mensajes de otro cuerpo", "ajenos"),
        fila("Rodillas cruzadas, sin practicar", "sorteados_cruz"),
        fila(
            f"Rodillas cruzadas y {coma(MINUTOS_CRUZADAS, 0)} minutos más de práctica",
            "sorteados_cruz2",
            nota=f"Sin azar en los gestos va a {media('sorteados_cruz2seco')} m/s y "
            f"{parados('sorteados_cruz2seco')} de {CASOS} casi se paran.",
        ),
        fila(
            "5 patas, sin nada de azar en los gestos",
            "sorteados_seco",
            nota="El azar le ayuda a arrancar. La página lleva el mismo con el que acabó de "
            "practicar.",
        ),
        fila("6 patas", "sorteados_6"),
        fila("4 patas de nacimiento", "sorteados_4"),
        fila("3 patas de nacimiento", "sorteados_3"),
        fila("Hielo", "sorteados_hielo", nota="También practicó en hielo."),
        fila("Gravedad de la Luna", "sorteados_luna"),
        fila("Empieza volcada", "sorteados_volcada"),
        fila("Las mismas colinas, con altura al azar entre nada y toda", "mezcla"),
        fila("Las mismas colinas a altura al azar, sin mensajes", "mezcla_sin"),
        fila("Colinas", "suelo_colinas"),
        fila("Escalones", "suelo_escalones"),
    ]


def fila_montaje(que, prueba, nota, espera):
    """espera: segundos en los que las patas, aunque lleguen, no se pueden enganchar."""
    medida = montaje(prueba)
    tiempos = sorted(t for t in medida["tiempos"] if t < 99)  # 99: no lo consiguió
    assert len(tiempos) == medida["bien"]
    assert not tiempos or max(tiempos) <= medida["limite"]
    datos = dict(
        que=que,
        bien=len(tiempos),
        total=medida["total"],
        mediana=medida["mediana"] if tiempos else None,
        min=min(tiempos) if tiempos else None,
        max=max(tiempos) if tiempos else None,
        unidad="s",
        espera=espera,
        limite=medida["limite"],
        ayudas=bool(medida["ayuda"]),
        antes=dict(hasta=9, bien=sum(t <= 9 for t in tiempos), que="en los primeros 9 segundos"),
        valores=tiempos,
        nota=nota,
    )
    if medida.get("porPatas"):
        datos["porPatas"] = dict(zip(("4", "5", "6"), medida["porPatas"]))
    return datos


def con_motor_de_ahora(prueba):
    """La nota de las que se midieron también con el motor que mueve ahora a la que se toca."""
    medida = abre(f"libre/montaje/{prueba}-con-ayuda.json")
    return (
        "Con las ayudas. En la obra, con el motor de ahora: "
        f"{coma(medida['mediana'], 1)} segundos de mediana, y la peor, {coma(medida['max'], 1)}."
    )


def filas_montaje():
    ENTERA, UNA_PATA = 2.4, 5  # segundos sin poder engancharse
    return [
        fila_montaje(
            "Desmontada entera, se vuelve a montar",
            "arma_sola",
            "Sin ayudas. Los primeros 2,4 segundos las patas no se pueden enganchar.",
            ENTERA,
        ),
        fila_montaje(
            "Lo mismo, con los mensajes cortados",
            "arma_mudo_sola",
            "Sin ayudas. La misma red, sin mensajes entre piezas desde que se desmonta.",
            ENTERA,
        ),
        fila_montaje(
            "Lo mismo, con la red de las patas apagada",
            "arma_off_sola",
            "Sin ayudas. Las patas no mueven sus músculos: el imán solo no basta.",
            ENTERA,
        ),
        fila_montaje(
            "Le arrancan una pata y la pata vuelve",
            "vuelta_sola",
            "Sin ayudas. Los primeros 5 segundos no se puede enganchar. A los 4,4 segundos el "
            "cuerpo también va a su encuentro.",
            UNA_PATA,
        ),
        fila_montaje(
            "Lo mismo, con los mensajes cortados",
            "vuelta_mudo_sola",
            "Sin ayudas. La misma red, sin mensajes entre piezas desde que se le arranca.",
            UNA_PATA,
        ),
        fila_montaje(
            "Lo mismo, con la red de esa pata apagada",
            "vuelta_off_sola",
            "Sin ayudas. La pata no se mueve: es el cuerpo el que va a buscarla.",
            UNA_PATA,
        ),
        fila_montaje(
            "Si el cuerpo se va y no la espera, la pata lo alcanza",
            "lejos",
            "Con las ayudas de la pieza. La luz está tan lejos que el cuerpo no para de andar.",
            UNA_PATA,
        ),
        fila_montaje(
            "Desmontada entera, con las ayudas de la pieza",
            "arma",
            con_motor_de_ahora("cinco-patas"),
            ENTERA,
        ),
        fila_montaje("Con las ayudas y los mensajes cortados", "arma_mudo", "", ENTERA),
        fila_montaje("Con las ayudas y la red de las patas apagada", "arma_off", "", ENTERA),
        fila_montaje(
            "Le arrancan una pata, con las ayudas de la pieza",
            "vuelta",
            con_motor_de_ahora("cinco-patas-arrancada"),
            UNA_PATA,
        ),
        fila_montaje(
            "Una pata, con las ayudas y los mensajes cortados", "vuelta_mudo", "", UNA_PATA
        ),
        fila_montaje("Una pata, con las ayudas y su red apagada", "vuelta_off", "", UNA_PATA),
    ]


def seccion_examen():
    return dict(
        pregunta="¿A qué velocidad va hacia donde se le pide, si se le pide 1 metro por segundo?",
        unidad="m/s",
        condiciones="192 cuerpos por caso, sorteados con semillas que no se usaron al practicar: "
        "tamaño (de 0,85 a 1,15 veces), largo de cada tramo (de 0,82 a 1,2), sitio de cada pata, "
        "fuerza (de 0,85 a 1,2) y roce con el suelo (de 0,5 a 1,2); el peso sale de las medidas. "
        "Están dentro de los márgenes con los que practicó. "
        "Es una sola red, de un solo entrenamiento: son 192 cuerpos distintos, no 192 redes. "
        "Suelo llano salvo donde se dice; colinas y escalones son un solo terreno cada uno, el de "
        "la pieza. "
        "Con el mismo azar en los gestos con el que acabó de practicar (0,15), que es el que lleva "
        "la página. "
        "Se les deja arrancar 6 segundos y se mide durante 10; con patas recién perdidas, de los 2 "
        "a los 10 segundos después. "
        "«Casi parados»: menos de 0,2 m/s hacia donde se les pide.",
        filas=filas_del_examen(),
        condicionesMontaje="100 intentos por caso con el cuerpo de la página, en llano, sin otras "
        "criaturas y andando tras una luz que pasea. "
        "Para arrancar una pata, cuerpos de 4, 5 y 6 patas. "
        "Sin ayudas quiere decir que el programa no empuja a nadie y que el imán alcanza siempre "
        "lo mismo. "
        "Sí se dan hechos la dirección hacia el cuerpo, que solo recibe el primer tramo de la "
        "pata, y ese imán, que engancha a medio metro. "
        "Con las ayudas de la pieza, a la que se atasca se la empuja y, pasados 9 segundos, el "
        "imán alcanza cada vez más, hasta 0,9 metros.",
        montaje=filas_montaje(),
        pasos=dict(
            que="En un solo cuerpo, qué patas pisan, 30 veces por segundo durante 5 segundos",
            **{k: pasos["pasos"][k] for k in ("antes", "despues", "quitada")},
        ),
    )


# ---------- lo que falla ----------
def fallos():
    peor = posturas["peor2"]
    repetidas = [f"repetida_{i}" for i in (1, 2, 3)]
    # dos de los textos solo son ciertos si esto se cumple
    assert parados("sorteados_quita1") == 0
    assert se_levantan("red") > max(map(se_levantan, repetidas))

    lista = [
        dict(
            t=f"Con dos patas menos, {parados('sorteados_quita2')} de {CASOS} casi se paran.",
            muestra=dict(
                tipo="posturas",
                que=f"la que peor salió de 48: {coma(peor['v'])} m/s",
                sueltas=peor["sueltas"],
                fps=peor["fps"],
                cuadros=peor["cuadros"],
            ),
        ),
        dict(
            t=f"En colinas va a {media('suelo_colinas')} m/s y {parados('suelo_colinas')} de "
            f"{CASOS} casi se paran. "
            f"En escalones, a {media('suelo_escalones')} y {parados('suelo_escalones')}."
        ),
        dict(
            t=f"Si pierde tres patas de golpe, {parados('sorteados_quita3')} de {CASOS} casi se "
            "paran."
        ),
        dict(
            t=f"Sin nada de azar en los gestos va más despacio: {media('sorteados_seco')} m/s en "
            f"vez de {media('sorteados_5')}. "
            f"Con las rodillas cruzadas y tras practicar, {media('sorteados_cruz2seco')} en vez de "
            f"{media('sorteados_cruz2')}, y {parados('sorteados_cruz2seco')} de {CASOS} casi se "
            "paran."
        ),
        dict(
            t="La de la página es la que mejor salió de cuatro. Entrenada otras tres veces desde "
            "cero, con las mismas órdenes, va a "
            f"{enumera([media('sorteados_5', red) for red in OTRAS_REDES])} m/s, y recién perdida "
            "una pata casi se paran "
            f"{enumera([parados('sorteados_quita1', red) for red in OTRAS_REDES])} de {CASOS}; en "
            "esta, ninguna. Lo que sale siempre: sin mensajes se paran, y volcadas se levantan "
            f"{enumera(list(map(se_levantan, repetidas)))} de {CASOS} (esta, "
            f"{se_levantan('red')})."
        ),
        dict(
            t="Andar, levantarse y volver a montarse no piden una red. Dos marchas escritas a mano "
            "que se turnan, una de pie y otra mientras está volcada, van a "
            f"{media('sorteados_5', MARCHA)} m/s (esta, {media('sorteados_5')}) y se levantan "
            f"{se_levantan('marcha_relevo')} de {CASOS} (esta, {se_levantan('red')}). "
            "Es sin azar en los gestos, que les estorba; con el mismo que esta, "
            f"{media('sorteados_5', MARCHA_CON_AZAR)} m/s y "
            f"{se_levantan('marcha_relevo_con_azar')}. "
            "Con otra fórmula para las patas sueltas se vuelven a montar "
            f"{FORMULA_PATA_SUELTA['bien']} de 100 veces, en "
            f"{coma(FORMULA_PATA_SUELTA['mediana'], 1)} segundos de mediana (esta, "
            f"{coma(montaje('arma_sola')['mediana'], 1)}). "
            "Eso sí, necesitan un reloj común y que todas las patas sepan el rumbo y cuáles faltan."
        ),
        dict(
            t="Con las cinco patas al mismo lado no anda: "
            f"{OTROS_CUERPOS['lado']['con']['bien']} de {CASOS}. "
            f"Con una del revés, {OTROS_CUERPOS['reves']['con']['bien']}. "
            "Y con tres patas, aunque las practicó, solo "
            f"{POCAS_PATAS['tresPatas']['con']['bien']} van de pie y a medio metro por segundo o "
            f"más; con cuatro, {POCAS_PATAS['cuatroPatas']['con']['bien']}."
        ),
        dict(
            t=f"Si el cuerpo se va y no espera a su pata, {no_se_rehacen('lejos')} de 100 no lo "
            "alcanzan en 40 segundos. Es con las ayudas de esta página; sin ellas, "
            f"{no_se_rehacen('lejos_sola')}."
        ),
    ]
    if no_se_rehacen("arma_sola"):
        lista.append(
            dict(
                t=f"Desmontada entera y sin ninguna ayuda, {no_se_rehacen('arma_sola')} de 100 no "
                "se rehacen en 30 segundos."
            )
        )
    lista.append(
        dict(
            t="No es un robot: vive en una física simulada y al centro se le da hecha la dirección "
            "de la luz. La pata suelta sabe dónde está su cuerpo y se engancha con un imán que, "
            "pasados 9 segundos, alcanza más. Si una pata o un cuerpo se atascan, el programa los "
            "empuja. Sus sentidos son perfectos: sabe su velocidad y su altura exactas, sin error "
            "ni retraso."
        )
    )
    return lista


# ---------- lo demás ----------
def cifras():
    decisiones = MILLONES * 1e6
    dias = round(decisiones / DECISIONES_POR_SEGUNDO / 86400)
    minutos_cada_uno = round(decisiones / CUERPOS_A_LA_VEZ / (DECISIONES_POR_SEGUNDO * 60))
    return [
        dict(v="1.536", que="cuerpos practicando a la vez"),
        dict(
            v=f"{dias} días",
            que=f"de práctica, sumando los 1.536 cuerpos: {minutos_cada_uno} minutos cada uno",
        ),
        dict(v="8.690", que="números, los mismos en cada pieza del cuerpo"),
    ]


def como_aprendio():
    return dict(
        texto="No ha visto a nadie andar. Practicó con cuerpos sorteados de 3 a 6 patas, de "
        "distinto tamaño y fuerza, en llano, cuestas, escalones y hielo, con empujones y patas que "
        "se caían. Se le premia por ir hacia donde se le pide, alta y derecha, y por levantar los "
        "pies al dar pasos. Se le resta por arrastrarlos, malgastar fuerza y apartarse de una "
        "postura de reposo elegida a mano. El orden de los pasos no se lo ha dibujado nadie. "
        "Primero se le decía a cada pieza hacia dónde ir. Después, solo al centro, y las piezas "
        "tuvieron que aprender a contárselo.",
        muestra=dict(
            tipo="posturas",
            orden="centro x,y,z y, por pata, cadera, rodilla, tobillo y pie; en centímetros",
            fps=posturas["posturas"][0]["fps"],
            nota="Grabadas con el azar que llevaban los gestos en ese momento del entrenamiento.",
            momentos=[
                {k: momento[k] for k in ("min", "azar", "cuadros")}
                for momento in posturas["posturas"]
            ],
        ),
    )


def coste():
    cuenta = lee("cuenta.json", "cuentas/cuenta.json")["5"]  # las de un cuerpo de 5 patas
    return dict(
        minutos=round(MINUTOS),
        minutosExtra=round(MINUTOS_CRUZADAS, 1),
        nucleos=4,
        nota=RED["notaCoste"],
        maquina="cuatro núcleos de un procesador de servidor, sin tarjeta gráfica",
        numeros=NUMEROS,
        kb=17,
        multiplicaciones=dict(
            porCriatura=round(cuenta["porCriatura"]),
            red=round(cuenta["red"]),
            resto=round(cuenta["resto"]),
            fisica=round(cuenta["resto"]),
            que="por decisión de una criatura de 5 patas, 30 decisiones por segundo; contadas una "
            "a una. «fisica» incluye también los sentidos y la memoria de cada pieza",
        ),
    )


FUENTES = [
    "Repetir la misma red en cada pieza del cuerpo: Pathak y otros (NeurIPS 2019) y Huang, "
    "Mordatch y Pathak (ICML 2020), que ya vieron que así anda en cuerpos que no practicó.",
    "Hablar solo con los vecinos: Mordvintsev y otros (Distill, 2020).",
    "El método de aprendizaje, PPO, que prueba, puntúa y corrige la red a pasos cortos: Schulman y "
    "otros (2017). Con muchas copias a la vez: Rudin y otros (2021).",
    "Imitar a una red que sabe más para aprender a arreglarse con menos: Lee y otros (Science "
    "Robotics, 2020).",
    "La física: pasos pequeños de Macklin y otros (2019) y uniones blandas de Erin Catto (2024).",
    "Los datos: medidos con datos.mjs, montaje.mjs y cuentas/cuenta.sh, en entrenamiento/, sobre "
    "el motor que mueve a la manada en la página. Los de cuerpos de un solo centro con otras "
    "formas, con libre/mide.mjs, y los de varios centros, con libre/cadena/final.mjs y "
    "libre/montaje.mjs, sobre el que mueve a la criatura que se toca. Registros en "
    "entrenamiento/registros/.",
]


# ---------- cuerpo a cuerpo, para los interruptores de la página ----------
def volcada():
    con, sin = VOLCADAS["red"], VOLCADAS["red_sin"]
    return dict(
        umbral=VELOCIDAD,
        pie=DE_PIE,
        que="Empieza volcada, de lado o boca abajo: 6 segundos para levantarse y arrancar, y se "
        "mide durante 10. Aprueba si va a medio metro por segundo o más y está de pie nueve de "
        f"cada diez instantes. {CASOS} cuerpos sorteados; se les pide 1 metro por segundo",
        con=con["velocidad"],
        sin=sin["velocidad"],
        conPie=con["de_pie"],
        sinPie=sin["de_pie"],
    )


def numeros_de_la_marcha():
    """Los de las dos marchas que se turnan, tal como van en relevo.h."""
    with open(os.path.join(AQUI, "controles/marcha-18/relevo.h")) as f:
        tabla = f.read().split("=")[1]
    return [round(float(x), 3) for x in re.findall(r"(-?[\d.]+)f", tabla)]


def sin_una_pata():
    red = abre("controles/marcha-a-mano/red-sin-una-pata.json")
    # cada prueba, como la llama la página y como la llama datos.mjs
    PRUEBAS = dict(
        llano="sorteados_5",
        una="sorteados_quita1",
        dos="sorteados_quita2",
        colinas="suelo_colinas",
        escalones="suelo_escalones",
        volcada="sorteados_volcada",
    )
    return dict(
        umbral=0.5,
        que="Recién perdida una pata: andan, se les arranca y se mide de los 2 a los 10 segundos. "
        f"{CASOS} cuerpos sorteados; se les pide 1 metro por segundo",
        con=red["con"]["valores"],
        sin=red["sin"]["valores"],
        mano=dict(
            que="Dos marchas, cada una con una onda por pata y 18 números, buscados por evolución "
            "en la misma física. Con el cuerpo vencido más de 60 grados manda la que practicó "
            "levantarse; si no, la que practicó andar entera, con una pata recién perdida y en "
            "cuestas. A las dos se les restan puntos por ir por el suelo. Doce minutos en cuatro "
            "núcleos.",
            numeros=numeros_de_la_marcha(),
            **{q: MARCHA[PRUEBAS[q]]["valores"] for q in ("llano", "una", "volcada")},
            medias={
                q: dict(
                    marcha=MARCHA[prueba]["media"],
                    marchaParados=MARCHA[prueba]["parados"],
                    red=VELOCIDADES[prueba]["media"],
                    redParados=VELOCIDADES[prueba]["parados"],
                )
                for q, prueba in PRUEBAS.items()
            },
        ),
        volcada=VELOCIDADES["sorteados_volcada"]["valores"],
    )


def escribe(salida):
    apuntado = lee_cuadernos()
    datos = dict(
        raros=datos_raros.datos(),
        frase="Aprende a andar y se vuelve a montar.",
        cifras=cifras(),
        aprendio=como_aprendio(),
        curva=curvas(apuntado),
        decisiones=[decision_mensajes(), decision_imitar(), decision_cruzadas()],
        examen=seccion_examen(),
        falla=fallos(),
        coste=coste(),
        fuentes=FUENTES,
        volcada=volcada(),
        sinUnaPata=sin_una_pata(),
    )
    texto = (
        "// Datos medidos de «La que anda». Los escribe genera_datos.py a partir de lo que miden "
        "datos.mjs y montaje.mjs, en entrenamiento/, y de los cuadernos.\n"
        "(window.DATOS??={}).cuerpo="
        + json.dumps(datos, ensure_ascii=False, separators=(",", ":"))
        + ";\n"
        # el examen por suelo roto: lo resume terreno/examen/datos_terreno.mjs
        "// el examen del terreno roto (cuerpo/terreno/)\nDATOS.cuerpo.terreno="
        + open(os.path.join(AQUI, "terreno/examen/terreno.json"), encoding="utf8").read().strip()
        + ";\n"
    )
    assert not re.search("[—–·]", texto)  # la página no los usa
    with open(salida, "w", encoding="utf8") as f:
        f.write(texto)
    print(len(texto), "letras,", len(apuntado), "puntos")


if __name__ == "__main__":
    escribe(sys.argv[1] if len(sys.argv) > 1 else SALIDA + "datos.js")
