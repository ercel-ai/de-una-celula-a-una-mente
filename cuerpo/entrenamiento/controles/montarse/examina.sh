#!/bin/bash
# Pasa a la fórmula el mismo examen de volver a montarse que a la red: el mismo motor, los mismos
# 100 casos y el mismo montaje.mjs, sin ayudas. Solo cambia quién manda en los músculos: montada,
# las dos marchas de ../marcha-18; en cada pata suelta, repta.h.
#   ./examina.sh pata            la fórmula con los números de pata.h; con juez, los de juez.h
#   ./examina.sh red             lo mismo con la red, para comparar
#   AZAR=0 ./examina.sh pata     sin el azar en los gestos, que la página pone siempre y con el que
#                                la fórmula no practicó
# Deja medidas/pata-desmontada.json y medidas/pata-arrancada.json (con AZAR=0, pata-sin-azar-*).
# Tarda un cuarto de minuto.
set -e
cd "$(dirname "$0")"
AQUI=$PWD
QUIEN=$1
if [ "${AZAR:-0}" != 0 ]; then
  echo "AZAR solo puede ser 0"
  exit 1
fi
SALIDA=medidas/$QUIEN${AZAR:+-sin-azar}
TEMPORAL=$(mktemp -d)
trap 'rm -rf "$TEMPORAL"' EXIT

# Una copia de lo que hace falta
cp ../../*.h ../../web.cpp ../../compila.sh ../../montaje.mjs "$TEMPORAL"
cp ../marcha-18/{marcha,relevo}.h ./*.h "$TEMPORAL"
cp -r ../../web_inc "$TEMPORAL"
mkdir "$TEMPORAL/cuerpo"
cp ../../../fuentes/obrero.js "$TEMPORAL/cuerpo"
cp ../../centro/run2/fin_fin.bin "$TEMPORAL/red.bin"
echo '{"final": "red.bin"}' > "$TEMPORAL/RED.json"
cd "$TEMPORAL"

[ "$QUIEN" = red ] || python3 - "$QUIEN" <<'P'
import sys

MUNDO = '#include "mundo.h"\n'
CONTADOR = "static double multiplicaciones = 0;"
PIENSA = "piensa(red, c.n_patas, m.sentidos, c.unida, m.memoria, memoria_nueva, pide, paso);"
incluye = "".join(f'#include "{f}.h"\n' for f in ("marcha", "relevo", "repta", sys.argv[1]))
manda = " marcha(m, MARCHA, reloj[l] * DT, pide); repta(m, PATA, reloj[l]++ * DT, pide);"

with open("web.cpp") as f:
    codigo = f.read()
for viejo, nuevo in [
    (MUNDO, MUNDO + incluye),
    # reloj: cuántas decisiones lleva cada lote
    (CONTADOR, CONTADOR + " static int reloj[MAX_LOTES];"),
    # la red se calcula igual, pero nadie le hace caso
    (PIENSA, PIENSA + manda),
]:
    assert codigo.count(viejo) == 1, viejo
    codigo = codigo.replace(viejo, nuevo)
with open("web.cpp", "w") as f:
    f.write(codigo)
P
bash compila.sh

mkdir -p "$AQUI/medidas"
mide() { # prueba de montaje.mjs y cómo se llama aquí
  node montaje.mjs "prueba=$1" casos=100 ayuda=0 ${AZAR:+azar=0} > "$AQUI/$SALIDA-$2.json"
}
mide arma desmontada &
mide vuelta arrancada &
wait
python3 - "$AQUI/$SALIDA" <<'P'
import json, sys

for prueba in ("desmontada", "arrancada"):
    with open(f"{sys.argv[1]}-{prueba}.json") as f:
        r = json.load(f)
    print(f"{prueba}: {r['bien']} de {r['total']}, mediana {r['mediana']} s, ", end="")
    print(f"la peor {r['max']} s; en 9 segundos, {r['en9']}")
P
