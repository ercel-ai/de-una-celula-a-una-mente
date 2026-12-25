#!/bin/bash
# Termina un grupo de comienzos con una red, repartido en cuatro procesos.
#
#   termina.sh nombre pesos.js grupo [solo]      deja t-nombre-grupo-0.json a -3.json
#
# nombre: el que se le quiera dar a la red; lo usan prueba.py y parejas.py. grupo: desarrollo,
# prueba o flojas. Con `solo`, sin la búsqueda de 48. Los pesos.js salen de un pesos-completos.bin
# con dibujo/fuente/motor/exporta.py.
nombre=$1 pesos=$2 grupo=$3 solo=$4
programas=$(dirname "$0")

procesos=()
for parte in 0 1 2 3; do
  node "$programas/termina.js" "$pesos" "$grupo" $parte 4 "t-$nombre-$grupo-$parte.json" $solo &
  procesos+=($!)
done
mal=0
for proceso in "${procesos[@]}"; do wait "$proceso" || mal=1; done
exit $mal
