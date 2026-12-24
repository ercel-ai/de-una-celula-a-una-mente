#!/usr/bin/env bash
# Las letras de la marca, lo último: el símbolo y los exámenes, con las dos redes de junta/.
#
#   tren/corre.sh && junta/corre.sh && ./todo.sh
#
# Primero practican las nueve placas del símbolo, 3.000 vueltas en las que solo se mueven los 128
# números de cada una. Después se miden las placas y las letras, durmiéndose y sin dormir. Deja en
# placas/ las redes (con.bin y sin.bin) y sus medidas, y en ../sueno/oficial/ el examen, caso a
# caso.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

temporal=$(mktemp -d)
trap 'rm -rf "$temporal"' EXIT
g++ -O3 -march=native -ffast-math -fno-finite-math-only -fopenmp ../nca.cpp -o "$temporal/nca"
export OMP_NUM_THREADS=4

entrena_placas() {
  "$temporal/nca" "$@" --hasta-vuelta 3000 --semilla 2413 \
    --formas placas --parcelas ../placas/M.bin --solo-formas 46 54 --solo-genes \
    --ritmo 0.002 --baja-ritmo 1500 2300 --lote 16 --pasos 40 90
}

# Las placas empiezan con los números que ya tenían en la red de antes.
python3 placas/base.py junta/con.bin ../placas/red-con-placas.bin placas/b_con.bin
python3 placas/base.py junta/sin.bin ../placas/sin-averias-con-placas.bin placas/b_sin.bin
entrena_placas placas/con.bin --desde placas/b_con.bin > placas/con.log 2>&1
entrena_placas placas/sin.bin --desde placas/b_sin.bin --sin-averias --sin-memoria \
  > placas/sin.log 2>&1

oficial=../sueno/oficial
../sueno/examina.sh "$temporal/medidas" > "$oficial/ex.log" 2>&1
gzip --no-name "$temporal"/medidas/*.csv
mv "$temporal"/medidas/*.csv.gz "$oficial/"
mv "$temporal"/medidas/*.json "$temporal/medidas/mide.log" placas/
