#!/bin/bash
# Una vuelta de práctica: ronda.sh n pesos.bin arranques.json K maestro
cd trabajo/mejora; n=$1; export MOTOR=trabajo/motor2/; set -e
python3 ../motor2/exporta.py $2 r$n.js | tail -1
for k in 0 1 2 3; do node practica.js $3 r$n-$k.bin r$n.js $4 $k 4 & done; wait
python3 banca.py junta r$n.bin r$n-?.bin; rm r$n-?.bin
../cpp2/e256x6b --tren r$n.bin --de $5.bin --cabeza $5.cab --sal r$n.f32 | tail -1
