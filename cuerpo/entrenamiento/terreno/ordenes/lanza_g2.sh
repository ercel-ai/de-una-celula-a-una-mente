#!/bin/bash
# g2: primero copia a la fórmula. Al principio la fórmula lleva el cuerpo en tres de cada cuatro mundos y la red mira; luego lo lleva la red y la fórmula le va diciendo qué haría ella
cd "$(dirname "$0")"
exec ./entrena1g -h 4 -lotes 128 -mb 32 -ep 1 -cur 6e7 -cur0 5e6 -rumbo 0 -tics ${1:-6e8} -ent 0 -ls -1.6 -lsm -1.6 -suave 0 -kl .014 -lrmax .0015 -lr .003 -ps 1.3 -varios 0 -rotos 120 -rotosv 0 -maestror r2.txt -imir 1e9 -imirmax 1 -corre .35 -guia ${GU:-.5} -vmax 2.2 -i run/f2_x.bin -o run/g2
