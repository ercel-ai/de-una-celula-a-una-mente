#!/bin/bash
# La red de la que caza con el mismo trato que la mejor regla escrita a mano: valora todas las jugadas de las tres a la vez,
# mira un solo movimiento por delante, no repite situación y no busca. Es medir.cpp con tres líneas cambiadas.
#   ./mide.sh [carpeta de salida]      unos minutos; sin carpeta, deja las partidas aquí al lado
set -e
S=$(realpath "${1:-$(dirname "$0")}"); cd "$(dirname "$0")"; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
cp ../../decide/entrenamiento/{*.h,medir.cpp,pesos.bin} "$T"; cd "$T"
python3 - <<'P'
t = open("medir.cpp").read()
for a, b in [
    ("  bool repite = false, mano = false;", "  bool repite = false, mano = false, uno = false;"),
    ("      c.repite = b != std::string::npos;", '      c.repite = b != std::string::npos; c.uno = s.substr(a) == ":uno";'),
    ("K.valor.turnos(*m, e);\n                if (v < mejor)", "K.uno ? adelante(*K.red, *m, e, *tr, B) : K.valor.turnos(*m, e);\n                if (v < mejor)"),
    ("if (K.mano && !K.futuros) unpaso(s);", "if (K.uno || (K.mano && !K.futuros)) unpaso(s);"),
]:
    assert t.count(a) == 1, a
    t = t.replace(a, b)
open("medir.cpp", "w").write(t)
P
g++ -O3 -march=native -ffast-math -fopenmp -std=c++20 -w medir.cpp -o medir; mkdir sal
for s in 424201 424202 424203; do ./medir sal 10 16 $s pesos.bin:uno > /dev/null; cp sal/$s-partidas.csv "$S"; done
