#!/bin/bash
# s2: un solo centro, todo. En terreno roto practica sola, y la mitad de las veces pierde una o dos patas por el camino. En llano, además, la fórmula le enseña la zancada para cada prisa y la red de antes sujeta a las patas sueltas
cd "$(dirname "$0")"
exec ./entrena1s -h 4 -lotes 128 -mb 8 -ep 1 -cur 6e7 -cur0 5e6 -rumbo 0 -tics ${1:-3e9} -ent .0005 -ls -1.7 -lsm -1.8 -suave .01 -kl .012 -lrmax .0025 -lr .0015 -ps 1.3 -varios 0 -rotos ${ROT:-88} -rotosv 0 -valle .6 -llanos 2 -maestro pubG.bin -maestror r2.txt -imir 1e9 -imir0 0 -imirmax .19 -imi 0 -imib ${IB:-2} -imis 1.5 -guia 0 -pierde .55 -vmin .9 -vmax 2.2 -arrastra .15 -alza 2 -alto .42 -hoyo .8 -guarda 1e7 -i ${INI:-run/g7_x.bin} -o run/${N:-s2}
