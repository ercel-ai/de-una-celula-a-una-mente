#!/bin/bash
# s1: un solo centro, todo: terreno roto (la mitad de las veces perdiendo una o dos patas por el camino) y llano, colinas, volcada y patas sueltas. Sola: solo en las patas sueltas se la sujeta a la red de antes
cd "$(dirname "$0")"
exec ./entrena1s -h 4 -lotes 128 -mb 8 -ep 1 -cur 6e7 -cur0 5e6 -rumbo 0 -tics ${1:-3e9} -ent .0005 -ls -1.7 -lsm -1.8 -suave .01 -kl .012 -lrmax .004 -lr .0025 -ps 1.3 -varios 0 -rotos ${ROT:-88} -rotosv 0 -llanos 0 -maestro pubG.bin -imi 1e9 -imax .19 -imem 0 -imis 2.5 -imij .02 -pierde .55 -vmin .5 -vmax 2.2 -arrastra .15 -alza 2 -alto .42 -hoyo .8 -guarda 1e7 -i ${INI:-run/g7_x.bin} -o run/s1
