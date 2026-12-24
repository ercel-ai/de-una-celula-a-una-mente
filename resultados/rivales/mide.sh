#!/usr/bin/env bash
# Los rivales de la que caza que se midieron después, en las mismas 480 partidas que ella: qué pone
# cada parte, quitando la otra.
#
#   ./mide.sh [carpeta]          media hora con cuatro núcleos; sin carpeta, deja las partidas aquí
#   AJUSTE=1 ./mide.sh carpeta   cómo se eligió, en otros mundos, el reparto de la regla que también
#                                guía la búsqueda: el mejor de ocho pares
#   MIRA=1 ./mide.sh carpeta     la regla que mira qué contestará la presa, con cuatro ajustes
#   OTROS=1 ./mide.sh carpeta    lo mismo en otros 30 mundos
#   AFINA=1 ./mide.sh carpeta    cómo se afinó después esa regla, en otros mundos: 21 ajustes
set -e
salida=$(realpath "${1:-$(dirname "$0")}")
cd "$(dirname "$0")"
trabajo=$(mktemp -d)
trap 'rm -rf "$trabajo"' EXIT
mkdir "$trabajo/grande"
cp ../../decide/entrenamiento/{*.h,medir.cpp,pesos.bin} "$trabajo"
cp ../../decide/entrenamiento/grande/*.h "$trabajo/grande"
cd "$trabajo"
g++ -O3 -march=native -ffast-math -fopenmp -std=c++20 -w medir.cpp -o medir

mundos=10
if [ -n "$MIRA$OTROS" ]; then
  semillas=(424201 424202 424203)
  rivales=(mano:0:1:.6 mira:{.3,.6,1}:8:16 mira:.1:8:256)
  if [ -n "$OTROS" ]; then semillas=(2026) mundos=30; fi
elif [ -n "$AFINA" ]; then
  semillas=(777 778)
  rivales=(mano:0:1:.6 pesos.bin:1200 mira:{.1,.3,.6,1,1.5,2,3}:8:{16,64,256})
elif [ -n "$AJUSTE" ]; then
  semillas=(777 778)
  rivales=(
    mano:1200:1:.6:{2,5,10,20} mano:1200:1:1:{2,5,10,20}   # la regla valora y guía
    mano:1200:1:1 mano:1200:1:.6                           # solo valora
    mano:0:1:.6                                            # sin imaginar
  )
else
  semillas=(424201 424202 424203)
  rivales=(
    mano:1200:1:{.6,1}:5                                   # la regla valora y guía
    mano2:1:.6                                             # la regla, con la mejor respuesta de la presa
    prefiere:pesos.bin:1200:1:{1,.6}                       # guía la red y valora la regla
    valora:pesos.bin:1200{,:1:.6:5,:1:1:5}                 # valora la red y guía nadie, o la regla
    uno:pesos.bin                                          # la red, mirando un solo paso
    mano:0:1:.6                                            # la regla, mirando un solo paso
  )
fi
for semilla in "${semillas[@]}"; do
  ./medir "$salida" $mundos 16 "$semilla" "${rivales[@]}"
done
rm -f "$salida"/*-calculo.csv "$salida"/*-mundos.csv "$salida"/*-trazas.txt
