"""Las cifras de «Los datos» con las letras de la marca y durmiéndose al acabar.

    python3 nuevared/duerme.py ../web [fila,columna,radio]        # después de monta.py

Parte de lo que ya hay en datos-crece.js y datos-crece-formas.js: el ensayo de las tres redes sigue
siendo cierto y se queda, con un rótulo que dice que es de antes de dormirse. Lo demás se cambia por
lo del examen nuevo, que son cuatro registros con las mismas heridas (../sueno/oficial/): la red de
la página y la que solo practicó crecer, cada una durmiéndose y sin dormirse. En datos-placas.js
pone las medidas de placas/. Los resultados se leen todos de los ficheros.

Los minutos de las placas y la nota de lo que costó se suman a lo que ya hubiera, así que hay que
lanzarlo una sola vez sobre cada página. La herida del dibujo de la «e» es, si no se dice otra, un
disco de radio 9 en la fila 20 y la columna 12.
"""

import json
import sys
from collections import namedtuple
from pathlib import Path

import numpy as np

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI.parent))
from datos_hitos import vida
from examen.frases import PREGUNTA, cifra_de_lo_que_repone, cifra_de_los_numeros
from examen.frases import frase_arrasadas, frase_herida_grande, frase_peores
from examen.resume import HERIDA, SIN_ACTUAR, SIN_HERIDA, lee_casos, mismas_heridas, resume_red
from examen.resume import en_el_paso
from examen.tablas import PASOS_CON_HERIDA, caso_a_caso, cifras_en, con_puntos
from examen.tablas import cuantas_se_reconocen, en_espanol, ensayos, fila, por_forma, trayectoria
from exporta import separa_json
from mira import MARCA, VIGILIA, carga_formas, carga_pesos, formas_en_uso, lee_vueltas
from placas.datos import cuantas_bien, dibujos_de, en_corto, escribe_datos_placas, resume_placas
from registro import VUELTAS_POR_LINEA, lee_registro, minutos_de_reloj

OFICIAL = AQUI.parent / "sueno/oficial"
CASOS = 2304
HERIDA_DEL_DIBUJO = (20, 12, 9)  # fila, columna y radio
LO_QUE_CAMBIA = ("parecido", "perdida", "visibles", "repuesto")
CABECERA_PLACAS = (
    "// El símbolo de Ercel en nueve placas. Lo escribe entrenamiento/ercel/marca/duerme.py desde "
    "mide_placas.cpp.\n"
)

# Los cuatro exámenes, en el orden de las tablas: el registro y cómo se llama en la página.
EXAMENES = {
    "con_duerme": "Crece, se cura y se duerme (la de la página)",
    "con_despierta": "Crece y se cura, sin dormirse",
    "sin_duerme": "Solo practicó crecer, con la regla de dormirse",
    "sin_despierta": "Solo practicó crecer, sin dormirse",
}
# Los cuatro dibujos de la «e»: el nombre en la página, la red y si se duerme.
VIDAS = (
    ("nada", "sin", False),
    ("nada-duerme", "sin", True),
    ("cura", "con", False),
    ("todo", "con", True),
)

Examen = namedtuple("Examen", "que casos resumen")


def lee_examenes():
    """Los cuatro exámenes. Tienen que ser con las mismas heridas, o no se pueden comparar."""
    examenes = {}
    for registro, que in EXAMENES.items():
        _, casos = lee_casos(OFICIAL / f"{registro}.csv")
        examenes[registro] = Examen(que, casos, resume_red(casos))
    primero = examenes["con_duerme"]
    assert all(mismas_heridas(primero.casos, otro.casos) for otro in examenes.values())
    assert cifras_en(primero.resumen, HERIDA, 2000)["casos"] == CASOS
    return examenes


def media(examen, brazo, paso):
    """El parecido medio, como se escribe en las frases."""
    return en_espanol(cifras_en(examen.resumen, brazo, paso)["media"])


def cifras_de_portada(examenes):
    con, despierta = examenes["con_duerme"], examenes["con_despierta"]
    sin_nada = examenes["sin_despierta"]
    return [
        cifra_de_los_numeros(),
        cifra_de_lo_que_repone(con.resumen),
        dict(
            v=media(con, HERIDA, 2000),
            que=(
                "de parecido 1.900 pasos después de la herida. Si no se duerme, "
                f"{media(despierta, HERIDA, 2000)}; si solo practicó crecer y no se duerme, "
                f"{media(sin_nada, HERIDA, 2000)}"
            ),
        ),
    ]


