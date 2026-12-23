#!/bin/bash
# vuelve a aprender con las rodillas cruzadas: el ruido baja poco a poco
i=run/r_fase1.bin
n=0
for e in "-1.3 8.2e7 .003" "-1.55 8.9e7 .003" "-1.8 9.6e7 .0025" "-2.0 1.04e8 .002"; do
 set -- $e
 n=$((n+1))
 ./entrena_r2 -h 4 -lotes 96 -tics $2 -mb 16 -ent .0008 -ep 2 -lsm $1 -suave .05 -kl .014 -lrmax $3 -lr .0015 -ps 1.2 -cur 1e9 -cur0 -4.28e8 -cable 1e12 -guarda 1e8 -i $i -o run/s$n > run/s$n.log 2>&1
 i=run/s${n}_ult.bin
done
