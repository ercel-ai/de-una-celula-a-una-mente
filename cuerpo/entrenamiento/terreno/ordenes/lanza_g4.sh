#!/bin/bash
# g4: ya anda como la fórmula; desde aquí practica sola, sin nadie que le diga nada
cd "$(dirname "$0")"
exec ./entrena1g -h 4 -lotes 128 -mb 8 -ep 1 -cur 6e7 -cur0 5e6 -rumbo 0 -tics ${1:-6e8} -ent .0005 -ls -1.7 -lsm -1.8 -suave .02 -kl .012 -lrmax .0015 -lr .0006 -ps 1.3 -varios 0 -rotos 104 -rotosv 0 -arrastra .2 -alza 2 -alto .42 -hoyo .8 -vmax 2.2 -guarda 1e7 -i run/g3_x.bin -o run/g4
