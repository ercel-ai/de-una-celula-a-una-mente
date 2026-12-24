#!/usr/bin/env bash
# Compila el motor de la página, web.cpp, en cuerpo.wasm. Con clang 18.1.3 sale idéntico, byte a
# byte. Trabaja en la carpeta desde la que se lanza: así lo usan los controles, con una copia de las
# fuentes a la que le cambian algo.
clang++ --target=wasm32 -O3 -msimd128 -mbulk-memory -ffast-math -std=c++20 \
  -nostdlib -fno-exceptions -fno-rtti -fvisibility=hidden \
  -Iweb_inc -Wno-deprecated-enum-float-conversion \
  -DW=4 -DSUELTAS=0.f -DRUMBO0=0.f \
  -Wl,--no-entry -Wl,--export-dynamic -Wl,--allow-undefined -Wl,-z,stack-size=1048576 \
  web.cpp -o cuerpo.wasm
