"""Las frases y las tablas de «Los datos» sobre el ensayo de las tres redes.

Las usa datos_crece.py. Ninguna cifra va escrita a mano: todas se calculan aquí a partir de lo
medido, que llega en un datos_crece.Medidas. Si una red nueva hiciera falsa una comparación de las
que se cuentan, lo para el assert de comprueba_lo_que_se_dice.
"""

import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI.parent))
from examen.resume import HERIDA, SIN_ACTUAR, SIN_HERIDA, UMBRAL, en_el_paso
from examen.tablas import PASOS_CON_HERIDA, caso_a_caso, cifras_en, con_puntos
from examen.tablas import cuantas_se_reconocen, en_espanol, ensayos, fila
from examen.tablas import nombre, por_forma, trayectoria
from exporta import dibujo
from mira import CANALES, COMUNES, ENTRADAS, LETRAS, OCULTAS, SE_VE

PIEZAS_PEQUENAS = "˜´."  # caben casi enteras en una herida
CELULAS_DE_UNA_GRANDE = 100
PASOS_SIN_HERIDA = [30, 40, 50, 60, 66, 80, *PASOS_CON_HERIDA]
PREGUNTA = "Le arrancas un trozo y la dejas sola. ¿Sigue ahí la letra?"
UNIDAD = "parecido (1 es idéntica)"
EMPIEZAN_LAS_AVERIAS = "empiezan la memoria larga y las averías"

# Lo que se le da hecho a la red: no lo ha aprendido.
DADO = [
    "Qué forma le toca. Los 128 números de cada forma sí los ha aprendido ella.",
    "Dónde está la primera célula.",
    "Una célula se apaga si ni ella ni ninguna de sus ocho vecinas pasa de 0,1 de opacidad.",
]
FUENTES = [
    "Autómatas celulares neuronales, con su memoria larga y sus averías: Mordvintsev, Randazzo, "
    "Niklasson y Levin, «Growing Neural Cellular Automata», Distill, 2020. "
    "https://distill.pub/2020/growing-ca/",
    "Las letras: tipografía Archivo, de Omnibus-Type, con licencia SIL Open Font License.",
    "El logotipo: el fichero oficial de Ercel.",
    "Los datos: registros c.log, s.log y p.log, y examen.cpp, que corre el mismo núcleo que el "
    "examen de esta página.",
]


def frase_arrasadas(resumen):
    """Las heridas que se llevaron la forma entera."""
    arrasadas = resumen[HERIDA]["arrasadas"]["casos"]
    casos = cifras_en(resumen, HERIDA, 2000)["casos"]
    return (
        f"{arrasadas} heridas de {con_puntos(casos)} no dejaron ninguna célula a la vista y "
        "ninguna volvió a estar bien: como mucho, rebrotó un trozo. Todas en el acento, el punto y "
        "la tilde, que son más pequeños que la herida."
    )


def frase_peores(resumen):
    """Las formas que peor acaban: las que caben casi enteras en una herida, y otras seis."""

    def con_nota(formas):
        return [f"{forma['nombre']} {en_espanol(forma['final'])}" for forma in formas]

    formas = resumen["formas"]  # de peor a mejor
    *primeras, ultima = con_nota(f for f in formas if f["letra"] in PIEZAS_PEQUENAS)
    demas = con_nota([f for f in formas if f["letra"] not in PIEZAS_PEQUENAS][:6])
    return (
        "Lo que peor acaba es lo que cabe casi entero en una herida: "
        f"{', '.join(primeras)} y {ultima}. Después, {', '.join(demas)}."
    )


def frase_herida_grande(resumen):
    pequena, *_, grande = resumen["por_radio"]
    return (
        "Una herida grande puede llevarse una pieza entera, y entonces a veces cierra el borde sin "
        "rehacerla. Con radio de 10 a 12 células el parecido vuelve a "
        f"{en_espanol(grande['paso_200'])}; con radio de 4 a 6, a "
        f"{en_espanol(pequena['paso_200'])}."
    )


