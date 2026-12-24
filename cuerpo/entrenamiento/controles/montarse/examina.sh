#!/bin/bash
# Pasa a la fórmula el mismo examen de volver a montarse que a la red: el mismo motor, los mismos 100 casos y el mismo montaje.mjs, sin ayudas.
# Solo cambia quién manda en los músculos: montada, las dos marchas de ../marcha-18; en cada pata suelta, repta.h.
#   ./examina.sh pata → medidas/pata-desmontada.json y medidas/pata-arrancada.json (un cuarto de minuto)
#   ./examina.sh red  → lo mismo con la red, para comparar
#   AZAR=0 ./examina.sh pata → medidas/pata-sin-azar-*.json. Sin el azar en los gestos, que la página pone siempre y con el que la fórmula no practicó
set -e
cd "$(dirname "$0")"; AQUI=$PWD; N=$1; [ "${AZAR:-0}" = 0 ] || { echo "AZAR solo puede ser 0"; exit 1; }; SAL=$N${AZAR:+-sin-azar}; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
cp ../../*.h ../../web.cpp ../../compila.sh ../../montaje.mjs ../marcha-18/{marcha,relevo}.h ./*.h "$T"; cp -r ../../web_inc "$T"
mkdir "$T/cuerpo"; cp ../../../fuentes/obrero.js "$T/cuerpo"; cp ../../centro/run2/fin_fin.bin "$T/red.bin"; echo '{"final":"red.bin"}' > "$T/RED.json"
cd "$T"
[ "$N" = red ] || python3 - "$N" <<'P'
import sys
t = open("web.cpp").read()
for a, b in [
    ('#include "mundo.h"\n', f'#include "mundo.h"\n#include "marcha.h"\n#include "relevo.h"\n#include "repta.h"\n#include "{sys.argv[1]}.h"\n'),
    ("static double hechas = 0;", "static double hechas = 0; static int reloj[MAXLOTE];"),
    # la red se calcula igual, pero nadie le hace caso
    ("piensa(red, c.L, m.obs, c.att, m.s, s1, mu, z);", "piensa(red, c.L, m.obs, c.att, m.s, s1, mu, z); marcha(m, MARCHA, reloj[l] * DT, mu); repta(m, PATA, reloj[l]++ * DT, mu);"),
]:
    assert t.count(a) == 1, a
    t = t.replace(a, b)
open("web.cpp", "w").write(t)
P
bash compila.sh; mkdir -p "$AQUI/medidas"
for q in arma:desmontada vuelta:arrancada; do node montaje.mjs prueba=${q%:*} casos=100 ayuda=0 ${AZAR:+azar=0} > "$AQUI/medidas/$SAL-${q#*:}.json" & done; wait
python3 - "$AQUI/medidas/$SAL" <<'P'
import json, sys
for q in ("desmontada", "arrancada"):
    r = json.load(open(f"{sys.argv[1]}-{q}.json"))
    print(f"{q}: {r['bien']} de {r['total']}, mediana {r['mediana']} s, la peor {r['max']} s; en 9 segundos, {r['en9']}")
P
