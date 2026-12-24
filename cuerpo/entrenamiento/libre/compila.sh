#!/bin/bash
# Compila el motor. Con clang 18.1.3 los tres salen idénticos, byte a byte.
#   bash compila.sh [libre] [antes] [formula]      sin decir cuáles, los tres
# libre.wasm: el de la página.
# antes.wasm: con SIN_SENAL, a ningún centro se le dice si ve la luz ni cuántos toca. Es el motor
#   con el que se midió la red de la página sola (mide.mjs, controles.mjs, montaje.mjs).
# formula-con-azar.wasm: con MANO_CON_AZAR, la marcha escrita a mano (mano.h) lleva en los gestos el
#   mismo azar que la red: 0,15.
set -e
cd "$(dirname "$0")"

OPCIONES="--target=wasm32 -O3 -msimd128 -mbulk-memory -ffast-math -std=c++20 -nostdlib
  -fno-exceptions -fno-rtti -fvisibility=hidden -Iweb_inc -Wno-deprecated-enum-float-conversion
  -DW=4 -DSUELTAS=0.f -DRUMBO0=0.f -DPATAS_=12 -DCENTROS_=6
  -Wl,--no-entry -Wl,--export-dynamic -Wl,--allow-undefined -Wl,-z,stack-size=1048576"

# El enlazador apunta dentro del .wasm el nombre con el que lo escribe. Para que salgan idénticos a
# los que se midieron, se escriben con el nombre de entonces y luego se les pone el suyo.
compila() { # archivo, nombre de entonces, opciones de más
  clang++ $OPCIONES "${@:3}" libre.cpp -o "$2"
  chmod 644 "$2"
  [ "$1" = "$2" ] || mv "$2" "$1"
}

for motor in ${@:-libre antes formula}; do
  case $motor in
    libre) compila libre.wasm libre.wasm ;;
    antes) compila antes.wasm libre_antes.wasm -DSIN_SENAL ;;
    formula) compila formula-con-azar.wasm control_MANO_CON_AZAR.wasm -DMANO_CON_AZAR ;;
    *) echo "compila.sh: no hay un motor «$motor»" >&2; exit 1 ;;
  esac
done
