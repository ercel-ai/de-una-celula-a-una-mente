#!/bin/bash
# compila.sh salida ancho capas. La red de ahora: compila.sh e256x6 256 6; la primera: compila.sh entrenador 192 6 (hace falta una CPU con AMX bf16 y AVX-512)
cd "$(dirname "$0")" && g++ -std=c++17 -O3 -march=sapphirerapids -ffast-math -fno-finite-math-only -Wall -Wno-class-memaccess -Wno-misleading-indentation -DANCHO=${2:-256} -DCAPAS=${3:-6} -o ${1:-entrenador} entrenador.cpp -lpthread
