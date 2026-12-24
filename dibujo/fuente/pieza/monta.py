import sys, json

s = open("base.js").read()


def trozo(f, n):  # lo que hay entre //[ver n y //], tal cual
    t = open(f).read()
    a = t.index("//[ver " + n + "\n") + len("//[ver " + n + "\n")
    return t[a : t.index("//]", a)].rstrip("\n")


if sys.argv[1] == "real":
    M = "../motor/"
    t = open(M + "trabajador.js").read()
    open("motor.js", "w").write(
        "// Motor de la red: C compilado a WebAssembly (fuente en fuente/motor.c) y el trabajador que lo mueve\n"
        + open(M + "wasm.js").read().rstrip()
        + "\nconst TRABAJADOR_DIBUJO=()=>{\n"
        + t.rstrip()
        + "\n};\n// Los trozos de código que se enseñan en la página, copiados del fuente al montarla\nconst CODIGO_DIBUJO="
        + json.dumps(
            dict(
                motor=trozo(M + "motor.c", "motor"),
                juicio="\n".join(
                    l.strip() for l in trozo("p_mente_real.js", "intentos").split("\n")
                )
                + "\n\n"
                + trozo(M + "trabajador.js", "busca"),
            ),
            ensure_ascii=False,
        )
        + ";\n"
    )
    m = sys.argv[1]
s = (
    s.replace(" //MENTE\n", open(f"p_mente_{m}.js").read())
    .replace("//GUION\n", open("p_guion.js").read())
    .replace("//PINTA\n", open("p_pinta.js").read())
    .replace("//CONTROLES\n", open("p_controles.js").read())
    .replace("//EXAMEN\n", open("p_examen.js").read())
    .replace("//CONTRATO\n", open("p_contrato.js").read())
)
open("dibujo.js", "w").write(s)
SC = {"maqueta": ["maqueta.js", "red_maqueta.js"], "real": ["pesos.js", "motor.js"]}[m] + [
    "celula.glsl.js",
    "dibujo.js",
]
h = open("index.html").read()
import re

h = re.sub(
    r"(<script src=.*\n)+|<!--SCRIPTS-->\n",
    "".join(f'<script src="{x}"></script>\n' for x in SC),
    h,
    count=1,
)
open("index.html", "w").write(h)
