#!/bin/bash
# Cómo se afinó la regla a mano después del examen. Tres números: cuánto pesa estar lejos de la
# presa, cuántas cazadoras cuentan en eso (hasta 6) y cuántas jugadas compara mirando la respuesta.
# Dos búsquedas de catorce ajustes, con dos sorteos que no son del examen: las dos eligieron el mismo.
#   bash afina.sh carpeta     deja ahí los CSV; se cuentan con cuenta.py. Hora y media en cuatro núcleos
set -euo pipefail
carpeta=${1:?uso: bash afina.sh carpeta}
cd "$(dirname "$0")"
mkdir -p "$carpeta"
if [ ! -x medirg ]; then
  g++ -O3 -march=native -ffast-math -fopenmp -std=c++20 medirg.cpp -o medirg
fi
export VEL=3
presa=g:final-pagina.bin:400

# El sorteo 801: 32 salidas
ajustes=regla:.3:8:16,regla:.1:8:16
for mira in 64 256; do
  for peso in .1 .3 .6 1 1.5 2 3; do
    case $peso:$mira in .1:256 | 3:64) continue ;; esac
    ajustes+=,regla:$peso:8:$mira
  done
done
./medirg "$carpeta/afina-801.csv" 16 2 801 30 18 6 600 "$ajustes" $presa

# El sorteo 660001: 64 salidas, en dos tandas
ajustes=regla:.3:8:16,regla:.1:8:16,regla:.6:8:16,regla:1:8:16,regla:2:8:16
ajustes+=,regla:.3:4:32,regla:.3:16:32,regla:.3:8:64,regla:.6:8:64,regla:1:8:64
./medirg "$carpeta/afina-660001-1.csv" 16 4 660001 30 18 6 600 "$ajustes" $presa
ajustes=regla:1:8:128,regla:.6:8:256,regla:1:8:256,regla:2:8:256
./medirg "$carpeta/afina-660001-2.csv" 16 4 660001 30 18 6 600 "$ajustes" $presa

# Y si comparando más de 256 caza más. Escrito antes de medirlo: si 512 o 1.024 cazan más de las 77 de
# 96 que caza con 256 en los dos sorteos juntos, esa pasa por el examen. Cazan 66 y 67
g++ -O3 -march=native -ffast-math -fopenmp -std=c++20 -DTOPE_MIRA=1024 medirg.cpp -o medirg-tope
ajustes=regla:.6:8:512,regla:.6:8:1024
./medirg-tope "$carpeta/tope-801.csv" 16 2 801 30 18 6 600 $ajustes $presa
./medirg-tope "$carpeta/tope-660001.csv" 16 4 660001 30 18 6 600 $ajustes $presa
