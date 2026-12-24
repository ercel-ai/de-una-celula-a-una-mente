#!/bin/bash
# Desmontar, pero sin red: montado mandan las dos marchas de mano.h, y en cada pata suelta, la fórmula de ../controles/montarse.
#   ./montaje-con-formula.sh prueba=arma ayuda=0 clase=largo limite=30     las mismas opciones que montaje.mjs
#   AZAR=1 ./montaje-con-formula.sh …     con el mismo azar en los gestos que la red
# La fórmula se buscó con el cuerpo de cinco patas. Aquí no se ha vuelto a ajustar.
set -e
cd "$(dirname "$0")"; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
mkdir "$T/libre"; cp -r ./*.h ./*.js ./*.mjs ./*.cpp ./*.sh pub.bin web_inc "$T/libre"; cp ../cuerpo.wasm "$T"
sed 's/const int j = 1 + i \* SEG;/const int j = m.c.t.cad[i];/' ../controles/montarse/repta.h > "$T/libre/repta.h"; cp ../controles/montarse/pata.h "$T/libre"
cd "$T/libre"; python3 - "${AZAR:-0}" <<'P'
import sys
t = open("libre.cpp").read()
azar = "" if sys.argv[1] == "0" else "\n      for (int j = 1; j < n; j++) for (int x = 0; x < 2; x++) for (int k = 0; k < W; k++) mu[j][x][k] += ruido[l] * m.z.n();"
for a, b in [
    ('#include "mano.h"\n', '#include "mano.h"\n#include "repta.h"\n#include "pata.h"\n'),
    ("if (aMano[l]) {", "if (l == 0 || aMano[l]) {"),  # la que se desmonta, siempre con la fórmula
    ("marcha(m, MARCHA, relojM[l], mu);", "marcha(m, MARCHA, relojM[l], mu);\n      repta(m, PATA, relojM[l], mu);" + azar),
]:
    assert t.count(a) == 1, a
    t = t.replace(a, b)
open("libre.cpp", "w").write(t)
P
bash compila.sh; node montaje.mjs "$@"
