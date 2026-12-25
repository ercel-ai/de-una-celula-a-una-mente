#!/bin/bash
# e7: en terreno roto se le pide ir más deprisa: con carrerilla cruza mejor (visto en semillas de desarrollo)
cd "$(dirname "$0")"
exec ./entrena1 -h 4 -lotes 128 -mb 8 -ep 1 -cur 6e7 -cur0 5e6 -rumbo 0 -tics ${1:-3e8} -ent .001 -ls -1.5 -lsm -1.6 -suave .02 -kl .014 -lrmax .0015 -lr .001 -ps 1.3 -varios 0 -rotos 100 -rotosv 0 -arrastra .2 -alza 4 -hoyo .8 -vmax 2 -guarda 1e7 -i run/e5_x.bin -o run/e7
