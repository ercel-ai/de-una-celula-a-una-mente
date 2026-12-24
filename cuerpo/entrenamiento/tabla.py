"""Escribe tabla.json, el texto del panel de la pieza, con las cifras medidas dentro.

    python3 tabla.py [salida.json]      # sin decir cuál, el tabla.json de la carpeta del motor

Lee, donde diga rutas.py, d_*.json (los deja datos.mjs), lo de montaje.mjs y RED.json. Deja dos
trozos de HTML: tabla, las medidas, y hecho, cómo se entrenó.
"""

import json
import sys

from rutas import MOTOR, lee

examen, suelos, controles, primera = [
    lee(f"d_{parte}.json") for parte in ("examen", "suelos", "controles", "primera")
]
VELOCIDADES = {**examen, **suelos, **controles}
RED = lee("RED.json")
MILLONES, MINUTOS = RED["base"][-1]  # decisiones que practicó, y en cuánto tiempo
CORTE = RED["corte"]  # minuto en que a las patas se les deja de decir el rumbo
CUERPOS_A_LA_VEZ = 1536  # al practicar
DECISIONES_POR_SEGUNDO = 30


def coma(x, decimales):
    return f"{x:.{decimales}f}".replace(".", ",")


def un_decimal(x):
    return coma(abs(x) if abs(x) < 0.05 else x, 1)  # nunca -0,0


def velocidad(prueba):
    return un_decimal(VELOCIDADES[prueba]["media"]) + " m/s"


def parados(prueba):
    """Cuántos cuerpos casi se paran."""
    return VELOCIDADES[prueba]["parados"]


def montaje(prueba):
    """Lo que midió montaje.mjs en una de sus pruebas."""
    return lee(f"mon/{prueba}.json", f"{prueba}.json")


def se_rehacen(prueba):
    medida = montaje(prueba)
    return f"{medida['bien'] or 'ninguna'} de {medida['total']}"


def tabla():
    filas = [
        ("Con sus cinco patas", velocidad("sorteados_5")),
        ("Recién perdida una", velocidad("sorteados_quita1")),
        ("Recién perdidas dos", velocidad("sorteados_quita2")),
        ("Si se le cortan los mensajes", velocidad("sorteados_sin")),
        ("Con los mensajes de otro cuerpo", velocidad("ajenos")),
        ("Con las rodillas cruzadas", velocidad("sorteados_cruz")),
        ("Rodillas cruzadas, tras volver a practicar", velocidad("sorteados_cruz2")),
        ("En colinas", velocidad("suelo_colinas")),
        ("En escalones", velocidad("suelo_escalones")),
        (
            "Desmontada entera, se vuelve a montar sin ayuda del programa",
            se_rehacen("arma_sola"),
        ),
        ("Lo mismo, con los mensajes cortados", se_rehacen("arma_mudo_sola")),
        ("Una pata arrancada vuelve sin ayuda del programa", se_rehacen("vuelta_sola")),
        ("Lo mismo, con los mensajes cortados", se_rehacen("vuelta_mudo_sola")),
    ]
    html = "".join(f'<tr><th scope="row">{que}</th><td>{cifra}</td></tr>' for que, cifra in filas)
    entera = montaje("arma_sola")
    return (
        f'<table>{html}</table><p class="cuerpo-cred">'
        "Velocidades: se les pide 1 metro por segundo hacia un sitio y se mide cuánto avanzan "
        "hacia él. "
        "Es la media de 192 cuerpos sorteados que la red no había visto, en llano salvo donde se "
        "dice. "
        f"Recién perdidas dos patas, {parados('sorteados_quita2')} de los 192 casi se paran; "
        f"en colinas, {parados('suelo_colinas')}; en escalones, {parados('suelo_escalones')}. "
        "Montarse: 100 intentos por caso, en llano y andando. "
        f"Tarda unos {round(entera['mediana'])} segundos, y la que más, {round(entera['max'])}. "
        "Sin ayuda quiere decir que nadie la empuja y que el imán que engancha alcanza siempre "
        "medio metro.</p>"
    )


