#!/bin/bash
# Las hojas de bicicletas de una ronda, para que las puntúen los revisores: ronda_bicis.sh número red
#   ronda_bicis.sh 2 b1
# Terminan los comienzos la red que se dice (p-b1.js, de exporta.py), con la temperatura de la página
# y con más, y la de premio-4 (p-g4.js), con más todavía; y van mezclados 92 de personas. Deja
# hojas-b2/ y, fuera, para que nadie la abra por error, la clave: clave-b2.json.
set -e
AQUI=$(cd "$(dirname "$0")" && pwd)
n=$1
red=$2

python3 "$AQUI/comienzos_de_valorar.py" bicis b$n.json 7$n 230
node "$AQUI/dibuja.js" ./p-$red.js $red b$n-a.json b$n.json &
node "$AQUI/dibuja.js" ./p-$red.js ${red}c b$n-b.json b$n.json 9500 .95 150 &
node "$AQUI/dibuja.js" ./p-g4.js g4c b$n-c.json b$n.json 9000 1 40 &
wait
rm -rf hojas-b$n
python3 "$AQUI/../noche/hojas.py" hojas-b$n 7$n b$n-a.json b$n-b.json b$n-c.json b$n-per.json
mv hojas-b$n/clave.json clave-b$n.json
