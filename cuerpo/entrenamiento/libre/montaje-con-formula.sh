#!/bin/bash
# Desmontar, pero sin red: montada mandan las dos marchas de mano.h, y en cada pata suelta, la
# fórmula de ../controles/montarse.
#   ./montaje-con-formula.sh prueba=arma ayuda=0 clase=largo limite=30     como montaje.mjs
#   AZAR=1 ./montaje-con-formula.sh …     con el mismo azar en los gestos que la red
# La fórmula se buscó con el cuerpo de cinco patas. Aquí no se ha vuelto a ajustar.
set -e
cd "$(dirname "$0")"

# Una copia con lo que hace falta, en su sitio
COPIA=$(mktemp -d)
trap 'rm -rf "$COPIA"' EXIT
mkdir -p "$COPIA"/{libre,controles/marcha-18}
cp -r ./*.h ./*.js ./*.mjs libre.cpp compila.sh pub.bin web_inc "$COPIA/libre"
cp ../vec.h ../cuerpo.wasm "$COPIA"
cp ../controles/marcha-18/relevo.h "$COPIA/controles/marcha-18"
cp ../controles/montarse/{repta,pata}.h "$COPIA/libre"

cd "$COPIA/libre"
python3 - "${AZAR:-0}" <<'P'
import sys


def cambia(archivo, cambios):
    """Cambia en un archivo cada texto por otro. Cada uno tiene que estar una vez, y solo una."""
    with open(archivo, encoding="utf8") as f:
        texto = f.read()
    for viejo, nuevo in cambios:
        assert texto.count(viejo) == 1, f"{archivo}: {viejo}"
        texto = texto.replace(viejo, nuevo)
    with open(archivo, "w", encoding="utf8") as f:
        f.write(texto)


# repta.h cuenta con un solo centro: aquí la primera pieza de una pata la dice el árbol
cambia(
    "repta.h",
    [("const int j = 1 + i * SEG;", "const int j = m.cuerpo.arbol.cadera[i];")],
)
MARCHA = "      marcha(m, MARCHA, reloj_a_mano[l], pide);\n"
REPTA = "      repta(m, PATA, reloj_a_mano[l], pide);\n"
AZAR = """      for (int b = 1; b < n; b++)
        for (int x = 0; x < 2; x++)
          for (int k = 0; k < W; k++) pide[b][x][k] += ruido[l] * m.azar.normal();
"""
cambia(
    "libre.cpp",
    [
        ('#include "mano.h"\n', '#include "mano.h"\n#include "repta.h"\n#include "pata.h"\n'),
        # la que se desmonta, siempre con la fórmula
        ("    if (a_mano[l]) {\n", "    if (l == 0 || a_mano[l]) {\n"),
        (MARCHA, MARCHA + REPTA + (AZAR if sys.argv[1] != "0" else "")),
    ],
)
P
bash compila.sh antes
node montaje.mjs "$@"
