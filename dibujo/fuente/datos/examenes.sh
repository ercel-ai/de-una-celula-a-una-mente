#!/bin/bash
# Es el guion de aquella noche: las rutas (trabajo/…) son las de esa máquina
# Todos los exámenes de la red cerrada, con los pesos de 6 bits y el motor de la página. uso: ULTIMA=n3-fin.bin examenes.sh
cd trabajo/datosweb2; export PESOS=trabajo/pieza2/pesos.js; h(){ echo "== $1 $(date -u +%H:%M:%S)"; }
h memoria; taskset -c 1 node mide_memoria.js | tee memoria5.txt
h examen; for i in 0 1 2 3; do node examen.js $i 4 & done; wait; python3 junta.py > junta.txt; head -6 junta.txt
h descartados; cd desc; for i in 0 1 2 3; do node exdesc.js $i 4 $PWD/desc.bin exd$i.json & done; wait; cd ..
h intentos; for i in 0 1 2 3; do node intentos.js $i 4 & done; wait
h juez; python3 juzga.py | tee juzga.txt
h muestra; node muestra.js | tee mu.log
h trozos; python3 hazde.py
h fin
