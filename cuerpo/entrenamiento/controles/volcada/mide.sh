#!/bin/bash
# Quién se levanta si empieza volcada: la red, la red sin mensajes, las entrenadas otra vez desde
# cero y las marchas de ../marcha-18.
#   ./mide.sh     deja medidas.json, de cada uno, la velocidad y el rato de pie de 192 cuerpos
# Tarda un minuto.
set -e
cd "$(dirname "$0")"
AQUI=$PWD
[ -f ../../cuerpo.wasm ] || (cd ../.. && ./compila.sh)
TEMPORAL=$(mktemp -d)
export TEMPORAL
trap 'rm -rf "$TEMPORAL"' EXIT

# ---------- las redes: datos.mjs, con mide.mjs añadido al final ----------
REDES=$TEMPORAL/red
mkdir "$REDES"
cp ../../datos.mjs ../../cuerpo.wasm "$REDES"
cat mide.mjs >> "$REDES/datos.mjs"
cp ../../centro/run2/fin_fin.bin "$REDES/red.bin"
cat > "$REDES/RED.json" <<'J'
{"final": "red.bin", "cruz": "red.bin", "calla": "red.bin", "base": [[0, 0]],
 "curva": [], "curvaCruz": [], "posturas": []}
J
quienes=red,red_sin
n=0
for carpeta in ../../../../resultados/desde-cero/anda-*; do
  n=$((n + 1))
  cp "$carpeta/anda.bin" "$REDES/repetida_$n.bin"
  quienes+=,repetida_$n:repetida_$n.bin
done
(cd "$REDES" && node datos.mjs "$TEMPORAL/red.json" levanta "$quienes")

# ---------- las marchas ----------
# examina.sh monta el motor de cada una en una carpeta suya; aquí se le pide otro examen
examina() { # marcha y dónde deja lo medido
  SOLO=levanta DEJA="$TEMPORAL/$2.json" MAS="$AQUI/mide.mjs" bash ../marcha-18/examina.sh "$1"
}
for marcha in sana erguida completa volcada levanta relevo; do
  examina $marcha $marcha
done
AZAR=1 examina relevo relevo_con_azar # la mejor, con el mismo azar en los gestos que la red

# ---------- todo junto ----------
python3 - <<'P'
import json, os

MARCHAS = ("sana", "erguida", "completa", "volcada", "levanta", "relevo", "relevo_con_azar")


def lee(nombre):
    with open(f"{os.environ['TEMPORAL']}/{nombre}.json") as f:
        return json.load(f)


medidas = lee("red") | {"marcha_" + marcha: lee(marcha)["red"] for marcha in MARCHAS}
with open("medidas.json", "w") as f:
    json.dump(medidas, f)
for quien, medida in medidas.items():
    llega = [v >= 0.5 for v in medida["velocidad"]]
    de_pie = [parte >= 0.9 for parte in medida["de_pie"]]
    las_dos = [a and b for a, b in zip(llega, de_pie)]
    print(quien, "llegan a 0,5 m/s:", sum(llega), end=" ")
    print("de pie 9 de cada 10 instantes:", sum(de_pie), end=" ")
    print("las dos cosas:", sum(las_dos), "de", len(las_dos))
P
