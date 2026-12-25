#!/bin/bash
# El examen de criterio.txt: la red y nuestra mejor regla, contra la presa que practicó para
# escaparse de la red, contra la que practicó con la regla y contra la de siempre. Algo más de media
# hora en cuatro núcleos con AVX-512; sin él, varias veces más.
#   bash examen.sh carpeta [presas]
#   carpeta: donde lo deja todo. presas: donde están presa-red.bin, presa-regla.bin y elegidas.txt,
#   que dice cómo imagina cada una; si no se dice, pesos/
#   MUNDOS=1 PARTIDAS=1 bash examen.sh salida     solo la primera de cada semilla: un minuto
#   SEMILLAS=424301   y solo de esa. Sin decirlo, las tres
#   OPCIONES=-mtune=sapphirerapids   compila como en la máquina del examen: ver el LEEME
# Deja, por cada semilla:
#   p-SEMILLA.csv        las dos presas nuevas. Quitando la última columna, las trazas, sale
#                        igual que el de medidas/, o con alguna partida distinta en otro procesador
#   siempre-SEMILLA.csv  la presa de siempre. Los mismos turnos que en ../medidas/x-*.csv y
#                        x-afinada-*.csv, donde final-pagina.bin se llama r/qg.bin
# y cuenta.txt, el recuento. De las trazas salen las partidas de la página: ver
# pantalla/datospresa.py.
set -euo pipefail
if [ $# -lt 1 ]; then
  echo "uso: bash examen.sh carpeta [presas]" >&2
  exit 1
fi
aqui=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$1"
carpeta=$(cd "$1" && pwd)
presas=$(cd "${2:-$aqui/pesos}" && pwd)
g++ -O3 -march=native ${OPCIONES:-} -ffast-math -fopenmp -std=c++20 "$aqui/../medirg.cpp" \
  -o "$carpeta/medirg"

# Se juega desde la carpeta, con copias de las redes: así cada una sale en los CSV con su nombre
cp "$aqui/../final-pagina.bin" "$presas"/presa-{red,regla}.bin "$carpeta"
read -r de_la_red de_la_regla <"$presas/elegidas.txt"
cd "$carpeta"
semillas=${SEMILLAS:-424301 424302 424303}
export VEL=3 TRAZA=1
examina() { # fichero semilla presas
  ./medirg "$1" "${MUNDOS:-20}" "${PARTIDAS:-4}" "$2" 30 18 6 600 \
    g:final-pagina.bin:1200,regla:.6:8:256 "$3"
}
for semilla in $semillas; do
  examina "p-$semilla.csv" "$semilla" "$de_la_red,$de_la_regla"
done
for semilla in $semillas; do
  examina "siempre-$semilla.csv" "$semilla" g:final-pagina.bin:400
done
python3 -B "$aqui/cuentapresa.py" p-*.csv siempre-*.csv | tee cuenta.txt
