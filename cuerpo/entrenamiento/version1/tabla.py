# escribe motor/tabla.json, el texto del panel de la pieza, con lo medido: python3 tabla.py
import json, os

S = "./"
M = S + "motor/"
J = lambda n: json.load(open(M + n))
ex, su, ct = J("d_examen.json"), J("d_suelos.json"), J("d_controles.json")
dc = J("d_ensayos.json")["desdeCero"]
mo = lambda n: json.load(open(S + "mon/%s.json" % n))
n1 = lambda x: ("%.1f" % x).replace(".", ",")
n2 = lambda x: ("%.2f" % x).replace(".", ",")
V = lambda k, q=ex: n1(q[k]["media"]) + " m/s"
de = lambda n: (
    "%d de %d" % (mo(n)["bien"], mo(n)["total"])
    if mo(n)["bien"]
    else "ninguna de %d" % mo(n)["total"]
)
f = [
    ("Con sus cinco patas", V("sorteados_5")),
    ("Recién perdida una", V("sorteados_quita1")),
    ("Recién perdidas dos", V("sorteados_quita2")),
    ("Si se le cortan los mensajes", V("sorteados_sin")),
    ("Con los mensajes de otro cuerpo", V("ajenos", ct)),
    ("Con las rodillas cruzadas", V("sorteados_cruz")),
    ("Rodillas cruzadas, tras volver a practicar", V("sorteados_cruz2")),
    ("En colinas", V("suelo_colinas", su)),
    ("En escalones", V("suelo_escalones", su)),
    ("Con tres patas de nacimiento", V("sorteados_3")),
    ("Desmontada entera, se vuelve a montar sin ayuda del programa", de("arma_sola")),
    ("Lo mismo, con los mensajes cortados", de("arma_mudo_sola")),
    ("Una pata arrancada, vuelve sin ayuda del programa", de("vuelta_sola")),
    ("Lo mismo, con los mensajes cortados", de("vuelta_mudo_sola")),
]
p = lambda k, q=ex: str(q[k]["parados"])
t = (
    "<table>"
    + "".join(f'<tr><th scope="row">{a}</th><td>{b}</td></tr>' for a, b in f)
    + '</table><p class="cuerpo-cred">Velocidades: se les pide 1 metro por segundo y se hace la media de 192 cuerpos sorteados que la red no había visto, en llano salvo donde se dice. Recién perdida una pata, '
    + p("sorteados_quita1")
    + " de los 192 casi se paran; con dos, "
    + p("sorteados_quita2")
    + "; en colinas, "
    + p("suelo_colinas", su)
    + "; en escalones, "
    + p("suelo_escalones", su)
    + "; con tres patas de nacimiento, "
    + p("sorteados_3")
    + ". Montarse: 100 intentos por caso, en llano y andando. Sin ayuda tarda unos "
    + str(round(mo("arma_sola")["mediana"]))
    + " segundos. En la pieza el programa ayuda: empuja a la que se atasca y, pasados 9 segundos, el imán que engancha alcanza de medio metro a 0,9. Con esa ayuda se montan las "
    + str(mo("arma")["bien"])
    + ", y con los mensajes cortados, "
    + str(mo("arma_mudo")["bien"])
    + ", pero ninguna antes de los 9 segundos.</p>"
)
dos = next(x for x in dc["pruebas"] if x["que"] == "Recién perdida una")
h = (
    """<p>1536 cuerpos practicaron a la vez durante 32 minutos, con cuatro núcleos de un procesador de servidor y sin tarjeta gráfica. Entre todos suman 25 días de práctica simulada, unos 23 minutos cada uno. La física, la red y el entrenamiento están escritos desde cero para esta pieza. Lo que ves al principio son catorce momentos guardados de ese entrenamiento, con sus números de verdad.</p>
<p>Al practicar se le premia por ir hacia donde se le pide y a la velocidad pedida, llevar el cuerpo alto y derecho y levantar los pies al dar pasos. Se le resta por arrastrarlos, apoyar las rodillas, malgastar fuerza y alejarse de una postura de reposo elegida a mano. A la pata suelta también se le premia por ir hacia donde se le pide; aquí se le pide ir hacia su cuerpo. El orden de los pasos no se lo ha dibujado nadie. Un evaluador que ve el cuerpo entero le pone nota mientras aprende y luego se tira.</p>
<p>Aprendió con mensajes entre trozos y por eso los necesita. Pero también probamos a entrenar otra red sin ellos desde el primer día, con la misma práctica: va en llano a """
    + n2(dc["sin"])
    + """ metros por segundo, frente a """
    + n2(dc["con"])
    + """ de una igual con mensajes, y al perder una pata aguanta mejor, """
    + n2(dos["sin"])
    + """ frente a """
    + n2(dos["con"])
    + """. A cada trozo se le dice hacia dónde ir, y con eso le basta. Los mensajes son como esta aprendió a coordinarse, no la única manera.</p>
<p>Practicó con patas de menos, patas sueltas, empujones, cuestas y hielo. Con las rodillas cruzadas, nunca. Por eso al cruzarlas se cae, y lo que ves después es el entrenamiento que le hizo falta para volver a andar, grabado y acelerado. Aún necesita tantear un poco al azar: sin eso, """
    + p("sorteados_cruz2seco")
    + """ de 192 cuerpos casi se paran. Y al aprenderlo olvida lo anterior: cuando las descruzas, vuelve la red de antes.</p>
<p>Lo que se le da hecho: todos los trozos saben hacia dónde está la luz y a qué velocidad ir, y la pata suelta sabe hacia dónde está su cuerpo. Sus sentidos son perfectos, sin error ni retraso. Si nadie mueve la luz, a los pocos segundos el cuerpo también va al encuentro de su pata y la espera. A medio metro se engancha con un imán simulado. Si una pata se atasca, el programa la lanza hacia su cuerpo; si se atasca un cuerpo, lo lanza al aire y le da la vuelta. A las demás también se las ayuda: la que se queda atrás reaparece por delante, y la que se acerca demasiado a la protagonista es apartada.</p>"""
)
json.dump({"tabla": t, "hecho": h}, open(M + "tabla.json", "w"), ensure_ascii=False)
