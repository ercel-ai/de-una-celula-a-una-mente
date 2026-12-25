#!/usr/bin/env bash
# Compila el motor de la página, web.cpp. Con clang 18.1.3 sale idéntico, byte a byte. Trabaja en la
# carpeta desde la que se lanza: así lo usan los controles, con una copia de las fuentes a la que le
# cambian algo.
#   compila.sh           cuerpo.wasm, el de la página hasta la versión 34: con él se midió todo lo de
#                        esta carpeta
#   compila.sh terreno   cuerpo-terreno.wasm, el de la página de ahora: admite suelos rotos
#                        (terreno/terreno.h)
opciones=
sale=cuerpo.wasm
if [ "$1" = terreno ]; then
  # el enlazador apunta dentro del .wasm el nombre con el que lo escribe, y tiene que ser cuerpo.wasm
  aparte=$(mktemp -d)
  trap 'rm -rf "$aparte"' EXIT
  opciones=-DCON_TERRENO
  sale=$aparte/cuerpo.wasm
fi
clang++ --target=wasm32 -O3 -msimd128 -mbulk-memory -ffast-math -std=c++20 \
  -nostdlib -fno-exceptions -fno-rtti -fvisibility=hidden \
  -Iweb_inc -Wno-deprecated-enum-float-conversion \
  -DW=4 -DSUELTAS=0.f -DRUMBO0=0.f $opciones \
  -Wl,--no-entry -Wl,--export-dynamic -Wl,--allow-undefined -Wl,-z,stack-size=1048576 \
  web.cpp -o "$sale" || exit 1
if [ "$1" = terreno ]; then
  mv "$sale" cuerpo-terreno.wasm
fi
