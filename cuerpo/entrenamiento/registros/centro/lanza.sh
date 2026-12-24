#!/bin/bash
# Solo el centro sabe hacia dónde hay que ir. Misma receta y mismas decisiones que ensayos/: desde cero, 16 M, 37 M y 64,9 M.
# con: con mensajes. sin: sin mensajes desde el primer día. Los dos a la vez, dos hilos cada uno.
O="$(cat ../ensayos/run/orden.txt)"; A="${O/1.6e7/3.7e7}"
B="-lotes 96 -tics 6.488e7 -mb 16 -ent .001 -ep 2 -lsm -1.9 -suave .05 -kl .014 -lrmax .004 -lr .002 -ps 1.3 -cur 6e7 -cur0 5e6"
una(){ nice -n 6 ../entrena_c -h 2 $O -rumbo 0 -nervio $2 -o run/$1 > run/$1.log 2>&1; nice -n 6 ../entrena_c -h 2 $A -rumbo 0 -nervio $2 -i run/$1_fin.bin -o run/$1L > run/$1L.log 2>&1; nice -n 6 ../entrena_c -h 2 $B -rumbo 0 -nervio $2 -i run/$1L_fin.bin -o run/$1M > run/$1M.log 2>&1; }
una con 1 & una sin 0 & wait