def comprueba_lo_que_se_dice(medidas):
    """Las comparaciones que las frases dan por ciertas."""
    con, sin, memoria = (medidas.redes[red] for red in ("con", "sin", "memoria"))

    def media(red, brazo, paso):
        return cifras_en(red.resumen, brazo, paso)["media"]

    recien_herida = con.resumen[HERIDA][SIN_ACTUAR]["media"]
    assert media(con, HERIDA, 200) > recien_herida > media(sin, HERIDA, 200)
    assert media(con, HERIDA, 2000) > media(sin, HERIDA, 2000)
    assert media(sin, SIN_HERIDA, 60) > media(con, SIN_HERIDA, 60)

    sin_nada = en_el_paso(con.casos, "A", 200, con.casos["base_parecido"] == 0)
    formas = [LETRAS[forma] for forma in con.casos["forma"][sin_nada]]
    arrasadas = con.resumen[HERIDA]["arrasadas"]
    assert len(formas) == arrasadas["casos"] and arrasadas["vuelven"] == 0
    assert all(letra in PIEZAS_PEQUENAS for letra in formas)

    assert al_final(con, "perdida") > al_final(con, "semilla") > al_final(sin, "semilla")

    assert cifras_en(memoria.resumen, HERIDA, 200)["repuesto"] < 0.5
    assert media(memoria, SIN_HERIDA, 2000) > media(con, SIN_HERIDA, 2000)
    assert media(con, HERIDA, 200) > media(memoria, HERIDA, 200)
    assert media(con, HERIDA, 2000) > media(memoria, HERIDA, 2000)
    bien_memoria = cifras_en(memoria.resumen, HERIDA, 2000)["bien"]
    assert bien_memoria > cifras_en(con.resumen, HERIDA, 2000)["bien"]


def cifra_de_los_numeros():
    return dict(
        v=con_puntos(COMUNES),
        que=f"números, los mismos en cada célula. Cada forma añade {OCULTAS}",
    )


def cifra_de_lo_que_repone(resumen):
    curada = cifras_en(resumen, HERIDA, 200)
    return dict(
        v=f"{round(100 * curada['repuesto'])} de cada 100",
        que=(
            "células arrancadas vuelven a su sitio en 100 pasos. "
            f"{con_puntos(curada['casos'])} heridas al azar"
        ),
    )


def cifras_de_portada(medidas):
    con, sin = medidas.redes["con"].resumen, medidas.redes["sin"].resumen
    se_lee, se_lee_sin = (round(cifras_en(red, HERIDA, 2000)["se_lee_pct"]) for red in (con, sin))
    return [
        cifra_de_los_numeros(),
        cifra_de_lo_que_repone(con),
        dict(
            v=f"{se_lee} de cada 100",
            que=(
                "formas siguen pareciéndose más a la suya que a otra 1.900 pasos después de la "
                f"herida. Entrenada sin averías ni memoria larga, {se_lee_sin}"
            ),
        ),
    ]


def lo_que_aprendio(medidas):
    dibujos, _, semillas = medidas.formas
    return dict(
        texto=(
            "De 36 dibujos, y de nada más: las 26 letras mayúsculas, cinco signos, el logotipo de "
            "Ercel y las letras e, r, c, l. En cada vuelta crecen diez a la vez, entre 40 y 66 "
            "pasos. Se mide cuánto les falta para parecerse a su dibujo y se corrigen los números. "
            "A ninguna célula se le dice qué parte le toca."
        ),
        muestra=[
            dict(
                letra=LETRAS[forma],
                nombre=nombre(LETRAS[forma]),
                dibujo=dibujo(dibujos[forma, ..., 0], dibujos[forma, ..., 2]),
                semilla=semillas[forma].tolist(),
            )
            for forma in medidas.usadas
        ],
    )


