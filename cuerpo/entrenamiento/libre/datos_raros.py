"""Lo medido en otros cuerpos, como lo enseña la página: datos() lo da, y python3 datos_raros.py lo resume.
Lo llama ../genera_datos.py.

Con un solo centro vale lo que midió mide.mjs con la red de la página (raros.json, controles.json). Con varios, lo que
midió cadena/final.mjs, en el que solo un centro ve la luz (cadena/medidas/final.json): son los mismos cuerpos.
"""

import json, os

AQUI = os.path.dirname(os.path.abspath(__file__))
UMBRAL, PIE = 0.5, 0.9  # andar: metros por segundo, y parte del tiempo de pie
FILAS = [
    ("cinco", "Cinco patas, como practicó"),
    ("ocho", "Ocho patas"),
    ("diez", "Diez patas"),
    ("doce", "Doce patas"),
    ("distintas", "Cada pata de un tamaño"),
    ("dos", "Dos centros unidos, ocho patas"),
    ("tres", "Tres centros unidos, nueve patas"),
    ("ciempies", "Cuatro centros en fila, ocho patas"),
    ("largo", "Seis centros en fila, doce patas"),
    ("azar", "Todo al azar"),
    ("dosreves", "Seis patas, dos del revés"),
    ("colgada", "Una pata colgada de otra"),
    ("reves", "Cinco patas, una del revés"),
    ("lado", "Las cinco patas al mismo lado"),
]
# cuántas patas llevaban en la práctica los cuerpos de dos, tres y cuatro centros: de menos a más
PRACTICO = {2: (4, 8), 3: (6, 9), 4: (8, 10)}
MINUTOS = 28  # de más: 7,8 de a1, 10,8 de b1 y 9,6 de b3 (cadena/registros/ORDENES.md)
CONDICIONES = (
    "Con un solo centro anda la red de siempre, sin un minuto más de práctica. Con varios, otra igual: partió de ella y practicó 28 minutos más, con cuerpos de dos, tres y cuatro centros; con seis, nunca. "
    "192 cuerpos por fila, con medidas y roce del suelo sorteados. La red lleva algo de azar en los gestos, como en la página; la fórmula no, porque con él va más despacio. "
    "Se les pide un metro por segundo hacia un lado; se miden diez segundos después de seis de arranque. Andan si van a 0,5 metros por segundo o más y están de pie nueve de cada diez instantes: el primer centro a 20 centímetros del suelo o más, por el tamaño del cuerpo, y la espalda hacia arriba. "
    "En la fila «Todo al azar» se sortea la forma de cada uno: de uno a cuatro centros y de cuatro a doce patas. {practicados} de los {casos} son como los que practicó, con otras medidas; los demás, no. "
    "Con varios centros, a uno solo, sorteado, se le dice hacia dónde está la luz. A los otros se les dice que no la ven y cuántos centros tocan. "
    "Los centros se oyen entre sí a volumen entero; a sus patas, como siempre, a un tercio. "
    "La fórmula es la misma de siempre, dos marchas de 18 números, sin volver a ajustarla; con varios centros, cada uno va medio paso detrás del anterior. "
    "Juega con ventaja: se le dan un reloj común, el rumbo en cada pata, cuántas hay, en qué ángulo está cada una y cuáles faltan. "
    "Y con varios centros se le añade una regla: cada centro repite el rumbo que oye del vecino más cercano al que la ve."
)
NOTA_CONTROLES = "La red necesita que sus piezas se hablen y un poco de azar en los gestos: sin él, con diez o doce patas en un solo centro no anda ninguno."
NOTA_MONTAJE = (
    "Vuelven a quedar dos en cada centro, como antes. Solo un centro ve la luz. A cada pata suelta se le dice hacia dónde queda el centro más cercano al que le falten. "
    "Los centros no se separan. Eso sí: {panzaArriba} de las 100 veces acaba panza arriba y le cuesta levantarse: al minuto, {panzaMinuto} siguen así. "
    "En la página, el programa le da la vuelta. Con los mensajes cortados no se rehace ninguna. Una fórmula también lo rehace las 100, en {formula} segundos de mediana, con todos los centros viendo la luz."
)
NOTA_UNO = (
    "La red de antes no sabía hacerlo: de los {varios} sorteados con varios centros, con uno solo viendo la luz andaban {antes}, y ahora andan {ahora}. "
    "Practicó {minutos} minutos más imitando a la de antes, que los movía con todos los centros viendo la luz. "
    "Con cuerpos de hasta tres centros no bastaba: el de seis andaba en {hastaTres} de 192. Practicando lo mismo que esta, pero sin los de cuatro, en {sinCuatro}. "
    "Con tres, ningún centro practica oír el aviso de uno que tampoco la ve y pasárselo a otro. Con cuatro, sí. Es un entrenamiento de cada tipo. "
    "A una fórmula le basta una regla de una línea que repita el rumbo."
)


def lee(f):
    with open(os.path.join(AQUI, f), encoding="utf8") as a:
        return json.load(a)


