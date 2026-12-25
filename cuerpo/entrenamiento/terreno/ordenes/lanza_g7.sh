#!/bin/bash
# g7: sola del todo (la fórmula tira de ella un 2 %). Más grietas hondas, y cuesta más tener el pie dentro
cd "$(dirname "$0")"
exec ./entrena1h -h 4 -lotes 128 -mb 8 -ep 1 -cur 6e7 -cur0 5e6 -rumbo 0 -tics ${1:-6e8} -ent .0005 -ls -1.7 -lsm -1.8 -suave .01 -kl .012 -lrmax .0025 -lr .0015 -ps 1.3 -varios 0 -rotos 128 -rotosv 0 -maestror r2.txt -imir0 0 -imir 1e9 -imirmax .02 -imirmin .02 -arrastra .15 -alza 2 -alto .42 -hoyo 1.6 -vmax 2.2 -guarda 1e7 -i run/g6_x.bin -o run/g7
