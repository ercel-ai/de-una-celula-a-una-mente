#!/usr/bin/env bash
# La red de Ercel, de principio a fin. Las 5.000 primeras vueltas son comunes; ahí se bifurca:
#   c  con averías y memoria larga (la que se enseña)
#   s  igual, sin ninguna de las dos (el ensayo de quitárselas)
# La tercera del ensayo, con memoria larga y sin averías, sale de corre_m.sh.
#
#   ./corre46.sh          semillas 1223 y 1224
#   ./corre46.sh 222      usa otro azar: semillas 2223 y 2224
#
# Deja aquí p, c y s (.bin y .log), y en momentos/ cómo iba la red en algunas vueltas. Los números
# de partida de la red de la página salieron del reloj, así que esta orden da otra red, no la misma.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
serie=${1:-122}

programas=$(mktemp -d)
# Si algo falla o se corta a mitad, que no siga entrenando la otra red.
trap 'kill $(jobs -p) 2> /dev/null || true; rm -rf "$programas"' EXIT
g++ -O3 -march=native -ffast-math -fno-finite-math-only -fopenmp nca.cpp -o "$programas/nca"

vueltas_guardadas=(200 600 1400 3000 5000 8000 12000 17000 23000 30000)
mkdir -p momentos
momentos=()
for vuelta in "${vueltas_guardadas[@]}"; do
  momentos+=(--momento "$vuelta" "momentos/h$vuelta.bin")
done

practica=(--ritmo 0.002 --baja-ritmo 12000 25000 --lote 10 --pasos 40 66)
siguen=(--desde p.bin --hasta-vuelta 30000 --semilla "${serie}4")

# Cada red guarda los momentos por los que pasa: p, hasta el 5.000, y c, los demás.
OMP_NUM_THREADS=4 "$programas/nca" p.bin --hasta-vuelta 5000 --semilla "${serie}3" \
  --sin-averias --sin-memoria "${practica[@]}" "${momentos[@]}" > p.log 2>&1

cp p.log c.log
cp p.log s.log
OMP_NUM_THREADS=2 "$programas/nca" c.bin "${siguen[@]}" "${practica[@]}" "${momentos[@]}" \
  >> c.log 2>&1 &
c=$!
OMP_NUM_THREADS=2 "$programas/nca" s.bin "${siguen[@]}" --sin-averias --sin-memoria \
  "${practica[@]}" >> s.log 2>&1 &
s=$!
wait "$c"
wait "$s"

for vuelta in "${vueltas_guardadas[@]}"; do
  echo "$vuelta $(grep "^$vuelta " c.log)"
done > momentos/lista.txt
