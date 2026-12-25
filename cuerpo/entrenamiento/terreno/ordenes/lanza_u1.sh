#!/bin/bash
# u1: una sola red. En terreno roto empieza imitando a la fórmula; en los cuerpos de varios centros, a la red que ya sabía; en llano, sola
cd "$(dirname "$0")"
exec ./entrenav -h 4 -lotes 128 -mb 8 -ep 1 -cur 6e7 -cur0 5e6 -rumbo 0 -tics ${1:-6e8} -ent .001 -ls -1.5 -lsm -1.6 -suave .02 -kl .014 -lrmax .0015 -lr .003 -mbi 32 -epi 2 -lr2 .0008 -ps 1.3 -varios 34 -rotos 72 -rotosv 0 -maestror r2.txt -imir 3e7 -imir0 1e7 -maestrov nuevaG.bin -imi 4e7 -imi0 1e7 -imin .15 -imis 1.5 -imem 8 -imemlejos 1 -arrastra .2 -alza 4 -hoyo .8 -vmax 2 -guarda 1e7 -i run/e9_x.bin -o run/u1