def condiciones(repeticiones):
    return (
        f"36 formas y {repeticiones} heridas distintas en cada una: {con_puntos(CASOS)} casos por "
        "fila. Crece 100 pasos desde una célula, se le borra un disco de radio 4 a 12 células "
        "con el centro al azar sobre la forma y se la deja sola hasta el paso 2.000. Parecido: "
        "células que se ven donde deben, entre todas las que se ven o deberían verse. El 0,90 se "
        "fijó antes de medir ninguna red: correr la forma entera una célula ya la deja en 0,79. "
        "Todas reciben las mismas heridas y el mismo azar. Dormirse es una regla escrita a mano, "
        f"igual para todas las células: al nacer, o cuando su luz da un salto, le quedan {VIGILIA} "
        "pasos despierta, y cada paso gasta uno. De la herida no le avisa nadie. Sus números se "
        "eligieron con otras heridas, y lo que se le pedía se escribió antes de pasar este examen."
    )


def aun_se_movian(casos):
    """Cuántas letras heridas cambiaron algo entre las dos últimas medidas, la 1.500 y la 2.000."""
    antes, final = (
        np.column_stack([casos[que][en_el_paso(casos, "A", paso)] for que in LO_QUE_CAMBIA])
        for paso in (1500, 2000)
    )
    return int((antes != final).any(axis=1).sum())


def filas_del_examen(examenes):
    con = examenes["con_duerme"].resumen
    filas = [
        fila("Recién crecida, paso 100", cifras_en(con, HERIDA, 100)),
        fila("Recién herida: lo que quedaría si la red no hiciera nada", con[HERIDA][SIN_ACTUAR]),
    ]
    for que, casos, resumen in examenes.values():
        filas += [
            fila(
                f"{que}: 100 pasos después de la herida",
                cifras_en(resumen, HERIDA, 200),
                seLee=cuantas_se_reconocen(casos, 200),
            ),
            fila(
                f"{que}: 1.900 pasos después",
                cifras_en(resumen, HERIDA, 2000),
                seLee=cuantas_se_reconocen(casos, 2000),
            ),
            fila(f"{que}: paso 2.000 sin haberla tocado", cifras_en(resumen, SIN_HERIDA, 2000)),
        ]
    return filas


def curarse_y_dormirse(examenes):
    """La tabla que separa las dos cosas: lo que hace cada una de las cuatro."""
    recien_herida = examenes["con_duerme"].resumen[HERIDA][SIN_ACTUAR]["media"]
    tabla = []
    for que, casos, resumen in examenes.values():
        curada, final = (cifras_en(resumen, HERIDA, paso) for paso in (200, 2000))
        tabla.append(
            dict(
                que=que,
                parecido200=round(curada["media"], 3),
                parecido2000=round(final["media"], 3),
                bien2000=final["bien"],
                seLee=cuantas_se_reconocen(casos, 2000),
                casos=CASOS,
                repuesto=round(curada["repuesto"], 3),
                repuesto2000=round(final["repuesto"], 3),
                sinTocar=round(cifras_en(resumen, SIN_HERIDA, 2000)["media"], 3),
                recienHerida=round(recien_herida, 3),
                crecida=round(cifras_en(resumen, HERIDA, 100)["media"], 3),
            )
        )
    return tabla


def donde_falla(examenes, placas, repeticiones):
    con, despierta = examenes["con_duerme"], examenes["con_despierta"]
    sin_duerme = examenes["sin_duerme"]
    logotipo = next(forma for forma in con.resumen["formas"] if forma["letra"] == "⊕")
    frases = [
        (
            "No se cura del todo. Tras la herida el parecido medio vuelve a "
            f"{media(con, HERIDA, 200)}, no al {media(con, HERIDA, 100)} de recién crecida, y "
            f"solo {con_puntos(cifras_en(con.resumen, HERIDA, 2000)['bien'])} de "
            f"{con_puntos(CASOS)} llegan a 0,90. Lo que no repone antes de dormirse se queda así."
        ),
        (
            "Que dure no lo ha aprendido ella: hace falta la regla de dormirse, escrita a mano. Sin "
            f"la regla, a los 1.900 pasos de la herida baja a {media(despierta, HERIDA, 2000)}; sin "
            f"tocarla, a {media(despierta, SIN_HERIDA, 2000)}. Y la regla sola no basta: con ella, "
            f"la que solo practicó crecer acaba en {media(sin_duerme, HERIDA, 2000)}: casi siempre "
            f"se duerme, pero ya estropeada, y {aun_se_movian(sin_duerme.casos)} de "
            f"{con_puntos(CASOS)} veces aún se movía al final. Se intentó cuatro veces que "
            "aprendiera a durar sin la regla, y no salió."
        ),
        frase_arrasadas(con.resumen),
        (
            f"El logotipo de una pieza nunca le sale perfecto: {en_espanol(logotipo['crece'])} "
            f"recién crecido, y {logotipo['bien_curada'] or 'ninguna'} de las {repeticiones} veces "
            "llega a 0,90. Por eso en la obra el símbolo son nueve placas, cada una con su célula: "
            f"{en_espanol(np.mean(placas['con']['p100']))} y {cuantas_bien(placas['con'], 'p100')} "
            f"de {len(placas['con']['p100'])}. Al símbolo, dormirse le resta: tras una herida "
            f"acaban casi idénticos {cuantas_bien(placas['con'], 'p2000')} de "
            f"{len(placas['con']['p2000'])}; sin dormirse, "
            f"{cuantas_bien(placas['con_despiertas'], 'p2000')}."
        ),
        frase_peores(con.resumen),
        frase_herida_grande(con.resumen),
    ]
    return [dict(t=frase) for frase in frases]


