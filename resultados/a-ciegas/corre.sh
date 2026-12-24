#!/usr/bin/env bash
# Los dibujos de la prueba a ciegas: termina cada comienzo con las cuatro combinaciones de red y
# regla de elegir, cuatro semillas cada una, en cuatro procesos.
#
#   ./corre.sh vieja nueva arranques.json salida [regla_nueva.js]
#
# vieja y nueva son las carpetas de las dos páginas. Deja en salida/ vv.json (red vieja, regla
# vieja) y nn.json (las dos nuevas); con regla_nueva.js, también vn.json (red vieja, regla nueva) y
# nv.json. SEM0 es la primera semilla (de fábrica, 100). SOLOVV=1 hace solo vv.json.
set -e
vieja=$1 nueva=$2 arranques=$3 salida=$4 regla=$5
aqui=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$salida"
export SEM0=${SEM0:-100}

termina() { # nombre, red, regla
  for parte in 0 1 2 3; do
    node "$aqui/visitante.js" "$2" "$arranques" "$salida/$1-$parte.json" 4 "$parte/4" $3 &
  done
  wait
  # junta las cuatro partes, por comienzo y semilla
  python3 - "$salida" "$1" <<'P'
import json
import sys

salida, nombre = sys.argv[1:]
dibujos = []
for parte in range(4):
    dibujos += json.load(open(f"{salida}/{nombre}-{parte}.json"))
dibujos.sort(key=lambda dibujo: (dibujo["a"], dibujo["s"]))
json.dump(dibujos, open(f"{salida}/{nombre}.json", "w"))
print(nombre, len(dibujos))
P
}

termina vv "$vieja" ""
if [ -n "$SOLOVV" ]; then exit; fi
termina nn "$nueva" "$regla"
if [ -n "$regla" ]; then
  termina vn "$vieja" "$regla"
  termina nv "$nueva" ""
fi
