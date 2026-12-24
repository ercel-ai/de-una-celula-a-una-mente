#!/bin/bash
# Una vuelta de práctica: ronda.sh número pesos.bin comienzos.json K maestro
#   NB=16 ronda.sh 2 ../corre/n2-fin.bin pr2.json 6 m4
# La red de pesos.bin termina cada comienzo K veces (practica.js, que explica NB) y el maestro, los
# m4.bin y m4.cab de saca_maestro.py, pone nota a todo. Con el número n deja rn.js, los pesos para
# el motor; rn.bin y rn.bin.meta.npz, los dibujos (banca.py), y rn.f32, sus notas.
cd trabajo/mejora
n=$1
pesos=$2
comienzos=$3
K=$4
maestro=$5
export MOTOR=trabajo/motor2/
set -e

python3 ../motor2/exporta.py $pesos r$n.js | tail -1
for k in 0 1 2 3; do
  node practica.js $comienzos r$n-$k.bin r$n.js $K $k 4 &
done
wait
python3 banca.py junta r$n.bin r$n-?.bin
rm r$n-?.bin
../cpp2/e256x6b --tren r$n.bin --de $maestro.bin --cabeza $maestro.cab --sal r$n.f32 | tail -1
