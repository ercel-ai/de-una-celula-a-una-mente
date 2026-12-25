#!/bin/bash
# Entrena las dos presas con la receta de criterio.txt: la N, solo contra la red; la R, solo contra
# nuestra mejor regla. Una hora y media larga en cuatro núcleos con AVX-512, y otra media lo demás.
#   bash entrena.sh [carpeta]               nueva, si no se dice
#   JUGADAS=60 MUNDOS=1 bash entrena.sh salida
#       solo para probar el guion: 60.000 jugadas y no 3.000.000, y se elige con un mundo y no 32
# Deja en la carpeta:
#   r/N.bin, r/R.bin       las redes; r/N-300.bin y demás, cómo iban cada 300.000 jugadas
#   N.log, R.log           cómo fueron los entrenamientos
#   presa-red.bin, presa-regla.bin   las que se examinan: las últimas, con los números redondeados
#                          como los lleva la página
#   elige-red.csv, elige-regla.csv, elegidas.txt   cómo imagina cada una al jugar: g: o p:, como en
#                          ../medirg.cpp. La que más se escape de las suyas; si empatan, p:
#   practica-*.csv         la curva: las fotos, en las semillas de prueba. No sirve para elegir
# Luego se examinan con: bash examen.sh salida nueva
# No salen las mismas presas: con varios hilos cambia el orden de las cuentas.
set -euo pipefail
aqui=$(cd "$(dirname "$0")" && pwd)
mkdir -p "${1:-nueva}/r"
cd "${1:-nueva}"
jugadas=${JUGADAS:-3000}
compila() { g++ -O3 -march=native -ffast-math "${@:3}" -fopenmp -std=c++20 "$1" -o "$2"; }
# sin esa opción el compilador quita la comprobación de que ningún número se ha roto
compila "$aqui/entrena-presa.cpp" entrena-presa -fno-finite-math-only
compila "$aqui/../medirg.cpp" medirg
cp "$aqui/../final-pagina.bin" .
trap 'kill $(jobs -p) 2>/dev/null || true' EXIT # si se para el guion, también lo que haya lanzado

red=g:final-pagina.bin regla=regla:.6:8
export OMP_WAIT_POLICY=passive # las dos a la vez se reparten los núcleos

echo "== practican, $jugadas.000 jugadas cada una"
FOTOS=r/N CADA=300 LIGERAS=$red:300 \
  ./entrena-presa r/N.bin "$jugadas" final-pagina.bin $red:1200 1e-3 >N.log 2>&1 &
una=$!
FOTOS=r/R CADA=300 LIGERAS=$regla:64 \
  ./entrena-presa r/R.bin "$jugadas" final-pagina.bin $regla:256 1e-3 >R.log 2>&1 &
otra=$!
wait $una && wait $otra || { echo "un entrenamiento no ha llegado al final: N.log, R.log" >&2; exit 1; }
python3 -B "$aqui/../cuantiza.py" r/N.bin presa-red.bin
python3 -B "$aqui/../cuantiza.py" r/R.bin presa-regla.bin

export VEL=3
juega() { ./medirg "$1" "$2" 2 "$3" 30 18 6 600 "$4" "$5"; } # fichero mundos semilla cazadoras presas
echo "== cómo imagina cada una"
juega elige-red.csv "${MUNDOS:-32}" 775001 $red:1200 g:presa-red.bin:400,p:presa-red.bin:400
juega elige-regla.csv "${MUNDOS:-32}" 775001 $regla:256 g:presa-regla.bin:400,p:presa-regla.bin:400
elige() { # fichero, red de la presa
  awk -F, -v red="$2" 'NR > 1 {cazan[substr($6, 1, 1)] += $7 > 0}
    END {print (cazan["g"] < cazan["p"] ? "g" : "p") ":" red ":400"}' "$1"
}
echo "$(elige elige-red.csv presa-red.bin) $(elige elige-regla.csv presa-regla.bin)" | tee elegidas.txt

echo "== la curva"
curva() { # N o R: la de siempre y las fotos que haya de 0,3, 0,6, 0,9, 1,5, 2,1 y 3 millones
  local presas=$red:400 foto
  for foto in 300 600 900 1500 2100 3000; do
    [ ! -e "r/$1-$foto.bin" ] || presas+=,g:r/$1-$foto.bin:400
  done
  echo "$presas"
}
for semilla in 775002 775003; do
  juega practica-red-$semilla.csv "${MUNDOS:-16}" $semilla $red:1200 "$(curva N)"
  juega practica-regla-$semilla.csv "${MUNDOS:-16}" $semilla $regla:256 "$(curva R)"
done
