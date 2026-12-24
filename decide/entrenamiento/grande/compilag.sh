#!/bin/bash
# Compila el motor de los mundos grandes para el navegador.
#   bash compilag.sh
# Deja webg.wasm junto a este fichero; exportag.py lo mete en decide-grande.js.
cd "$(dirname "$0")"
OPCIONES="--target=wasm32 -O3 -msimd128 -mbulk-memory -ffast-math"
OPCIONES+=" -fno-builtin-memset -fno-builtin-memcpy -nostdlib"
OPCIONES+=" -fno-exceptions -fno-rtti -std=c++20 -fno-threadsafe-statics"
# Los constructores se exportan para llamarlos una vez: si no, se repiten en cada llamada y borran
# los ajustes del árbol
OPCIONES+=" -Wl,--no-entry -Wl,--export=__wasm_call_ctors"
OPCIONES+=" -Wl,--export-memory -Wl,-z,stack-size=1048576 -Wl,--strip-all"
clang++ $OPCIONES webg.cpp -o webg.wasm &&
  ls -la webg.wasm
