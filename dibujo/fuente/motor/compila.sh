#!/usr/bin/env bash
# Compila las cuatro versiones del motor que usa la página y las mete en wasm.js.
#
#   ./compila.sh
#   ./compila.sh todo                      además, la de prueba, con decimales de 32 bits
#   ANCHO=192 CAPAS=6 ./compila.sh         para una red de otro tamaño (de fábrica, 256 y 6)
#
# Necesita ziglang 0.17.1 (pip install ziglang==0.17.1): con otra versión sale otro binario o no
# compila. En X caben más opciones de compilar.
cd "$(dirname "$0")"
mkdir -p sal
rm -f sal/*.wasm

OPCIONES="-target wasm32-freestanding -std=c11 -O3 -fno-vectorize -fno-slp-vectorize
  -msimd128 -mbulk-memory -nostdlib -fno-math-errno -ffp-contract=off -mllvm -disable-lsr
  -Wl,--no-entry -Wl,--strip-all -Wl,-z,stack-size=65536"

# version MODO NOMBRE [opciones de más]    MODO: cómo multiplica, ver motor.c
version() {
  python3 -m ziglang cc $OPCIONES "${@:3}" $X -DD="${ANCHO:-256}" -DNL="${CAPAS:-6}" \
    -DMODO="$1" motor.c -o "sal/$2.wasm" || echo "FALLA $2"
}
version 2 relajado -mrelaxed-simd &
version 4 madd -mrelaxed-simd &
version 1 mul16 &
version 3 dot16 &
if [ -n "$1" ]; then version 0 float & fi
wait
for v in relajado madd dot16 mul16; do
  [ -s "sal/$v.wasm" ] || { echo "falta sal/$v.wasm: wasm.js se queda como estaba" >&2; exit 1; }
done

cp sal/mul16.wasm motor.wasm
en_base64() { base64 -w0 "sal/$1.wasm"; }
printf 'const WASM_DIBUJO="%s,%s,%s,%s";\n' \
  "$(en_base64 relajado)" "$(en_base64 madd)" "$(en_base64 dot16)" "$(en_base64 mul16)" > wasm.js
ls -l sal/*.wasm wasm.js | awk '{print $5, $9}'
