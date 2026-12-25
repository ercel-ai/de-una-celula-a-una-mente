#!/bin/bash
# g3: la lleva ella siempre; la fórmula solo va diciendo qué haría
cd "$(dirname "$0")"
exec ./entrena1g -h 4 -lotes 128 -mb 32 -ep 1 -cur 6e7 -cur0 5e6 -rumbo 0 -tics ${1:-6e8} -ent 0 -ls -1.6 -lsm -1.6 -suave 0 -kl .014 -lrmax .0015 -lr .003 -ps 1.3 -varios 0 -rotos 120 -rotosv 0 -maestror r2.txt -imir 1e9 -imirmax 1 -corre .35 -guia 0 -vmax 2.2 -i run/g2_x.bin -o run/g3
