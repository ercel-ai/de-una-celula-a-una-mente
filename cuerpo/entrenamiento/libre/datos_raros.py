"""De raros.json y montaje/ a lo que enseña la página: datos() lo da, y python3 datos_raros.py lo resume.
Lo llama ../genera_datos.py."""
import json, os

AQUI = os.path.dirname(os.path.abspath(__file__))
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
CONDICIONES = (
    "La red de la página, sin un minuto más de práctica. 192 cuerpos por fila, con medidas y roce del suelo sorteados. La red lleva algo de azar en los gestos, como en la página; la fórmula no, porque le estorba. "
    "Se les pide un metro por segundo hacia un lado; se miden diez segundos después de seis de arranque. Andan si van a 0,5 metros por segundo o más y están de pie nueve de cada diez instantes: el primer centro a 20 centímetros del suelo o más, por el tamaño del cuerpo, y la espalda hacia arriba. "
    "En la fila «Todo al azar» se sortea la forma de cada uno: de uno a cuatro centros y de cuatro a doce patas, y ninguna es de las que practicó. "
    "A cada centro se le dice hacia dónde está la luz. La fórmula es la misma de siempre, dos marchas de 18 números, sin volver a ajustarla. "
    "Juega con ventaja: un reloj común, el rumbo en cada pata y cuántas hay."
)
NOTA = (
    "Sin ayudas del programa y en menos de medio minuto las doce patas vuelven a engancharse, aunque no siempre en el mismo sitio. "
    "Con los mensajes cortados, ninguna de las 100 veces. Una fórmula, con el mismo azar en los gestos, también lo rehace las 100, en %s segundos de mediana."
)


def lee(f):
    with open(os.path.join(AQUI, f), encoding="utf8") as a:
        return json.load(a)


def datos():
    r, junto, mudo = lee("raros.json"), lee("montaje/ciempies.json"), lee("montaje/ciempies-sin-mensajes.json")
    formula = lee("montaje/ciempies-con-formula-y-azar.json")
    assert mudo["bien"] == 0 and formula["bien"] == 100  # la nota lo dice
    a = r["azar"]
    resumen = lambda q: {k: q[k] for k in ("media", "parados", "bien")}
    return {
        "pregunta": "Cuerpos que nunca había practicado. ¿Andan?",
        "umbral": 0.5,
        "pie": 0.9,
        "practico": "un cuerpo con un solo centro y de tres a seis patas iguales, todas del derecho",
        "condiciones": CONDICIONES,
        "montaje": {
            "que": "Un ciempiés de seis centros y doce patas, desmontado",
            **{k: junto[k] for k in ("bien", "total", "mediana", "max")},
            "mudo": mudo["bien"],
            "limite": junto["limite"],
            "nota": NOTA % str(formula["mediana"]).replace(".", ","),
        },
        "clases": [{"id": k, "que": que, "casos": len(r[k]["con"]["valores"]), **{q: resumen(r[k][q]) for q in ("con", "sin", "mano")}} for k, que in FILAS],
        "azar": {**{q + p: a[q][v] for q in ("con", "sin", "mano") for p, v in (("", "valores"), ("Pie", "pie"))}, "formas": a["formas"], "ficha": a["ficha"]},
    }


if __name__ == "__main__":
    for c in datos()["clases"]:
        print(f"{c['que']:36}", *(f"{q} {c[q]['bien']:3} de {c['casos']}, {c[q]['media']:5.2f} m/s |" for q in ("con", "sin", "mano")))
