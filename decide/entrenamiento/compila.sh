#!/bin/bash
# Compila el motor del navegador y el examen que se repite en la página.
#   bash compila.sh
# Deja motor.wasm y examen.wasm en web/, junto a este fichero.
cd "$(dirname "$0")" && mkdir -p web
OPCIONES="--target=wasm32 -O3 -msimd128 -mbulk-memory -ffast-math"
OPCIONES+=" -fno-builtin-memset -fno-builtin-memcpy -nostdlib"
OPCIONES+=" -fno-exceptions -fno-rtti -std=c++17 -fno-threadsafe-statics"
OPCIONES+=" -Wl,--no-entry -Wl,--export-memory -Wl,-z,stack-size=1048576 -Wl,--strip-all"
clang++ $OPCIONES motor.cpp -o web/motor.wasm &&
  clang++ $OPCIONES examen_web.cpp -o web/examen.wasm &&
  ls -la web/*.wasm
