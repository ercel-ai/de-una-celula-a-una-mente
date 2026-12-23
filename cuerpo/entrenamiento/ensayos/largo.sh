#!/bin/bash
# El ensayo largo: la misma receta y las mismas decisiones vividas que la red de la página (64,9 millones), una con mensajes y otra
# sin ellos desde el primer día. Tramo 1: run/orden.txt. Tramo 2: igual, hasta 37 M. Tramo 3: menos azar en los gestos.
C="$(cat run/orden.txt)"; A="${C/1.6e7/3.7e7}"
B="-lotes 96 -tics 6.488e7 -mb 16 -ent .001 -ep 2 -lsm -1.9 -suave .05 -kl .014 -lrmax .004 -lr .002 -ps 1.3 -cur 6e7 -cur0 5e6"
while pgrep -x entrena_n >/dev/null; do sleep 2; done
una(){ nice -n 10 ../entrena_n -h 2 $A -nervio $2 -i run/$1_fin.bin -o run/$1L > run/$1L.log 2>&1; nice -n 10 ../entrena_n -h 2 $B -nervio $2 -i run/$1L_fin.bin -o run/$1M > run/$1M.log 2>&1; }
una con 1 & una sin 0 & wait
