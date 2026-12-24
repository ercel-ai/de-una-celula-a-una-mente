#!/bin/bash
# Todos los exámenes de la red ya cerrada, con los pesos de 6 bits y el motor de la página.
# uso: ULTIMA=n3-fin.bin examenes.sh
# Es el guion de aquella noche: las rutas (trabajo/…) son las de esa máquina. Los programas están en
# respaldo/; cada uno dice qué lee y qué deja.
cd trabajo/datosweb2
export PESOS=trabajo/pieza2/pesos.js

titulo() { echo "== $1 $(date -u +%H:%M:%S)"; }

# lanza un programa en cuatro procesos, cada uno con su parte
reparte() {
  local i
  for i in 0 1 2 3; do node "$1" $i 4 & done
  wait
}

titulo memoria
taskset -c 1 node mide_memoria.js | tee memoria5.txt

titulo examen
reparte examen.js
python3 junta.py > junta.txt
head -6 junta.txt

titulo descartados
cd desc
for i in 0 1 2 3; do node exdesc.js $i 4 $PWD/desc.bin exd$i.json & done
wait
cd ..

titulo intentos
reparte intentos.js

titulo juez
python3 juzga.py | tee juzga.txt

titulo muestra
node muestra.js | tee mu.log

titulo trozos
python3 hazde.py

titulo fin
