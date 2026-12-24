#!/usr/bin/env bash
# Entrena la red de la página de principio a fin y deja los pesos en nueva/.
#
#   ./entrena_todo.sh
#   SEMILLA=2 HILOS=2 ./entrena_todo.sh      con otro azar y otros hilos (de fábrica, 1 y 4)
#
# Son las mismas órdenes que se usaron, menos -fno-finite-math-only, que se añadió después: sin
# ella, el entrenador no nota un NaN. Tardó 44 minutos hasta la red que anda y unos 13 más con las
# rodillas cruzadas, en cuatro núcleos. Con otro número de hilos no sale idéntica.
set -e
cd "$(dirname "$0")"
mkdir -p nueva

compilar=(clang++ -O3 -march=native -ffast-math -fno-finite-math-only -std=c++20 -pthread
  -DSUELTAS=.33f -DTOPE_SUELTA=.35f -Wno-everything entrena.cpp)
"${compilar[@]}" -o entrena_a                 # las rodillas, como en la página
"${compilar[@]}" -DROD0=-1.f -o entrena_b     # las rodillas, cruzadas

# fase NOMBRE PROGRAMA OPCIONES…   deja nueva/NOMBRE_fin.bin y nueva/NOMBRE.log
fase() {
  local nombre=$1
  shift
  "$@" -o "nueva/$nombre" | tee "nueva/$nombre.log"
}

hilos=${HILOS:-4}
azar=(-sem "${SEMILLA:-1}")
lotes=(-lotes 96 -mb 16 -ep 2)
dificultad=(-cur 6e7 -cur0 5e6)   # desde qué decisión empieza a subir y en cuántas llega al máximo

# 1. Aprender a andar. A cada pieza se le dice hacia dónde ir y no se hablan. 35 minutos con dos
#    hilos.
andar=(-h "$hilos" "${azar[@]}" "${lotes[@]}" "${dificultad[@]}" -rumbo 1 -nervio 0)
principio=(-ent .004 -lsm -1.2 -suave .02 -kl .016 -lrmax .005 -lr .003 -ps 1.6)
fase a1 ./entrena_a "${andar[@]}" "${principio[@]}" -tics 1.6e7
fase a2 ./entrena_a "${andar[@]}" "${principio[@]}" -tics 3.7e7 -i nueva/a1_fin.bin
fase a3 ./entrena_a "${andar[@]}" -tics 6.488e7 \
  -ent .001 -lsm -1.9 -suave .05 -kl .014 -lrmax .004 -lr .002 -ps 1.3 -i nueva/a2_fin.bin

# 2. Aprender a contárselo. El rumbo solo lo sabe el centro (y, en una pata suelta, su primer
#    tramo). Imita a la que era antes.
contar=(-h "$hilos" "${azar[@]}" "${lotes[@]}" "${dificultad[@]}"
  -rumbo 0 -maestro nueva/a3_fin.bin -mnervio 0)
fase b1 ./entrena_a "${contar[@]}" -tics 7.29e7 \
  -ent .001 -ls -1.4 -lsm -1.4 -suave .02 -kl .016 -lrmax .005 -lr .003 -ps 1.3 \
  -imi 5e6 -imi0 5e6 -imis 2 -i nueva/a3_fin.bin
fase b2 ./entrena_a "${contar[@]}" -tics 8.6e7 \
  -ent .0005 -ls -1.7 -lsm -1.7 -suave .03 -kl .014 -lrmax .002 -lr .0015 -ps 1.3 \
  -imi 1.2e7 -imax .6 -imin .15 -imis 1.5 -i nueva/b1_fin.bin
fase b3 ./entrena_a "${contar[@]}" -tics 9.6e7 \
  -ent .0005 -ls -1.9 -lsm -1.9 -suave .05 -kl .014 -lrmax .001 -lr .0007 -ps 1.3 \
  -imi 1 -imin .15 -imax .15 -imis 1.5 -i nueva/b2_fin.bin

# 3. Volver a aprender con las rodillas cruzadas.
cruzadas=(-h "$hilos" "${azar[@]}" "${lotes[@]}" -ps 1.2 -suave .05 -cable 1e12 -rumbo 0)
afinar=(-cur 1e9 -cur0 -4.0e8)   # la dificultad, casi quieta
fase c0 ./entrena_b "${cruzadas[@]}" -tics 1.034e8 \
  -ent .001 -ls -.8 -lsm -1.3 -kl .016 -lrmax .004 -lr .003 -cur 1.4e7 -cur0 9.6e7 \
  -i nueva/b3_fin.bin
fase c1 ./entrena_b "${cruzadas[@]}" -tics 1.13e8 \
  -ent .0008 -lsm -1.3 -kl .014 -lrmax .003 -lr .0015 "${afinar[@]}" -i nueva/c0_fin.bin
fase c2 ./entrena_b "${cruzadas[@]}" -tics 1.20e8 \
  -ent .0008 -lsm -1.55 -kl .014 -lrmax .003 -lr .0015 "${afinar[@]}" -i nueva/c1_fin.bin
fase c3 ./entrena_b "${cruzadas[@]}" -tics 1.27e8 \
  -ent .0008 -lsm -1.8 -kl .014 -lrmax .0025 -lr .0015 "${afinar[@]}" -i nueva/c2_fin.bin
fase c4 ./entrena_b "${cruzadas[@]}" -tics 1.37e8 \
  -ent .0008 -lsm -1.8 -kl .014 -lrmax .0025 -lr .0015 "${afinar[@]}" -i nueva/c3_fin.bin
