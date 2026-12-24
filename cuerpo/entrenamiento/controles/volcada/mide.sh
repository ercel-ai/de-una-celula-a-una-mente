#!/bin/bash
# Quién se levanta si empieza volcada: la red, la red sin mensajes y las cuatro marchas de ../marcha-18. ./mide.sh → medidas.json (un minuto)
set -e
cd "$(dirname "$0")"; AQUI=$PWD; export T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
mkdir "$T/red"; cp ../../datos.mjs ../../cuerpo.wasm "$T/red"; cp ../../centro/run2/fin_fin.bin "$T/red/red.bin"
RED='{"final":"red.bin","cruz":"red.bin","calla":"red.bin","base":[[0,0]],"curva":[],"curvaCruz":[],"posturas":[]}'
echo "$RED" > "$T/red/RED.json"; cat mide.mjs >> "$T/red/datos.mjs"
(cd "$T/red"; node datos.mjs "$T/red.json" levanta red,red_sin)
# examina.sh monta el motor de cada marcha en una carpeta suya; aquí se le pide esa carpeta y otro examen
for N in sana erguida completa volcada; do SOLO=levanta DEJA="$T/$N.json" MAS="$AQUI/mide.mjs" bash ../marcha-18/examina.sh $N; done
python3 - <<'P'
import json, os
T = os.environ["T"]
r = json.load(open(f"{T}/red.json"))
for n in ("sana", "erguida", "completa", "volcada"): r["marcha_" + n] = json.load(open(f"{T}/{n}.json"))["red"]
json.dump(r, open("medidas.json", "w"))
for k, v in r.items():
    j = list(zip(v["velocidad"], v["de_pie"]))
    print(k, "llegan a 0,5 m/s:", sum(a >= .5 for a, _ in j), "de pie 9 de cada 10 instantes:", sum(b >= .9 for _, b in j), "las dos cosas:", sum(a >= .5 and b >= .9 for a, b in j), "de", len(j))
P
