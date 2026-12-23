#!/usr/bin/env bash
# Entrena la primera versión de «La que anda» desde números al azar, con los programas de cada fase tal como eran.
#   ./desde-cero.sh [carpeta de salida]
# Unos 32 minutos hasta aquella red y 13 más con las rodillas cruzadas (4 núcleos, AVX-512).
# Cada fase se corta en el mismo número de decisiones que la original. El resultado no será
# idéntico byte a byte: con varios hilos cambia el orden de las sumas.
set -euo pipefail
cd "$(dirname "$0")"
D=$(realpath -m "${1:-nueva}")
F=${FUENTES:-../registros/fuentes_por_binario}
H=$(nproc)
mkdir -p "$D"

compila() { # programa, opciones propias...
  local p=$1
  shift
  local t
  t=$(mktemp -d)
  cp cuerpo.h red.h vec.h "$F/$p"/* "$t/"
  clang++ -O3 -march=native -ffast-math -std=c++20 -pthread -Wno-everything "$@" \
    "$t/entrena.cpp" -o "$D/$p"
  rm -r "$t"
}

fase() { # nombre, programa, decisiones en las que acaba, argumentos de esa fase...
  local n=$1 p=$2 tope=$3
  shift 3
  echo "== $n: hasta $tope decisiones"
  (cd "$D" && "./$p" -h "$H" -lotes 96 -tics "$tope" -mb 16 -ep 2 "$@" -o "$n" >"$n.log" 2>&1)
  tail -1 "$D/$n.log" | cut -c1-200
}

compila entrena2
compila entrena4
compila entrena5
compila entrena8 -DSUELTAS=.33f
compila entrena9 -DSUELTAS=.22f -DTOPE_SUELTA=.35f
compila entrena_r2 -DW=16 -DROD0=-1.f

fase f entrena2 8110080 -ent .004 -lsm -1.4 -suave .03 -kl .016 -lrmax .006 -cur 6e7 -cur0 5e6
fase g entrena4 16957440 -ent .004 -lsm -1.4 -suave .03 -kl .016 -lrmax .006 -lr .003 \
  -cur 5e7 -cur0 7e6 -i f_fin.bin
fase h entrena5 20643840 -ent .004 -lsm -1.4 -suave .03 -kl .016 -lrmax .006 -lr .003 \
  -cur 5e7 -cur0 7e6 -i g_fin.bin
fase k entrena8 36864000 -ent .004 -lsm -1.2 -suave .02 -kl .016 -lrmax .005 -lr .003 -ps 1.6 \
  -cur 6e7 -cur0 7e6 -i h_fin.bin
fase k2 entrena9 64880640 -ent .001 -lsm -1.9 -suave .05 -kl .014 -lrmax .004 -lr .002 -ps 1.3 \
  -cur 5e7 -cur0 7e6 -i k_fin.bin
cp "$D/k2_fin.bin" "$D/base.bin"

# Rodillas cruzadas: parte de la red que ya anda, con todas las rodillas al revés.
fase r entrena_r2 72253440 -ent .001 -ls -.8 -lsm -1.3 -suave .05 -kl .016 -lrmax .004 -lr .003 \
  -ps 1.2 -cur 1.4e7 -cur0 6.49e7 -cable 1e12 -guarda 1e8 -i k2_fin.bin
S="-ent .0008 -suave .05 -kl .014 -lr .0015 -ps 1.2 -cur 1e9 -cur0 -4.28e8 -cable 1e12 -guarda 1e8"
fase s1 entrena_r2 8.2e7 $S -lsm -1.3 -lrmax .003 -i r_fin.bin
fase s2 entrena_r2 8.9e7 $S -lsm -1.55 -lrmax .003 -i s1_fin.bin
fase s3 entrena_r2 9.6e7 $S -lsm -1.8 -lrmax .0025 -i s2_fin.bin
cp "$D/s3_fin.bin" "$D/cruzadas.bin"
