#!/bin/bash
# e3: lo mismo, con la dureza que sube más deprisa
cd "$(dirname "$0")"
exec ./entrena1 -h 4 -lotes 128 -mb 8 -ep 3 -cur 6e7 -cur0 5e6 -rumbo 0 -tics ${1:-3e8} -ent .001 -ls -1.5 -lsm -1.6 -suave .02 -kl .014 -lrmax .0015 -lr .001 -ps 1.3 -varios 0 -rotos 100 -rotosv 0 -arrastra .2 -alza 4 -guarda 1e7 -i run/e2_143.bin -o run/e3
