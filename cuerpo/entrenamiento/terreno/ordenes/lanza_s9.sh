#!/bin/bash
# s4: la especialista en terreno roto. Practica sola: llegar vale casi el doble y moverse cuesta la séptima parte que en llano. La mitad de las veces pierde una o dos patas por el camino
cd "$(dirname "$0")"
exec ./entrena1s -h 4 -lotes 128 -mb 8 -ep 1 -cur 6e7 -cur0 5e6 -rumbo 0 -tics ${1:-3e9} -ent .0005 -ls -1.7 -lsm -1.8 -suave .01 -kl .012 -lrmax .0015 -lr .0008 -ps 1.3 -varios 0 -rotos 128 -rotosv 0 -valle .6 -coste ${CO:-.15} -avance 1.8 -pierde .75 -yasabe 1 -vmin .9 -vmax 2.2 -arrastra .15 -alza 1 -alto .42 -hoyo .8 -guarda 1e7 -i ${INI:-run/g7_x.bin} -o run/${N:-s4}
