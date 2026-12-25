#!/bin/bash
# ./compila.sh salida ancho capas [programa]      la red de ahora: ./compila.sh e256x6 256 6; la primera: ./compila.sh entrenador 192 6
# programa: entrenador.cpp si no se dice otra cosa; comprobar_genera.py lo usa con el suyo
# Hace falta AVX-512. En un procesador con AMX y bf16 (Intel Sapphire Rapids o posterior) va a su velocidad.
# En los demás, sin_amx.h imita esas instrucciones: la cuenta es la misma, mucho más despacio
set -e
cd "$(dirname "$0")"
if grep -q amx_bf16 /proc/cpuinfo; then
  maquina=(-march=sapphirerapids)
else
  maquina=(-march=cascadelake -include sin_amx.h -Wno-unused-variable)
fi
g++ -std=c++17 -O3 "${maquina[@]}" -ffast-math -fno-finite-math-only -Wall -Wno-class-memaccess -Wno-misleading-indentation -Wno-unused-function \
  -DANCHO="${2:-256}" -DCAPAS="${3:-6}" -o "${1:-entrenador}" "${4:-entrenador.cpp}" -lpthread
