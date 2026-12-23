#!/bin/bash
# motor del navegador
B="--target=wasm32 -O3 -msimd128 -mbulk-memory -ffast-math -fno-builtin-memset -fno-builtin-memcpy -nostdlib -fno-exceptions -fno-rtti -std=c++17 -fno-threadsafe-statics -Wl,--no-entry -Wl,--export-memory -Wl,-z,stack-size=1048576 -Wl,--strip-all"
clang++ $B motor.cpp -o web/motor.wasm && clang++ $B examen_web.cpp -o web/examen.wasm && ls -la web/*.wasm
