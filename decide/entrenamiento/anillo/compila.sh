#!/bin/bash
# Compila el examen de la página con la presa perfecta suelta, para anillo.mjs.
#   bash compila.sh
# Deja anillo.wasm junto a este fichero.
cd "$(dirname "$0")"
OPCIONES="--target=wasm32 -O3 -msimd128 -mbulk-memory -ffast-math"
OPCIONES+=" -fno-builtin-memset -fno-builtin-memcpy -nostdlib"
OPCIONES+=" -fno-exceptions -fno-rtti -std=c++17 -fno-threadsafe-statics"
OPCIONES+=" -Wl,--no-entry -Wl,--export-memory -Wl,-z,stack-size=1048576 -Wl,--strip-all"
clang++ $OPCIONES anillo.cpp -o anillo.wasm
