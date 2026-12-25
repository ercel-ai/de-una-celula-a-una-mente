#!/bin/bash
# f1: sigue practicando sola en terreno roto; la fórmula solo tira un poco de ella (un cuarto, y cada vez menos), siempre en la fase en la que la red esté. Más premio por levantar el pie
cd "$(dirname "$0")"
exec ./entrena1 -h 4 -lotes 128 -mb 8 -ep 1 -cur 6e7 -cur0 5e6 -rumbo 0 -tics ${1:-6e8} -ent .001 -ls -1.5 -lsm -1.6 -suave .02 -kl .014 -lrmax .0015 -lr .001 -ps 1.3 -varios 0 -rotos 100 -rotosv 0 -maestror r2.txt -imir 6e7 -imirmax .2 -corre 1 -arrastra .2 -alza 4 -alto .42 -hoyo .8 -vmax 2.2 -guarda 1e7 -i run/e9_x.bin -o run/f1
