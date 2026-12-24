"""Junta la escena en un solo fichero: escribe aquí motor.js y dibujo.js.

    cd dibujo/fuente/pieza && python3 monta.py

motor.js lleva el motor compilado (../motor/wasm.js), el trabajador que lo mueve y los trozos de
código que enseña la página. dibujo.js es base.js con cada parte (p_*.js) en su sitio. Los dos que
usa la página están en dibujo/ y pasan después por el formato.
"""

import json

MOTOR = "../motor/"
PARTES = {
    " //MENTE\n": "p_mente_real.js",
    "//GUION\n": "p_guion.js",
    "//PINTA\n": "p_pinta.js",
    "//CONTROLES\n": "p_controles.js",
    "//EXAMEN\n": "p_examen.js",
    "//CONTRATO\n": "p_contrato.js",
}


def lee(fichero):
    with open(fichero, encoding="utf8") as f:
        return f.read()


def escribe(fichero, texto):
    with open(fichero, "w", encoding="utf8") as f:
        f.write(texto)


def trozo(fichero, nombre):
    """Lo que hay en el fichero entre //[ver nombre y //], tal cual."""
    texto = lee(fichero)
    marca = f"//[ver {nombre}\n"
    desde = texto.index(marca) + len(marca)
    return texto[desde : texto.index("//]", desde)].rstrip("\n")


def motor():
    intentos = "\n".join(l.strip() for l in trozo("p_mente_real.js", "intentos").split("\n"))
    a_la_vista = dict(
        motor=trozo(MOTOR + "motor.c", "motor"),
        juicio=intentos + "\n\n" + trozo(MOTOR + "trabajador.js", "busca"),
    )
    # los mandos de la escena (p_controles.js) buscan estos dos números sin espacios
    for numero in ("usa_memoria = 1", "intentos = 32"):
        assert numero in "".join(a_la_vista.values())
        a_la_vista = {k: v.replace(numero, numero.replace(" ", "")) for k, v in a_la_vista.items()}
    return (
        "// Motor de la red: C compilado a WebAssembly (fuente en dibujo/fuente/motor/motor.c) y el "
        "trabajador que lo mueve\n"
        + lee(MOTOR + "wasm.js").rstrip()
        + "\nconst TRABAJADOR_DIBUJO=()=>{\n"
        + lee(MOTOR + "trabajador.js").rstrip()
        + "\n};\n// Los trozos de código que se enseñan en la página, copiados del fuente al montarla\n"
        + f"const CODIGO_DIBUJO={json.dumps(a_la_vista, ensure_ascii=False)};\n"
    )


def escena():
    texto = lee("base.js")
    for hueco, parte in PARTES.items():
        texto = texto.replace(hueco, lee(parte))
    return texto


if __name__ == "__main__":
    escribe("motor.js", motor())
    escribe("dibujo.js", escena())
