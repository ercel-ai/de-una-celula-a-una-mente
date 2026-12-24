#!/bin/bash
# Cuántas multiplicaciones hace la física de este motor por criatura y decisión, según las patas y
# los centros que tenga. Se compila igual que el de la página y, junto a cada multiplicación, se
# apunta una más (cuatro si es de cuatro números a la vez). Como ../cuentas/cuenta.sh.
#   bash cuentas/cuenta.sh     deja las cifras en cuentas/cuenta.json
set -e
cd "$(dirname "$0")/.."
TEMPORAL=$(mktemp -d)
trap 'rm -rf "$TEMPORAL"' EXIT

clang++ --target=wasm32 -O3 -msimd128 -mbulk-memory -ffast-math -std=c++20 -nostdlib \
  -fno-exceptions -fno-rtti -fvisibility=hidden -Iweb_inc -Wno-deprecated-enum-float-conversion \
  -DW=4 -DSUELTAS=0.f -DRUMBO0=0.f -DPATAS_=12 -DCENTROS_=6 \
  -S -emit-llvm libre.cpp -o "$TEMPORAL/motor.ll"

# El código intermedio de clang, con un contador de más
python3 - "$TEMPORAL" <<'P'
import re, sys

SUMA = """  %cu{i}a = load i64, ptr @CUENTAS, align 8
  %cu{i}b = add i64 %cu{i}a, {cuantas}
  store i64 %cu{i}b, ptr @CUENTAS, align 8"""
# cuentas(): cuántas van desde la última vez que se le preguntó
CUENTAS = """
define double @cuentas() #999 {
  %a = load i64, ptr @CUENTAS, align 8
  store i64 0, ptr @CUENTAS, align 8
  %b = uitofp i64 %a to double
  ret double %b
}
attributes #999 = { "wasm-export-name"="cuentas" "target-features"="+simd128,+bulk-memory" }
"""

with open(f"{sys.argv[1]}/motor.ll") as f:
    lineas = f.read().split("\n")
sale, marcadas = [], 0
for linea in lineas:
    sale.append(linea)
    if linea.startswith("target triple"):
        sale.append("@CUENTAS = global i64 0, align 8")
    multiplica = re.search(r"= fmul [a-z ]*(<4 x float>|float)", linea)
    if multiplica:
        marcadas += 1
        sale.append(SUMA.format(i=marcadas, cuantas=4 if "4 x" in multiplica[1] else 1))
with open(f"{sys.argv[1]}/contado.ll", "w") as f:
    f.write("\n".join(sale) + CUENTAS)
print("multiplicaciones marcadas", marcadas)
P

clang --target=wasm32 -O1 -nostdlib -Wno-override-module \
  -Wl,--no-entry -Wl,--export-dynamic -Wl,--allow-undefined -Wl,--export=cuentas \
  -Wl,-z,stack-size=1048576 "$TEMPORAL/contado.ll" -o "$TEMPORAL/contado.wasm"
node cuentas/cuenta.mjs "$TEMPORAL/contado.wasm"