def al_final(red, columna):
    """La media de las últimas 2.000 vueltas."""
    return float(getattr(red.entrenamiento, columna)[-20:].mean())


def de_dos_en_dos(valores):
    """La media de cada dos líneas del registro: un punto cada 200 vueltas."""
    parejas = valores[: len(valores) // 2 * 2].reshape(-1, 2)
    return [round(float(media), 5) for media in parejas.mean(1)]


def curva_de_error(red):
    minutos = [round(float(minuto), 2) for minuto in red.entrenamiento.minutos[1::2]]
    return dict(x=minutos, y=de_dos_en_dos(red.entrenamiento.perdida))


def curva_del_examen(red):
    return dict(
        x=[hito.minuto for hito in red.hitos],
        y=[hito.curada for hito in red.hitos],
        vueltas=[hito.vuelta for hito in red.hitos],
        alCrecer=[hito.crecida for hito in red.hitos],
        alPaso1000=[hito.paso_1000 for hito in red.hitos],
    )


def grafica_del_error(medidas):
    """El error de las tres redes a lo largo del entrenamiento."""
    con, sin, memoria = (medidas.redes[red] for red in ("con", "sin", "memoria"))
    minuto = con.entrenamiento.minuto
    parada = con.entrenamiento.minutos_parada()
    if parada > 0.5:
        parones = f"{en_espanol(parada, 1)} minutos se fueron en parones."
    else:
        parones = "No hubo parones largos."
    return dict(
        titulo="Error",
        **curva_de_error(con),
        ejex="minutos de reloj entrenando",
        ejey="error por célula (más bajo es mejor)",
        desdeUnaCelula=de_dos_en_dos(con.entrenamiento.semilla),
        sin=curva_de_error(sin),
        marcas=[
            dict(x=minuto(5000), t=EMPIEZAN_LAS_AVERIAS),
            dict(x=minuto(12000), t="desde aquí corrige con pasos más pequeños"),
            dict(x=minuto(25000), t="y más pequeños todavía"),
        ],
        nota=(
            "Del registro, una media cada 200 vueltas, 30.000 en total. Las primeras 5.000 son "
            "comunes a todas. El error de la red con averías es más alto por dos motivos: cuenta "
            "también las letras viejas y rotas que está curando, y dibuja algo peor las recién "
            "nacidas. Empezando siempre de una célula acaban en "
            f"{en_espanol(al_final(con, 'semilla'), 4)} y "
            f"{en_espanol(al_final(sin, 'semilla'), 4)}. Es reloj de pared: la máquina entrenaba "
            f"dos redes a la vez, con dos núcleos cada una, y hacía otras cosas. {parones}"
        ),
        memoria=curva_de_error(memoria),
    )


def grafica_del_examen(medidas):
    """El examen corto de las tres redes en cada momento guardado del entrenamiento."""
    con, sin, memoria = (medidas.redes[red] for red in ("con", "sin", "memoria"))
    casos_por_punto = con.hitos[0].casos
    suya = curva_del_examen(con)
    return dict(
        titulo="Examen",
        x=suya.pop("x"),
        y=suya.pop("y"),
        ejex="minutos de reloj entrenando",
        ejey="parecido 100 pasos después de la herida",
        **suya,
        casosPorPunto=casos_por_punto,
        sin=curva_del_examen(sin),
        marcas=[dict(x=con.entrenamiento.minuto(5000), t=EMPIEZAN_LAS_AVERIAS)],
        nota=(
            "Medido después, sobre los números guardados en cada momento. Las mismas "
            f"{casos_por_punto} heridas en todos los puntos, cuatro por forma."
        ),
        memoria=curva_del_examen(memoria),
    )


def filas_de_una_red(red, titulos):
    """Las cuatro filas de una red: recién crecida, curada, al final y sin tocarla."""
    recien_crecida, curada, al_acabar, sin_tocarla = titulos
    resumen, casos = red.resumen, red.casos
    return [
        fila(recien_crecida, cifras_en(resumen, HERIDA, 100)),
        fila(curada, cifras_en(resumen, HERIDA, 200), seLee=cuantas_se_reconocen(casos, 200)),
        fila(al_acabar, cifras_en(resumen, HERIDA, 2000), seLee=cuantas_se_reconocen(casos, 2000)),
        fila(sin_tocarla, cifras_en(resumen, SIN_HERIDA, 2000)),
    ]


def grupo(casos, formas, paso):
    """Cómo les va, con herida, a unas cuantas formas."""
    filas = en_el_paso(casos, "A", paso, [forma in formas for forma in casos["forma"]])
    logrado = casos["parecido"][filas]
    return dict(
        casos=int(filas.sum()),
        parecido=round(float(logrado.mean()), 3),
        bien=int((logrado >= UMBRAL).sum()),
        seLee=int((casos["se_lee_como"][filas] == casos["forma"][filas]).sum()),
    )


def filas_del_examen(medidas):
    """Primero la red de la página y debajo, para comparar, las otras dos."""
    con, sin, memoria = (medidas.redes[red] for red in ("con", "sin", "memoria"))
    recien_crecida, *despues = filas_de_una_red(
        con,
        (
            "Recién crecida, paso 100",
            "100 pasos después de la herida",
            "1.900 pasos después de la herida",
            "Paso 2.000 sin haberla tocado",
        ),
    )
    de_las_otras = []
    for red, que in (
        (sin, "Sin averías ni memoria larga"),
        (memoria, "Con memoria larga, sin averías"),
    ):
        de_las_otras += filas_de_una_red(
            red,
            (
                f"{que}: recién crecida",
                f"{que}: 100 pasos después de la herida",
                f"{que}: 1.900 pasos después",
                f"{que}: paso 2.000 sin haberla tocado",
            ),
        )
    return [
        recien_crecida,
        fila(
            "Recién herida: lo que quedaría si la red no hiciera nada",
            con.resumen[HERIDA][SIN_ACTUAR],
        ),
        *despues,
        *de_las_otras,
    ]


def sin_piezas_diminutas(medidas):
    """El mismo examen, sin las formas que caben casi enteras en una herida."""
    con, sin = (medidas.redes[red].casos for red in ("con", "sin"))
    dibujos = medidas.formas.dibujos
    grandes = {
        forma
        for forma in medidas.usadas
        if (dibujos[forma, ..., 0] > SE_VE).sum() >= CELULAS_DE_UNA_GRANDE
    }
    return dict(
        que=(
            "Lo mismo sin el punto, el acento y la tilde, que caben casi enteros en una herida: "
            f"{len(grandes)} formas"
        ),
        con={str(paso): grupo(con, grandes, paso) for paso in (200, 2000)},
        sin={str(paso): grupo(sin, grandes, paso) for paso in (200, 2000)},
    )


def tabla_del_examen(medidas):
    """La tabla del examen y sus condiciones."""
    return dict(
        pregunta=PREGUNTA,
        unidad="parecido con la forma (1 es idéntica)",
        umbral=UMBRAL,
        condiciones=(
            f"36 formas y {medidas.repeticiones} heridas distintas en cada una: "
            f"{con_puntos(medidas.casos_por_fila)} casos por fila. Crece 100 pasos desde una "
            "célula, se le borra un disco de radio 4 a 12 células con el centro al azar sobre la "
            "forma y se la deja sola hasta el paso 2.000. Parecido: células que se ven donde "
            "deben, entre todas las que se ven o deberían verse. «Bien» es 0,90 o más. Se fijó "
            "antes de medir ninguna red: correr la forma entera una célula ya la deja en 0,79. "
            "Todas las redes reciben las mismas heridas y el mismo azar. «min» y «max» dejan "
            "fuera al 10 % peor y al 10 % mejor. Es una red de cada tipo, de un solo "
            "entrenamiento: son heridas distintas, no redes distintas."
        ),
        filas=filas_del_examen(medidas),
        sinPiezasDiminutas=sin_piezas_diminutas(medidas),
        caraACara=medidas.cara_a_cara,
        caraACaraMemoria=medidas.cara_a_cara_memoria,
    )


def frase_repetidas(medidas):
    """El parecido, sin tocarlas, de las dos redes repetidas desde cero."""
    return " y ".join(en_espanol(media) for media in medidas.repetidas)


def decision_memoria_larga(medidas):
    """Lo que cambia entre la que no tiene nada y la que solo tiene memoria larga."""
    con, sin, memoria = (
        cifras_en(medidas.redes[red].resumen, SIN_HERIDA, 2000)["media"]
        for red in ("con", "sin", "memoria")
    )
    return dict(
        problema=(
            "Sabía crecer, pero no parar. Pasados los 66 pasos que practicaba, se deshacía sola."
        ),
        decision=(
            "Memoria larga: en vez de empezar siempre de una célula, sigue viviendo donde se quedó."
        ),
        con=round(memoria, 3),
        sin=round(sin, 3),
        unidad=UNIDAD,
        casos=medidas.casos_por_fila,
        que="parecido en el paso 2.000, sin tocarla",
        nota=(
            "La de la memoria larga aquí no ha visto averías: solo cambia una cosa. La que "
            f"además las vio se queda en {en_espanol(con)}."
        ),
    )


def decision_averias(medidas):
    """Lo que cambia entre la que solo tiene memoria larga y la de la página."""
    con, sin, memoria = (medidas.redes[red].resumen for red in ("con", "sin", "memoria"))
    curada, curada_sin, curada_memoria = (
        cifras_en(red, HERIDA, 200) for red in (con, sin, memoria)
    )
    sola, sola_memoria = (cifras_en(red, SIN_HERIDA, 2000)["media"] for red in (con, memoria))
    recien_herida = con[HERIDA][SIN_ACTUAR]["media"]
    return dict(
        problema="Si le arrancabas un trozo, volvía a su sitio menos de la mitad.",
        decision=(
            "Averías: en tres de cada diez prácticas, como mucho, se le borra un disco antes de "
            "seguir."
        ),
        con=round(curada["media"], 3),
        sin=round(curada_memoria["media"], 3),
        unidad=UNIDAD,
        casos=medidas.casos_por_fila,
        que=(
            "parecido 100 pasos después de la herida. La herida lo deja en "
            f"{en_espanol(recien_herida)}"
        ),
        nota=(
            "Las dos con memoria larga: solo cambian las averías. Vuelven a su sitio "
            f"{round(100 * curada['repuesto'])} de cada 100 células arrancadas, frente a "
            f"{round(100 * curada_memoria['repuesto'])}. La que solo practicó crecer repone "
            f"{round(100 * curada_sin['repuesto'])}, pero luego se deshace. "
            "Sin tocarla, en el paso 2.000 la que las "
            f"vio se conserva peor, {en_espanol(sola)} frente a {en_espanol(sola_memoria)}. "
            "Pero no se puede achacar a las averías: las dos repetidas desde cero, que también las "
            f"vieron, se quedan en {frase_repetidas(medidas)}."
        ),
    )


def decision_crecer_primero(medidas):
    """Lo que cambia entre empezar con averías y empezar solo creciendo."""
    parecido_60, casos_60 = medidas.crecer_primero
    parecido_60_con_averias, _ = medidas.averias_desde_el_principio
    return dict(
        problema=(
            "Con averías desde la primera vuelta y el logotipo entre las formas, no arrancaba: ni "
            "siquiera aprendía a crecer."
        ),
        decision="Primero solo crecer, 5.000 vueltas. Después, las averías.",
        con=parecido_60,
        sin=parecido_60_con_averias,
        unidad=UNIDAD,
        casos=casos_60,
        que="parecido en el paso 60, sin herida",
        nota=(
            "La que empezó con averías se paró en la vuelta 2.800 y se tiró; se compara con la "
            "otra en la 3.000. Es una sola tirada de cada una. La red anterior, con menos formas "
            "y sin el logotipo, sí arrancó con averías desde el principio, aunque más despacio."
        ),
    )


def trayectorias(medidas):
    con, sin, memoria = (medidas.redes[red].resumen for red in ("con", "sin", "memoria"))
    return dict(
        que="parecido medio paso a paso: [paso, media, p10, p90, cuántas llegan a 0,90]",
        herida=100,
        recienHerida=round(con[HERIDA][SIN_ACTUAR]["media"], 3),
        con=trayectoria(con, HERIDA, PASOS_CON_HERIDA),
        sin=trayectoria(sin, HERIDA, PASOS_CON_HERIDA),
        conSinHerida=trayectoria(con, SIN_HERIDA, PASOS_SIN_HERIDA),
        sinSinHerida=trayectoria(sin, SIN_HERIDA, PASOS_SIN_HERIDA),
        memoria=trayectoria(memoria, HERIDA, PASOS_CON_HERIDA),
        memoriaSinHerida=trayectoria(memoria, SIN_HERIDA, PASOS_SIN_HERIDA),
    )


def donde_falla(medidas):
    """Lo que no hace bien, con dibujos de casos del medio."""
    con, sin, memoria = (medidas.redes[red].resumen for red in ("con", "sin", "memoria"))
    casos = con_puntos(medidas.casos_por_fila)
    final, final_memoria = (cifras_en(red, HERIDA, 2000) for red in (con, memoria))
    sola, sola_memoria = (cifras_en(red, SIN_HERIDA, 2000) for red in (con, memoria))
    en_el_60, en_el_60_sin = (cifras_en(red, SIN_HERIDA, 60)["media"] for red in (con, sin))
    logotipo = next(forma for forma in con["formas"] if forma["letra"] == "⊕")
    return [
        dict(
            t=(
                "Se va deformando con el tiempo. En el paso 2.000 el parecido medio baja a "
                f"{en_espanol(final['media'])}, casi lo que dejó la herida, y solo "
                f"{final['bien']} de {casos} llegan a 0,90. Sin tocarla, "
                f"{en_espanol(sola['media'])} y {sola['bien']}. Al entrenar casi nunca vivió "
                f"tanto: como mucho {round(100 * medidas.edades['mas_de_1000'])} de cada 100 "
                "correcciones le llegaron con más de 1.000 pasos vividos (calculado repitiendo "
                "su sorteo)."
            ),
            muestra=[medidas.muestra_tipica(forma["letra"]) for forma in peores_letras(con)],
        ),
        dict(
            t=frase_arrasadas(con),
            muestra=[medidas.muestra_tipica(letra, 200) for letra in "´.˜"],
        ),
        dict(
            t=(
                f"El logotipo nunca le sale perfecto: {en_espanol(logotipo['crece'])} recién "
                f"crecido, y ninguna de las {medidas.repeticiones} veces llega a 0,90. Curado, "
                f"{en_espanol(logotipo['curada'])}. En el paso 2.000, "
                f"{en_espanol(logotipo['final'])}."
            ),
            muestra=[medidas.muestra_tipica("⊕")],
        ),
        dict(
            t=(
                "Aprender a curarse le cuesta dibujo. En el paso 60, dentro de lo que las dos "
                f"practicaron, saca {en_espanol(en_el_60)}; la que solo aprendió a crecer, "
                f"{en_espanol(en_el_60_sin)}."
            )
        ),
        dict(
            t=(
                "Sin tocarla se conserva peor que la que no vio averías: "
                f"{en_espanol(sola['media'])} en el paso 2.000 frente a "
                f"{en_espanol(sola_memoria['media'])}. No se puede achacar a las averías: las dos "
                "repetidas desde cero, que también las vieron, se quedan en "
                f"{frase_repetidas(medidas)}. Tras la herida acaban en 0,90 o más "
                f"{final['bien']} de {casos}, y "
                f"{final_memoria['bien']} en la que no vio averías, aunque de media esa queda "
                f"peor, {en_espanol(final_memoria['media'])} frente a "
                f"{en_espanol(final['media'])}."
            )
        ),
        dict(t=frase_peores(con)),
        dict(t=frase_herida_grande(con)),
    ]


def muestras(medidas):
    """El logotipo y las letras de la marca, con las dos redes y la misma herida."""
    casos = []
    for letra in "⊕ercl":
        repeticion = medidas.tipica(letra)
        casos.append(
            dict(
                con=medidas.muestra(letra, repeticion),
                sin=medidas.muestra(letra, repeticion, "sin"),
            )
        )
    return dict(
        que=(
            "el caso del medio de cada forma, no el mejor: mitad mejores y mitad peores en el paso "
            "2.000. Misma herida en las dos redes"
        ),
        casos=casos,
    )


def coste(medidas):
    entrenamiento = medidas.redes["con"].entrenamiento
    return dict(
        minutos=round(entrenamiento.minutos_de_reloj),
        nucleos=2,
        numeros=COMUNES,
        numerosPorForma=OCULTAS,
        formas=len(medidas.usadas),
        kb=round((COMUNES + len(LETRAS) * OCULTAS) * 2 / 1000),
        minutosProcesador=round(medidas.minutos_de_procesador),
        multiplicacionesPorCelulaYPaso=ENTRADAS * OCULTAS + OCULTAS * CANALES,
        nota=(
            f"Las 5.000 primeras vueltas, {en_espanol(entrenamiento.minuto(5000), 1)} minutos, con "
            "cuatro núcleos. El reloj cuenta también lo que la máquina hacía a la vez. No cuentan "
            "los intentos descartados, que están en los registros. Los kB incluyen diez formas que "
            "se guardan pero no se entrenaron."
        ),
    )


def redacta(medidas):
    """Todo lo que va en datos.js, en su orden."""
    comprueba_lo_que_se_dice(medidas)
    con, sin, memoria = (medidas.redes[red] for red in ("con", "sin", "memoria"))
    return dict(
        frase=(
            "De una sola célula saca una letra entera. Si le arrancas un trozo, rehace la mayor "
            "parte."
        ),
        cifras=cifras_de_portada(medidas),
        aprendio=lo_que_aprendio(medidas),
        curva=[grafica_del_error(medidas), grafica_del_examen(medidas)],
        decisiones=[
            decision_memoria_larga(medidas),
            decision_averias(medidas),
            decision_crecer_primero(medidas),
        ],
        examen=tabla_del_examen(medidas),
        trayectoria=trayectorias(medidas),
        porRadio=dict(
            con=con.resumen["por_radio"],
            sin=sin.resumen["por_radio"],
            memoria=memoria.resumen["por_radio"],
        ),
        porForma=por_forma(con.resumen, sin.resumen),
        falla=donde_falla(medidas),
        muestras=muestras(medidas),
        dado=DADO,
        coste=coste(medidas),
        fuentes=FUENTES,
        casos=caso_a_caso(
            medidas.usadas,
            medidas.repeticiones,
            con=con.casos,
            sin=sin.casos,
            memoria=memoria.casos,
        ),
        **ensayos(
            con.casos,
            sin.casos,
            "sin averías ni memoria larga: faltan las dos cosas, no solo las averías",
            "Medida más blanda, añadida después de ver la red anterior y antes de medir estas: "
            "lo que queda 1.900 pasos después se parece más a su forma que a cualquiera de las "
            "otras 35",
            valoresMemoria=memoria.casos,
        ),
    )
