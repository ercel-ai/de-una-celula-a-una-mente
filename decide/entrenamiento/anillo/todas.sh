#!/bin/bash
# Las 480 salidas del examen, contra las dos presas, cuatro mundos a la vez.
#   bash todas.sh [salida.csv.gz]
# Sin nada, escribe partidas.csv.gz. Con cuatro núcleos tarda una hora.
set -e
cd "$(dirname "$0")"
salida=${1:-partidas.csv.gz}
trabajo=$(mktemp -d)
for semilla in 424201 424202 424203; do
  for mundo in {0..9}; do echo $semilla $mundo; done
done | xargs -P 4 -L 1 bash -c "node anillo.mjs \$0 \$1 > $trabajo/\$0-\$1.csv"
(python3 resume.py --columnas && cat "$trabajo"/*.csv) | gzip -9n > "$salida"
rm -r "$trabajo"
