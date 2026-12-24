#!/bin/bash
# De cada foto del entrenamiento a unos pesos que entiende el motor.
#
#   bash pesos_fotos.sh foto.bin...
#
# Las fotos están en trabajo/fotos, visto desde donde se lance; de cada una deja allí p-<nombre>.js,
# si no estaba ya.
cd trabajo/fotos
for foto in "$@"; do
  pesos=p-${foto%.bin}.js
  [ -f $pesos ] || python3 ../motor_ok/exporta.py $PWD/$foto $PWD/$pesos
done
