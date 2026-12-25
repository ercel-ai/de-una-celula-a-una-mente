#!/bin/bash
# g1: como f2, con la fórmula tirando un poco de cada pata: le dice cómo moverla, no cuándo
cd "$(dirname "$0")"
exec ./entrena1g -h 4 -lotes 128 -mb 8 -ep 1 -cur 6e7 -cur0 5e6 -rumbo 0 -tics ${1:-6e8} -ent .001 -ls -1.5 -lsm -1.6 -suave .02 -kl .014 -lrmax .0015 -lr .001 -ps 1.3 -varios 0 -rotos 100 -rotosv 0 -maestror r2.txt -imir 5e7 -imirmax .3 -imib .06 -corre .8 -arrastra .2 -alza 4 -alto .42 -hoyo .8 -vmax 2.2 -guarda 1e7 -i run/f2_x.bin -o run/g1
