#!/bin/bash
# s5: un solo centro, todo a la vez: lo de s4 y, además, llano, colinas, escalones, despacio y deprisa, volcada y patas sueltas (a las sueltas las sujeta la red de antes)
cd "$(dirname "$0")"
exec ./entrena1s -h 4 -lotes 128 -mb 8 -ep 1 -cur 6e7 -cur0 5e6 -rumbo 0 -tics ${1:-3e9} -ent .0005 -ls -1.7 -lsm -1.8 -suave .01 -kl .012 -lrmax .0025 -lr .0015 -ps 1.3 -varios 0 -rotos ${ROT:-84} -rotosv 0 -valle .6 -coste .15 -avance 1.8 -costel .3 -avancel 1.5 -llanos 0 -maestro pubG.bin -imi 1e9 -imax .19 -imem 0 -imis 2.5 -imij 0 -pierde .55 -vmin .9 -vmax 2.2 -arrastra .15 -alza 1 -alto .42 -hoyo .8 -guarda 1e7 -i ${INI:-run/s4_x.bin} -o run/${N:-s5}
