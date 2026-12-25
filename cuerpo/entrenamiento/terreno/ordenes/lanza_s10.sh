#!/bin/bash
# s10: la especialista en terreno roto. Practica sola. Una de cada tres veces que se queda en tres patas, son tres vecinas (el equilibrio más difícil). Adam con las dos memorias iguales y vuelta atrás si se cae
cd "$(dirname "$0")"
exec ./entrena1s -h 4 -lotes 128 -mb 8 -ep 1 -cur 6e7 -cur0 5e6 -rumbo 0 -tics ${1:-3e9} -ent .0005 -ls -1.7 -lsm -1.8 -suave .01 -kl ${KL:-.007} -lrmax ${LR:-.0015} -lr .0005 -ps 1.3 -varios 0 -rotos 128 -rotosv 0 -valle .6 -coste ${CO:-.15} -avance 1.8 -pierde .75 -juntas ${JU:-.35} -yasabe 1 -vmin .9 -vmax 2.2 -arrastra .15 -alza 1 -alto .42 -hoyo .8 -guarda 1e7 -i ${INI} -o run/${N:-s10}
