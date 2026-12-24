#!/bin/bash
# Necesita ziglang 0.17.1 (pip install ziglang==0.17.1): con otra versión sale otro binario o no compila
# Compila las cuatro versiones que usa la página y las mete en wasm.js; con "todo", también las de prueba
cd "$(dirname "$0")"; mkdir -p sal; X="$X -DD=${ANCHO:-256} -DNL=${CAPAS:-6}"
uno(){ python3 -m ziglang cc -target wasm32-freestanding -std=c11 -O3 -fno-vectorize -fno-slp-vectorize -msimd128 -mbulk-memory $3 $X -DMODO=$1 -nostdlib -fno-math-errno -ffp-contract=off -mllvm -disable-lsr -Wl,--no-entry -Wl,--strip-all -Wl,-z,stack-size=65536 motor.c -o sal/$2.wasm || echo FALLA $2; }
rm -f sal/*.wasm; uno 2 relajado -mrelaxed-simd & uno 4 madd -mrelaxed-simd & uno 1 mul16 & uno 3 dot16 & [ -n "$1" ] && uno 0 float & wait
cp sal/mul16.wasm motor.wasm; ls -l sal/*.wasm | awk '{print $5,$9}'
b(){ base64 -w0 sal/$1.wasm; }
echo "const WASM_DIBUJO=\"$(b relajado),$(b madd),$(b dot16),$(b mul16)\";" > wasm.js; ls -l wasm.js | awk '{print $5,$9}'
