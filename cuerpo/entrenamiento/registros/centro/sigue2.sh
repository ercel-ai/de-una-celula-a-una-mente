#!/bin/bash
# Tercera parte: las rodillas cruzadas, con la receta de siempre, a partir de la red final (run2/fin_fin).
# A la vez, dos comparaciones con las mismas decisiones que tardó en aprender a hablarse (de 64,9 a 72,9 millones):
# calla: igual, pero sin poder hablarse nunca. sola: puede hablarse, pero no imita a la que era antes.
while pgrep -x entrena_c3 >/dev/null; do sleep 1; done
M="-maestro ../ensayos/run/sinM_fin.bin -mnervio 0 -imi 5e6 -imi0 5e6 -imis 2"; K="-lotes 96 -mb 16 -ep 2 -cur 6e7 -cur0 5e6 -rumbo 0"; N="nice -n 4 ../entrena_c3"; C="nice -n 4 ../entrena_cz"
( $C -h 3 -lotes 96 -tics 1.034e8 -mb 16 -ent .001 -ep 2 -ls -.8 -lsm -1.3 -suave .05 -kl .016 -lrmax .004 -lr .003 -ps 1.2 -cur 1.4e7 -cur0 9.6e7 -cable 1e12 -guarda 1e6 -rumbo 0 -i run2/fin_fin.bin -o run2/cz > run2/cz.log 2>&1
i=run2/cz_fin.bin; n=0
for e in "-1.3 1.13e8 .003" "-1.55 1.20e8 .003" "-1.8 1.27e8 .0025"; do set -- $e; n=$((n+1))
 $C -h 3 -lotes 96 -tics $2 -mb 16 -ent .0008 -ep 2 -lsm $1 -suave .05 -kl .014 -lrmax $3 -lr .0015 -ps 1.2 -cur 1e9 -cur0 -4.0e8 -cable 1e12 -guarda 1e8 -rumbo 0 -i $i -o run2/cz$n > run2/cz$n.log 2>&1; i=run2/cz${n}_fin.bin; done ) &
( $N -h 1 $K -tics 7.29e7 -ent .001 -ls -1.4 -lsm -1.4 -suave .02 -kl .016 -lrmax .005 -lr .003 -ps 1.3 $M -nervio 0 -i ../ensayos/run/sinM_fin.bin -o run2/calla > run2/calla.log 2>&1
  $N -h 1 $K -tics 7.29e7 -ent .001 -ls -1.4 -lsm -1.4 -suave .02 -kl .016 -lrmax .005 -lr .003 -ps 1.3 -i ../ensayos/run/sinM_fin.bin -o run2/sola > run2/sola.log 2>&1 ) & wait
