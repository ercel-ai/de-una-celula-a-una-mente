#!/bin/bash
# s11: sigue a s10 con el doble de grietas y dos especialistas: entera, le enseña s4, que cruzaba mejor las grietas; cuando ya ha perdido alguna pata, s10
cd "$(dirname "$0")"
exec ./entrena11 -h 4 -lotes 128 -mbi 32 -mb 8 -ep 1 -cur 6e7 -cur0 5e6 -rumbo 0 -tics ${1:-3e9} -ent .0005 -ls -1.7 -lsm -1.8 -suave .01 -kl .007 -lrmax .003 -lr .002 -lr2 .001 -ps 1.3 -varios 0 -rotos 128 -rotosv 0 -maestrog ${ESP:-run/s10_x.bin} -maestroh ${ESH:-run/s4_x.bin} -imi ${IMI:-3e6} -imi0 ${IMA:-2e6} -imin ${MIN:-.25} -mezcla 1 -valle .6 -coste .15 -avance 1.8 -pierde .6 -juntas .35 -yasabe 1 -vmin .9 -vmax 2.2 -arrastra .15 -alza 1 -alto .42 -hoyo .8 -guarda 1e7 -salva .1 -i ${INI:-run/s10_x.bin} -o run/${N:-s11}
