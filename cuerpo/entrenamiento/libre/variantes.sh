#!/bin/bash
# Qué cambia si los centros se oyen entre sí a un tercio, como oyen a sus patas. Con los mismos
# cuerpos que raros.json, y todos los centros viendo la luz.
#   ./variantes.sh [cuántos cuerpos] [semilla]     un par de minutos; lo deja en variantes/
# Las otras dos preguntas (sin azar, y con un solo centro que ve la luz) las contesta controles.mjs
set -e
cd "$(dirname "$0")"
CUANTOS=${1:-192}
SEMILLA=${2:-20261224}
SALIDA=variantes/centros-a-un-tercio

# Una copia del motor con lo que hace falta, en su sitio
COPIA=$(mktemp -d)
trap 'rm -rf "$COPIA"' EXIT
mkdir -p "$COPIA"/{libre,controles/marcha-18} variantes
cp -r ./*.h libre.cpp compila.sh web_inc "$COPIA/libre"
cp ../vec.h "$COPIA"
cp ../controles/marcha-18/relevo.h "$COPIA/controles/marcha-18"

python3 - "$COPIA/libre/red.h" <<'P'
import sys

CAMBIOS = [
    # lo que oye cada pieza de su padre
    (
        "oido[k] = s[arbol.padre[b]][k] * (unida[b] * NERVIO);",
        "oido[k] = s[arbol.padre[b]][k] * (unida[b] * (es_centro ? ENTRE : 1.f) * NERVIO);",
    ),
    # y lo que oye de cada una de las que cuelgan de ella
    ("vf m = es_centro && arbol.nivel[j] ? ", "vf m = es_centro ? "),
]
with open(sys.argv[1], encoding="utf8") as f:
    texto = f.read()
for viejo, nuevo in CAMBIOS:
    assert texto.count(viejo) == 1, viejo
    texto = texto.replace(viejo, nuevo)
with open(sys.argv[1], "w", encoding="utf8") as f:
    f.write(texto)
P
(cd "$COPIA/libre" && bash compila.sh antes)
MOTOR="$COPIA/libre/antes.wasm" QUIEN=con \
  node mide.mjs dos,tres,ciempies,largo,azar "$CUANTOS" "$SEMILLA" "$SALIDA.json" |
  tee "$SALIDA.txt"
