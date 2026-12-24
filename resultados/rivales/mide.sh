#!/bin/bash
# Los rivales de la que caza que se midieron después, en las mismas 480 partidas que ella: qué pone cada parte, quitando la otra.
#   ./mide.sh [carpeta de salida]      media hora con cuatro núcleos; sin carpeta, deja las partidas aquí al lado
set -e
S=$(realpath "${1:-$(dirname "$0")}"); cd "$(dirname "$0")"; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
cp ../../decide/entrenamiento/{*.h,medir.cpp,pesos.bin} "$T"; cd "$T"
g++ -O3 -march=native -ffast-math -fopenmp -std=c++20 -w medir.cpp -o medir
# el reparto de la regla que también guía la búsqueda se eligió en otros mundos: el mejor de ocho pares
if [ -n "$AJUSTE" ]; then
  for s in 777 778; do ./medir "$S" 10 16 $s mano:1200:1:.6:{2,5,10,20} mano:1200:1:1:{2,5,10,20} mano:1200:1:1 mano:1200:1:.6 mano:0:1:.6; done
else
  for s in 424201 424202 424203; do ./medir "$S" 10 16 $s mano:1200:1:{.6,1}:5 mano2:1:.6 prefiere:pesos.bin:1200:1:{1,.6} valora:pesos.bin:1200{,:1:.6:5,:1:1:5} uno:pesos.bin mano:0:1:.6; done
fi
rm -f "$S"/*-calculo.csv "$S"/*-mundos.csv "$S"/*-trazas.txt
