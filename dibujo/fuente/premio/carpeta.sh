#!/bin/bash
# Prepara la carpeta donde se lanza para trabajar en ella: carpeta.sh
# Los programas de la noche buscan en trabajo/ lo que usan de los demás. Aquí son enlaces a su sitio
# en el repositorio. Quedan por llenar datos/npz (prep.py), entrenador/tren.bin (a_bin.py) y
# trabajo/mejora, donde haz_notas.py deja las marcas de los dibujos de aprender.
set -e
FUENTE=$(cd "$(dirname "$0")/.." && pwd)
mkdir -p corre trabajo/mejora
for fichero in clases.py red.py red2.py; do ln -sfn "$FUENTE/datos/$fichero" trabajo/$fichero; done
ln -sfn "$FUENTE/datos" trabajo/datos
ln -sfn "$FUENTE/datos/npz" trabajo/npz
ln -sfn "$FUENTE/motor" trabajo/motor2
ln -sfn "$FUENTE/entrenador" trabajo/cpp
ln -sfn "$FUENTE/../registros/noche/jueces" jueces
