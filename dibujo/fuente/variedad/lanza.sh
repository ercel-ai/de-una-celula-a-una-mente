#!/bin/bash
# Una tanda de práctica con premio por no repetirse: lanza.sh nombre pesos.bin minutos ritmo parte
# --pdist peso --prasgo peso [más opciones]
#   lanza.sh c1 corre/mezcla-2.bin 32 .0015 .6 --pdist 2 --prasgo 2
# Es la de la práctica con premio (../premio/lanza.sh), con lo que en estas cuatro tandas no cambió:
# 16 finales de cada uno de 4.000 comienzos, uno de ellos el de la persona; el maestro mm, y m8 para
# las bicicletas. FINALES hace que el juez de fotos diga además cuánto se aparta cada final de los
# otros. Los números del ejemplo son para enseñar la forma: los de verdad no se guardaron (LEEME.md).
# Se lanza desde la carpeta de trabajo de la práctica con premio, que tiene todos esos ficheros.
AQUI=$(cd "$(dirname "$0")" && pwd)
export FINALES=16
export MAESTRO=${MAESTRO:-mm}
export FIGURAS=${FIGURAS:-figuras6.bin}
export NOTAS=${NOTAS:-notas5.u8}
export PUNTOS=${PUNTOS:-puntos5.u8}

nombre=$1
pesos=$2
minutos=$3
ritmo=$4
parte=$5
shift 5
exec "$AQUI/../premio/lanza.sh" "$nombre" "$pesos" "$minutos" "$ritmo" "$parte" \
  --grupos 4000 --veces 16 --tokp 16000 --media .997 --meseta .4 --guia 1 \
  --maestro2 m8 --cosa2 11 "$@"