def como_se_hizo():
    decisiones = MILLONES * 1e6
    dias = round(decisiones / DECISIONES_POR_SEGUNDO / 86400)
    minutos_cada_uno = round(decisiones / CUERPOS_A_LA_VEZ / (DECISIONES_POR_SEGUNDO * 60))
    # cuatro redes medidas igual: las dos de la primera versión, con mensajes y sin ellos, y las
    # dos con las que se vio cómo aprende a hablarse, imitando y a solas. En m/s
    con, sin, imitando, a_solas = (
        primera[red]["anda"]["media"] for red in ("con", "sin", "habla", "sola")
    )
    sin_imitar = "no da un paso" if a_solas < 0.05 else "va a " + coma(a_solas, 2)
    parrafos = [
        f"1536 cuerpos practicaron a la vez durante {round(MINUTOS)} minutos, con cuatro núcleos "
        "de un procesador de servidor y sin tarjeta gráfica. "
        f"Entre todos suman {dias} días de práctica simulada, unos {minutos_cada_uno} minutos cada "
        "uno. "
        "La física, la red y el entrenamiento están escritos desde cero para esta pieza. "
        "Lo que ves al principio son catorce momentos guardados de ese entrenamiento, con sus "
        "números de verdad.",
        "Al practicar se le premia por ir hacia donde se le pide y a la velocidad pedida, llevar "
        "el cuerpo alto y derecho y levantar los pies al dar pasos. "
        "Se le resta por arrastrarlos, apoyar las rodillas, malgastar fuerza y alejarse de una "
        "postura de reposo elegida a mano. "
        "El orden de los pasos no se lo ha dibujado nadie. "
        "Un evaluador que ve el cuerpo entero le pone nota mientras aprende y luego se tira.",
        "En la primera versión a cada trozo se le decía hacia dónde ir. "
        "Para saber si los mensajes servían de algo entrenamos otra red sin ellos, y andaba "
        f"parecido: {coma(sin, 2)} metros por segundo frente a {coma(con, 2)}. "
        "Sobraban. Así que lo cambiamos: ahora el rumbo solo lo sabe el centro. "
        "Primero aprenden a andar sabiéndolo todos. "
        f"En el minuto {round(CORTE)} se les quita a las patas y se quedan quietas. "
        "Con unos 20 segundos más de entrenamiento vuelven a andar, ya con los mensajes. "
        "Para eso la red imita un rato a la que era antes; con esa práctica ya va a "
        f"{coma(imitando, 2)}. Sin imitarse, con la misma, {sin_imitar}.",
        "Practicó con patas de menos, patas sueltas, empujones, cuestas y hielo. "
        "Con las rodillas cruzadas, nunca. "
        f"Al cruzarlas se queda en {un_decimal(examen['sorteados_cruz']['media'])} metros por "
        "segundo, y lo que ves después es el entrenamiento que le hizo falta para mejorar, grabado "
        "y acelerado. "
        "Primero empeora, porque se le sube el azar para que pruebe cosas nuevas. "
        "Al aprenderlo olvida buena parte de lo anterior: cuando las descruzas, vuelve la red de "
        "antes.",
        "Lo que se le da hecho: el centro sabe hacia dónde está la luz y a qué velocidad ir, y el "
        "primer tramo de una pata suelta sabe hacia dónde está su cuerpo. "
        "Sus sentidos son perfectos, sin error ni retraso, y en cada gesto hay un poco de azar, el "
        "mismo con el que acabó de practicar. "
        "Si nadie mueve la luz, a los pocos segundos el cuerpo también va al encuentro de su pata "
        "y la espera. "
        "A medio metro se engancha con un imán simulado; aquí, pasados 9 segundos, alcanza más. "
        "Si una pata se atasca, el programa la lanza hacia su cuerpo; si se atasca un cuerpo, lo "
        "lanza al aire y le da la vuelta. En las medidas de arriba no se hace nada de eso. "
        "A las demás también se las ayuda: la que se queda atrás reaparece por delante, y la que "
        "se acerca demasiado a la protagonista es apartada.",
    ]
    return "\n".join(f"<p>{parrafo}</p>" for parrafo in parrafos)


if __name__ == "__main__":
    with open(sys.argv[1] if len(sys.argv) > 1 else MOTOR + "tabla.json", "w") as f:
        json.dump({"tabla": tabla(), "hecho": como_se_hizo()}, f, ensure_ascii=False)