def minutos_de_practica():
    """Lo que tardaron las vueltas 30.000 a 51.000, sumando los segundos del registro."""
    lineas = [*lee_registro(AQUI / "tren/con.log"), *lee_registro(AQUI / "junta/con.log")]
    return sum(linea.segundos * VUELTAS_POR_LINEA for linea in lineas) / 60


def cambia_textos(datos):
    """Las letras e, r, c y l ya no son de la tipografía Archivo: son las del logotipo."""
    cambios = {
        "Las letras: tipografía Archivo, de Omnibus-Type": (
            "Las mayúsculas y los signos: tipografía Archivo, de Omnibus-Type"
        ),
        "El logotipo: el fichero oficial de Ercel.": (
            "El símbolo y las letras e, r, c, l: el logotipo oficial de Ercel."
        ),
    }
    for antes, ahora in cambios.items():
        datos["fuentes"] = [fuente.replace(antes, ahora) for fuente in datos["fuentes"]]
    texto = datos["aprendio"]["texto"]
    texto = texto.replace("las letras e, r, c, l", "las letras e, r, c, l de la marca")
    datos["aprendio"] = dict(texto=texto)


def renueva_coste(coste):
    """Lo que costó entrenarla, con las vueltas de después de la 30.000."""
    hasta_la_30000 = minutos_de_reloj(lee_registro(AQUI.parent / "registros/c.log"))
    despues = minutos_de_practica()
    coste["minutos"] = round(hasta_la_30000) + round(despues)
    coste["nota"] += (
        f" Los últimos {en_espanol(despues, 0)} minutos, con cuatro núcleos y de la vuelta 30.000 "
        "a la 51.000, son para las cuatro letras de la marca y para practicar durmiéndose; las "
        "nueve placas del símbolo, aparte."
    )


def renueva_datos(datos, examenes, placas):
    """Cambia en su sitio lo que dice datos-crece.js por lo del examen nuevo."""
    con, sin = examenes["con_duerme"], examenes["sin_despierta"]
    usadas = formas_en_uso()
    repeticiones = CASOS // len(usadas)

    datos.pop("muestras", None)
    datos["cifras"] = cifras_de_portada(examenes)
    datos["examen"].update(
        pregunta=PREGUNTA,
        condiciones=condiciones(repeticiones),
        filas=filas_del_examen(examenes),
    )
    for del_ensayo in ("sinPiezasDiminutas", "caraACara", "caraACaraMemoria"):
        datos["examen"].pop(del_ensayo, None)
    datos["cuatro"] = curarse_y_dormirse(examenes)
    caminos = {
        nombre: trayectoria(examenes[registro].resumen, HERIDA, PASOS_CON_HERIDA)
        for nombre, registro in (
            ("con", "con_duerme"),
            ("sin", "sin_despierta"),
            ("despierta", "con_despierta"),
            ("sinDuerme", "sin_duerme"),
        )
    }
    datos["trayectoria"] = dict(
        que=datos["trayectoria"]["que"],
        herida=100,
        recienHerida=round(con.resumen[HERIDA][SIN_ACTUAR]["media"], 3),
        **caminos,
    )
    datos["porRadio"] = dict(con=con.resumen["por_radio"], sin=sin.resumen["por_radio"])
    datos["porForma"] = por_forma(con.resumen, sin.resumen)
    datos["casos"] = caso_a_caso(usadas, repeticiones, con=con.casos, sin=sin.casos)
    datos.update(
        ensayos(
            con.casos,
            sin.casos,
            "solo practicó crecer y no se duerme",
            "Medida más blanda: lo que queda 1.900 pasos después se parece más a su forma que a "
            "cualquiera de las otras 35",
        )
    )
    datos["falla"] = donde_falla(examenes, placas, repeticiones)
    renueva_coste(datos["coste"])
    cambia_textos(datos)


