#!/bin/bash
# Entrena la red de la página de principio a fin, con las mismas órdenes que se usaron. Se lanza desde entrenamiento/ y deja los pesos en nueva/.
# SEMILLA=2 ./entrena_todo.sh usa otro azar. HILOS dice cuántos hilos. Tardó 44 minutos hasta la red que anda y unos 13 más con las rodillas cruzadas, en cuatro núcleos. Con otro número de hilos no sale idéntica.
set -e; mkdir -p nueva; F="-O3 -march=native -ffast-math -std=c++20 -pthread -DSUELTAS=.33f -DTOPE_SUELTA=.35f -Wno-everything"
clang++ $F entrena.cpp -o entrena_a; clang++ $F -DROD0=-1.f entrena.cpp -o entrena_b
S="-sem ${SEMILLA:-1}"; C="$S -lotes 96 -mb 16 -ep 2 -cur 6e7 -cur0 5e6"; H=${HILOS:-4}; va(){ local n=$1; shift; "$@" -o nueva/$n | tee nueva/$n.log; }
# 1. Aprender a andar. A cada pieza se le dice hacia dónde ir y no se hablan. 35 minutos con dos hilos.
P="-h $H $C -rumbo 1 -nervio 0"; G="-ent .004 -lsm -1.2 -suave .02 -kl .016 -lrmax .005 -lr .003 -ps 1.6"
va a1 ./entrena_a $P $G -tics 1.6e7
va a2 ./entrena_a $P $G -tics 3.7e7 -i nueva/a1_fin.bin
va a3 ./entrena_a $P -tics 6.488e7 -ent .001 -lsm -1.9 -suave .05 -kl .014 -lrmax .004 -lr .002 -ps 1.3 -i nueva/a2_fin.bin
# 2. Aprender a contárselo. El rumbo solo lo sabe el centro (y, en una pata suelta, su primer tramo). Imita a la que era antes.
M="-rumbo 0 -maestro nueva/a3_fin.bin -mnervio 0"
va b1 ./entrena_a -h $H $C $M -tics 7.29e7 -ent .001 -ls -1.4 -lsm -1.4 -suave .02 -kl .016 -lrmax .005 -lr .003 -ps 1.3 -imi 5e6 -imi0 5e6 -imis 2 -i nueva/a3_fin.bin
va b2 ./entrena_a -h $H $C $M -tics 8.6e7 -ent .0005 -ls -1.7 -lsm -1.7 -suave .03 -kl .014 -lrmax .002 -lr .0015 -ps 1.3 -imi 1.2e7 -imax .6 -imin .15 -imis 1.5 -i nueva/b1_fin.bin
va b3 ./entrena_a -h $H $C $M -tics 9.6e7 -ent .0005 -ls -1.9 -lsm -1.9 -suave .05 -kl .014 -lrmax .001 -lr .0007 -ps 1.3 -imi 1 -imin .15 -imax .15 -imis 1.5 -i nueva/b2_fin.bin
# 3. Volver a aprender con las rodillas cruzadas.
R="-h $H $S -lotes 96 -mb 16 -ep 2 -ps 1.2 -suave .05 -cable 1e12 -rumbo 0"
va c0 ./entrena_b $R -tics 1.034e8 -ent .001 -ls -.8 -lsm -1.3 -kl .016 -lrmax .004 -lr .003 -cur 1.4e7 -cur0 9.6e7 -i nueva/b3_fin.bin
va c1 ./entrena_b $R -tics 1.13e8 -ent .0008 -lsm -1.3 -kl .014 -lrmax .003 -lr .0015 -cur 1e9 -cur0 -4.0e8 -i nueva/c0_fin.bin
va c2 ./entrena_b $R -tics 1.20e8 -ent .0008 -lsm -1.55 -kl .014 -lrmax .003 -lr .0015 -cur 1e9 -cur0 -4.0e8 -i nueva/c1_fin.bin
va c3 ./entrena_b $R -tics 1.27e8 -ent .0008 -lsm -1.8 -kl .014 -lrmax .0025 -lr .0015 -cur 1e9 -cur0 -4.0e8 -i nueva/c2_fin.bin
va c4 ./entrena_b $R -tics 1.37e8 -ent .0008 -lsm -1.8 -kl .014 -lrmax .0025 -lr .0015 -cur 1e9 -cur0 -4.0e8 -i nueva/c3_fin.bin