def datos():
    unCentro, control = lee("raros.json"), lee("controles.json")
    varios = lee("cadena/medidas/final.json")
    junto, mudo, formula = (
        lee(f"montaje/{f}.json")
        for f in (
            "ciempies-uno-ve",
            "ciempies-uno-ve-sin-mensajes",
            "ciempies-con-formula-y-azar",
        )
    )
    assert mudo["bien"] == 0 and formula["bien"] == junto["mismoReparto"] == 100  # la nota lo dice
    sinAzar = control["sin nada de azar en los gestos"]
    conAzar = control["la fórmula, con el mismo azar en los gestos"]
    assert sinAzar["diez"]["bien"] == sinAzar["doce"]["bien"] == 0

    azar = varios["azar"]
    ficha = azar["ficha"]
    # los dos programas sortean los mismos cuerpos
    assert azar["formas"] == unCentro["azar"]["formas"] and ficha == unCentro["azar"]["ficha"]
    con, sin, mano = azar["con"], azar["sin"], azar["mano, se repite"]

    def anda(quien, cuerpos):
        """Cuántos de esos cuerpos andan."""
        return sum(quien["valores"][k] >= UMBRAL and quien["pie"][k] >= PIE for k in cuerpos)

    def comoPracticado(centros, patas, distintas, delReves, colgadas, *_):
        desde, hasta = PRACTICO.get(centros, (1, 0))
        return desde <= patas <= hasta and not (distintas or delReves or colgadas)

    deVarios = [k for k, f in enumerate(ficha) if f[0] > 1]
    practicados = [k for k, f in enumerate(ficha) if comoPracticado(*f)]
    antes = anda(azar["antes, uno"], deVarios)
    resumen = lambda q: {k: q[k] for k in ("media", "parados", "bien")}

    def clase(k, que):
        fila = {"id": k, "que": que}
        if k not in varios:
            r = unCentro[k]
            return {**fila, "casos": len(r["con"]["valores"])} | {
                q: resumen(r[q]) for q in ("con", "sin", "mano")
            }
        r = varios[k]
        return {
            **fila,
            "casos": len(r["con"]["valores"]),
            "con": resumen(r["con"]),
            "sin": resumen(r["sin"]),
            "mano": resumen(r["mano, se repite"]),
            "antes": resumen(r["antes, todos"]),
        }

    # las otras dos tandas, en el cuerpo de seis centros con uno solo viendo la luz
    seisCentros = lambda tanda: lee(f"cadena/medidas/{tanda}_filas.json")["largo"]["con"]["bien"]
    quienVe = lambda q: [varios[k][q]["bien"] for k in ("azar", "tres", "largo")]
    return {
        "pregunta": "En cuerpos sorteados, con un solo centro viendo la luz, ¿andan?",
        "umbral": UMBRAL,
        "pie": PIE,
        "practico": "con un centro, de tres a seis patas iguales; con dos, tres y cuatro centros, hasta diez patas iguales, todas del derecho",
        "condiciones": CONDICIONES.format(practicados=len(practicados), casos=len(ficha)),
        "controles": {
            "que": "Qué le hace falta a cada una",
            "cols": ["Al azar", "Doce patas", "Una del revés"],
            "filas": [
                [que, [alAzar["bien"], *(q["bien"] for q in deUno)]]
                for que, alAzar, deUno in (
                    ("La red", con, [unCentro[k]["con"] for k in ("doce", "reves")]),
                    ("Sin mensajes", sin, [unCentro[k]["sin"] for k in ("doce", "reves")]),
                    (
                        "Sin azar en los gestos",
                        azar["sin azar en los gestos"],
                        [sinAzar[k] for k in ("doce", "reves")],
                    ),
                    ("La fórmula", mano, [unCentro[k]["mano"] for k in ("doce", "reves")]),
                    (
                        "La fórmula, con ese azar",
                        azar["mano, se repite, con azar"],
                        [conAzar[k] for k in ("doce", "reves")],
                    ),
                )
            ],
            "nota": NOTA_CONTROLES,
        },
        "montaje": {
            "que": "Un ciempiés de seis centros unidos, con sus doce patas sueltas",
            **{k: junto[k] for k in ("bien", "total", "mediana", "max")},
            "mudo": mudo["bien"],
            "limite": junto["limite"],
            "nota": NOTA_MONTAJE.format(**junto, formula=str(formula["mediana"]).replace(".", ",")),
        },
        "clases": [clase(k, que) for k, que in FILAS],
        "azar": {
            "con": con["valores"],
            "conPie": con["pie"],
            "sin": sin["valores"],
            "sinPie": sin["pie"],
            "mano": mano["valores"],
            "manoPie": mano["pie"],
            "formas": azar["formas"],
            "ficha": ficha,
            "ve": con["ve"],  # qué centro ve la luz en cada cuerpo
        },
        "practicados": {"casos": len(practicados), "bien": anda(con, practicados)},
        "uno": {
            "que": "Quién ve la luz",
            "cols": ["Al azar", "Tres centros", "Seis en fila"],
            "filas": [
                [que, quienVe(q)]
                for que, q in (
                    ("La red, uno solo", "con"),
                    ("Sin mensajes", "sin"),
                    ("La red, todos", "todos la ven"),
                    ("La red de antes, uno solo", "antes, uno"),
                    ("La red de antes, todos", "antes, todos"),
                    ("La fórmula, uno solo", "mano, nadie lo repite"),
                    ("Y con la regla que lo repite", "mano, se repite"),
                    ("La fórmula, todos", "mano, todos"),
                )
            ],
            "nota": NOTA_UNO.format(
                varios=len(deVarios),
                antes=antes,
                ahora=anda(con, deVarios),
                minutos=MINUTOS,
                hastaTres=seisCentros("b1"),
                sinCuatro=seisCentros("c3"),
            ),
            "minutos": str(MINUTOS),
            "frase": f"los que tenían varios dejaban de andar casi siempre: andaban {antes} de {len(deVarios)}.",
        },
    }


if __name__ == "__main__":
    for c in datos()["clases"]:
        print(
            f"{c['que']:36}",
            *(
                f"{q} {c[q]['bien']:3} de {c['casos']}, {c[q]['media']:5.2f} m/s |"
                for q in ("con", "sin", "mano")
            ),
        )
