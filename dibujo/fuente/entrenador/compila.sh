#!/bin/bash
# compila.sh salida ancho capas (hace falta una CPU con AMX bf16 y AVX-512)
cd "$(dirname "$0")" && g++ -std=c++17 -O3 -march=sapphirerapids -ffast-math -fno-finite-math-only -Wall -Wno-class-memaccess -Wno-misleading-indentation -DANCHO=${2:-192} -DCAPAS=${3:-6} -o ${1:-entrenador} entrenador.cpp -lpthread
