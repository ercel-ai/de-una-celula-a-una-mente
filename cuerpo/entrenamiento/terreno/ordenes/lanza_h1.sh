#!/bin/bash
# h1: una sola red para todo. Imita a la vez a la especialista (terreno roto), a la red de varios centros y, en llano, a la fórmula con la zancada según la prisa; a la de antes, para las patas sueltas y para estarse quieta
cd "$(dirname "$0")"
exec ./entrenav -h 4 -lotes 128 -mb 32 -ep 1 -cur 6e7 -cur0 5e6 -rumbo 0 -tics ${1:-6e8} -ent 0 -ls -1.7 -lsm -1.8 -suave 0 -kl .014 -lrmax .0015 -lr .003 -ps 1.3 -varios 48 -rotos 44 -rotosv 0 -llanos 1 -maestro pubG.bin -maestror r2.txt -maestrog ${ESP:-run/g6_x.bin} -maestrov nuevaG.bin -imir 1e9 -imi 1e9 -imis 1.5 -imem 8 -imemlejos 1 -guia ${GU:-.5} -vmax 2.2 -i ${INI:-run/g6_x.bin} -o run/h1