def escribe_datos_crece(web, examenes, placas):
    """datos-crece.js: los datos, y detrás el ensayo de las tres redes, al que se le pone rótulo."""
    fichero = web / "datos-crece.js"
    antes, datos, resto = separa_json(fichero.read_text(encoding="utf-8"), "{const D=")
    renueva_datos(datos, examenes, placas)
    resto = resto.replace(
        "Sin averías ni memoria larga, <b>", "Si solo practicó crecer y no se duerme, <b>"
    )
    entre_medias, tercera, despues = separa_json(resto, "window.DATOS.crece.tercera=")
    tercera["que"] = (
        "El ensayo que decidió cómo entrenarla: tres redes, las mismas 2.304 heridas. Antes de las "
        "letras de la marca y sin dormirse"
    )
    cuerpo = json.dumps(datos, ensure_ascii=False, separators=(",", ":"))
    texto = antes + cuerpo + entre_medias + json.dumps(tercera, ensure_ascii=False) + despues
    fichero.write_text(texto, encoding="utf-8")
    return datos


def escribe_la_e(web, herida):
    """datos-crece-formas.js: la «e» de la marca, cuatro veces con la misma herida."""
    formas = carga_formas(AQUI / "targets.npz")
    vidas = []
    for nombre, red, se_duerme in VIDAS:
        fichero = AQUI / f"junta/{red}.bin"
        vigilia = VIGILIA if se_duerme else None
        pasos = vida(carga_pesos(fichero), MARCA["e"], formas, herida, vigilia)
        vidas.append(dict(red=nombre, vueltas=lee_vueltas(fichero), pasos=pasos))
        print("e", nombre, [(paso["p"], paso.get("iou")) for paso in pasos])
    fichero = web / "datos-crece-formas.js"
    antes, datos, despues = separa_json(fichero.read_text(encoding="utf-8"), ".crece??={},")
    datos["letra"] = dict(
        nombre="e",
        que="La primera letra de ercel, con la misma herida en las cuatro",
        vidas=vidas,
    )
    fichero.write_text(antes + json.dumps(datos) + despues, encoding="utf-8")


def escribe_placas(web, placas):
    """datos-placas.js: el símbolo, durmiéndose, y cuántos acaban bien si no se duerme."""
    de_antes = separa_json((web / "datos-placas.js").read_text(encoding="utf-8"), "{placas:")[1]
    practica = lee_registro(AQUI / "placas/con.log")[-1].minutos
    datos = {red: resume_placas(placas[red]) for red in ("con", "sin")}
    datos["con"]["g"] = dibujos_de(placas["con"])
    datos["minutos"] = round(de_antes["minutos"] + practica, 1)
    datos["que"] = (
        "El símbolo, en nueve placas: cada una nace de su célula y tiene sus 128 números. 64 "
        "veces, con las reglas del examen: 100 pasos, una herida de 4 a 12 células de radio y "
        "1.900 pasos más. Se duermen al acabar, como las letras."
    )
    datos["despiertas"] = {
        red: cuantas_bien(placas[f"{red}_despiertas"], "p2000") for red in ("con", "sin")
    }
    escribe_datos_placas(datos, CABECERA_PLACAS, web)
    return datos


def main():
    if len(sys.argv) not in (2, 3):
        sys.exit("uso: python3 nuevared/duerme.py carpeta-web [fila,columna,radio]")
    web = Path(sys.argv[1])
    herida = HERIDA_DEL_DIBUJO
    if len(sys.argv) > 2:
        herida = tuple(map(float, sys.argv[2].split(",")))
    placas = {
        medida: json.loads((AQUI / f"placas/{medida}.json").read_text())
        for medida in ("con", "sin", "con_despiertas", "sin_despiertas")
    }
    datos = escribe_datos_crece(web, lee_examenes(), placas)
    escribe_la_e(web, herida)
    simbolo = escribe_placas(web, placas)

    for una in datos["cuatro"]:
        print(json.dumps(una, ensure_ascii=False))
    print(en_corto(simbolo), simbolo["despiertas"], datos["coste"]["minutos"])
    print(*[falla["t"] for falla in datos["falla"]], sep="\n")
    de_la_marca = [forma for forma in datos["porForma"] if forma["letra"] in "ercl⊕"]
    print([(forma["nombre"], forma["curada"], forma["final"]) for forma in de_la_marca])


if __name__ == "__main__":
    main()
