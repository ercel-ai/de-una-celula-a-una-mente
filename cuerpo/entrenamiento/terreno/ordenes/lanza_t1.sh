#!/bin/bash
# t1: una red para todos los cuerpos y todos los suelos, desde la que anda con varios centros
cd "$(dirname "$0")"
exec ./entrena -h 4 -lotes 112 -mb 16 -ep 2 -cur 6e7 -cur0 5e6 -rumbo 0 -maestro pub.bin -tics ${1:-2.6e8} -ent .001 -ls -1.5 -lsm -1.6 -suave .03 -kl .014 -lrmax .002 -lr .001 -ps 1.3 -imi 8e6 -imax .15 -imin .15 -imiu .4 -imis 1.5 -imem 8 -imemlejos 1 -varios 22 -rotos 64 -rotosv 12 -arrastra .3 -guarda 1e7 -i nueva.bin -o run/t1
