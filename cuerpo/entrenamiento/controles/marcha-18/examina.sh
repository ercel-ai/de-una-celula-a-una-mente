#!/bin/bash
# Pasa a una marcha escrita a mano el mismo examen que a la red: el mismo motor, los mismos cuerpos
# y el mismo datos.mjs. Solo se cambia quién manda en los músculos.
#   ./examina.sh erguida           deja erguida.json (minuto y medio). La marcha, en erguida.h
#   AZAR=1 ./examina.sh relevo     deja relevo-con-azar.json, con el mismo azar en los gestos que la
#                                  red. Sin AZAR, ninguno: a la marcha le estorba
#   SOLO=parte DEJA=salida.json MAS=otro.mjs ./examina.sh …
#       añade otro.mjs a datos.mjs y pide solo esa parte. Así lo usa ../volcada/mide.sh
set -e
cd "$(dirname "$0")"
AQUI=$PWD
MARCHA=$1
SALIDA=$MARCHA
[ "${AZAR:-0}" = 0 ] || SALIDA+=-con-azar
TEMPORAL=$(mktemp -d)
trap 'rm -rf "$TEMPORAL"' EXIT

# Una copia de lo que hace falta. La red se calcula igual, pero nadie le hace caso
cp ../../*.h ../../web.cpp ../../compila.sh ../../datos.mjs marcha.h "$MARCHA.h" "$TEMPORAL"
cp -r ../../web_inc "$TEMPORAL"
cp ../../centro/run2/fin_fin.bin "$TEMPORAL/red.bin"
cd "$TEMPORAL"
cat > RED.json <<'J'
{"final": "red.bin", "cruz": "red.bin", "calla": "red.bin", "base": [[0, 0]],
 "curva": [], "curvaCruz": [], "posturas": []}
J

python3 - "$MARCHA" "${AZAR:-0}" <<'P'
import sys

marcha, azar = sys.argv[1:]


def cambia(archivo, cambios):
    """Cambia en un archivo cada texto por otro. Cada uno tiene que estar una vez, y solo una."""
    with open(archivo) as f:
        texto = f.read()
    for viejo, nuevo in cambios:
        assert texto.count(viejo) == 1, f"{archivo}: {viejo}"
        texto = texto.replace(viejo, nuevo)
    with open(archivo, "w") as f:
        f.write(texto)


MUNDO = '#include "mundo.h"\n'
CREA = "  Mundo& m = mundos[lote];\n  m.crea("
CONTADOR = "static double multiplicaciones = 0;"
PIENSA = "piensa(red, c.n_patas, m.sentidos, c.unida, m.memoria, memoria_nueva, pide, paso);"
cambia(
    "web.cpp",
    [
        (MUNDO, f'{MUNDO}#include "marcha.h"\n#include "{marcha}.h"\n'),
        # reloj: cuántas decisiones lleva cada lote
        (CONTADOR, CONTADOR + " static int reloj[MAX_LOTES];"),
        (CREA, CREA.replace("m.crea(", "reloj[lote] = 0;\n  m.crea(")),
        (PIENSA, PIENSA + " marcha(m, MARCHA, reloj[l]++ * DT, pide);"),
    ],
)
if azar == "0":
    sin_azar = [("const AZAR = 0.15;", "const AZAR = 0;")]
    sin_azar += [("const AZAR_CRUZADAS = 0.165;", "const AZAR_CRUZADAS = 0;")]
    cambia("datos.mjs", sin_azar)
P
bash compila.sh

if [ -n "$SOLO" ]; then
  cat "$MAS" >> datos.mjs
  node datos.mjs "$DEJA" "$SOLO"
  exit
fi
node datos.mjs examen.json examen > /dev/null
node datos.mjs suelos.json suelos > /dev/null
python3 - "$AQUI/$SALIDA.json" <<'P'
import json, sys

# sin mensajes, sin azar y con otra red: aquí no cambian nada
SOBRAN = ("sorteados_sin", "sorteados_seco", "sorteados_cruz2", "sorteados_cruz2seco")

medidas = {}
for parte in ("examen", "suelos"):
    with open(f"{parte}.json") as f:
        medidas.update(json.load(f))
for prueba in SOBRAN:
    medidas.pop(prueba)
with open(sys.argv[1], "w") as f:
    json.dump(medidas, f, ensure_ascii=False)
for prueba, medida in medidas.items():
    print(prueba, medida["media"], medida["parados"])
P
