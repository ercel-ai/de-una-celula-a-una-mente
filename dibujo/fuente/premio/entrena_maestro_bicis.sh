#!/bin/bash
# Enseña a poner nota a bicicletas: entrena_maestro_bicis.sh sigue sale rondas...
#   entrena_maestro_bicis.sh m6 m7 lab-b1.json
# Sigue desde m6.pt y deja m7.pt, m7.bin y m7.cab, y lo que dice al aprender, en m7.log. VUELTAS: las
# que da a las valoraciones de lab_bicis.py (2 si no se dice). Los 384 del jurado con los que se mide
# maestro.py han de estar en jueces/.
set -e
AQUI=$(cd "$(dirname "$0")" && pwd)
NOCHE=$AQUI/../noche
sigue=$1
sale=$2
shift 2

python3 "$AQUI/lab_bicis.py" "$@"
# --de solo da el tamaño de la red: con --sigue, todos los pesos son los de m6
python3 "$NOCHE/maestro.py" --de "$AQUI/../../registros/segunda-red/pesos-completos.bin" \
  --sigue $sigue.pt --lab lab_b.json --ep ${VUELTAS:-2} --lr 1.5e-4 --sem 2 --sal $sale > $sale.log 2>&1
python3 "$NOCHE/saca_maestro.py" $sale
tail -1 $sale.log
