"""Comprueba la derivada escrita a mano contra diferencias finitas, en doble precisión y con la red
entrenada.

    python3 gradiente.py [pesos.bin]

Hace una copia de cerebro.h y grad2.cpp cambiando float por double, porque con 32 bits el redondeo
tapa las diferencias en cuanto la red está entrenada: ./grad2 a secas solo sirve con una red al azar
(registros/fotos/foto-0). Quita también el castigo de .004 de aprende() a las preferencias extremas,
que va en el gradiente pero no en la pérdida."""

import os
import re
import subprocess
import sys
import tempfile

EXPO_Y_LNAT = (
    "static double expo(double x) { return __builtin_exp(x); }\n"
    "static double lnat(double x) { return __builtin_log(x); }\n"
)
# los pesos están guardados en 32 bits
LEE_PESOS = (
    "{ static float leidos[NPAR]; if (fread(leidos, 4, NPAR, f) != NPAR) return 1; "
    "for (int i = 0; i < NPAR; i++) ((double *)&R)[i] = leidos[i]; }"
)


def lee(fichero):
    with open(fichero) as f:
        return f.read()


def a_doble(codigo):
    """El mismo código con double en vez de float, también en los números escritos (.5f)."""
    codigo = re.sub(r"\bfloat\b", "double", codigo)
    codigo = re.sub(
        r"(?<![\w.%])(\d+\.?\d*(?:e-?\d+)?|(?<!%)\.\d+(?:e-?\d+)?)f\b",
        lambda m: m.group(1) if re.search(r"[.e]", m.group(1)) else m.group(1) + ".",
        codigo,
    )
    return codigo.replace("fabsf", "fabs").replace("__builtin_sqrtf", "__builtin_sqrt")


def cambia(codigo, antes, despues):
    """Como replace, pero avisa si lo que hay que cambiar ya no está."""
    assert antes in codigo, antes
    return codigo.replace(antes, despues)


def cerebro_en_doble():
    codigo = a_doble(lee("cerebro.h"))
    codigo = cambia(codigo, "vector_size(64)", "vector_size(128)")
    codigo = cambia(codigo, "alignas(64)", "alignas(128)")
    codigo = cambia(codigo, "sizeof(Red) / 4", "sizeof(Red) / 8")
    codigo = cambia(codigo, ".004 *", "0. *")
    codigo, ceros = re.subn(r"(memset\(d\.\w+, 0, .*) \* 4\);", r"\1 * 8);", codigo)
    assert ceros == 4, "han cambiado los memset de aprende()"
    # expo() y lnat() trabajan con los bits de un número de 32: se ponen las de la biblioteca
    desde = codigo.index("static double expo(")
    hasta = codigo.index("\n}\n", codigo.index("static double lnat(")) + 3
    return codigo[:desde] + EXPO_Y_LNAT + codigo[hasta:]


def grad2_en_doble():
    codigo = a_doble(lee("grad2.cpp")).replace('"arbol.h"', '"cerebro.h"')
    codigo = cambia(codigo, "fread(&R, sizeof R, 1, f);", LEE_PESOS)
    return cambia(codigo, "= 2e-4;", "= 1e-6;")  # el paso de las diferencias


def compila_y_lanza(ficheros, pesos):
    with tempfile.TemporaryDirectory() as carpeta:
        for nombre, codigo in ficheros.items():
            with open(os.path.join(carpeta, nombre), "w") as f:
                f.write(codigo)
        orden = "g++ -O2 -march=native -fopenmp -std=c++17 -w g.cpp -o g"
        subprocess.run(orden.split(), cwd=carpeta, check=True)
        subprocess.run([os.path.join(carpeta, "g"), pesos], check=True)


if __name__ == "__main__":
    pesos = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else "pesos.bin")
    ficheros = {
        "cerebro.h": cerebro_en_doble(),
        "g.cpp": grad2_en_doble(),
        "mundos.h": lee("mundos.h"),
    }
    compila_y_lanza(ficheros, pesos)
