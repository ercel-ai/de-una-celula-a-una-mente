#!/bin/bash
# h10: sigue a h9 mirando bastante más a la especialista en suelo roto (0,3 en vez de 0,02)
cd "$(dirname "$0")"
exec ./entrenav7 -h 4 -lotes 128 -mbi 32 -mb 8 -ep 1 -cur 6e7 -cur0 5e6 -rumbo 0 -tics ${1:-3e9} -ent .0005 -ls -1.7 -lsm -1.8 -suave .01 -kl .007 -lrmax .003 -lr .003 -lr2 ${LR2:-.0012} -ps 1.3 -varios ${VAR:-40} -rotos ${ROT:-40} -rotosv 0 -llanos 0 -gllano 1 -maestro pubG.bin -maestrog ${ESP} -maestrov nuevaG.bin -imi ${IMI:-6e6} -imi0 ${IMA:-6e6} -imin ${MIN:-.2} -imv ${IMV:-5} -imc ${IMC:-3} -imr ${IMR:-.1} -salva .1 -imis 1.5 -imem 8 -imemlejos 1 -guia .5 -valle .6 -coste .15 -avance 1.8 -costel ${CL:-.3} -avancel ${AL:-1.5} -pierde .75 -juntas 0 -yasabe 1 -vmin .9 -vmax 2.2 -arrastra ${ARR:-.35} -alza 1 -alto .42 -hoyo .8 -guarda 1e7 -i ${INI} -o run/${N:-h5}
