#!/bin/bash
# h4: la red única, ya sin copiar a nadie. Practica todo a la vez: terreno roto perdiendo patas, llano, colinas, volcada, patas sueltas y cuerpos de varios centros con uno solo viendo la luz
cd "$(dirname "$0")"
exec ./entrenav -h 4 -lotes 128 -mb 8 -ep 1 -cur 6e7 -cur0 5e6 -rumbo 0 -tics ${1:-3e9} -ent .0005 -ls -1.7 -lsm -1.8 -suave .01 -kl .007 -lrmax ${LR:-.0012} -lr .0005 -ps 1.3 -varios ${VAR:-44} -rotos ${ROT:-52} -rotosv 0 -llanos 0 -valle .6 -coste .15 -avance 1.8 -costel ${CL:-.3} -avancel ${AL:-1.5} -pierde .75 -juntas 0 -yasabe 1 -vmin .9 -vmax 2.2 -arrastra .15 -alza 1 -alto .42 -hoyo .8 -guarda 1e7 -i ${INI} -o run/${N:-h4}
