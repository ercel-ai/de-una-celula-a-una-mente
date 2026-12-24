#!/bin/bash
# Control: el motor en el que cada pieza oye la memoria de la misma pieza de otro cuerpo. Le llega
# la misma cantidad de señal, pero ajena.
#   bash controles/ajeno.sh     desde entrenamiento/
# Deja controles/ajeno.wasm, el que usa datos.mjs, y en controles/ajeno/ las fuentes ya cambiadas.
copia=controles/ajeno
mkdir -p $copia
cp *.h web.cpp $copia/
cp -r web_inc $copia/

python3 - $copia/red.h <<'P'
import sys

RITMOS = "  ritmos(p, a);"
ESCUCHA = "    escucha(b, L, {}, unida, u + SENT + MEM, u + SENT + 2 * MEM);"
# s es la memoria de las W criaturas del lote: a cada una le toca la de la siguiente
OTRA = """  static vf otra[PIEZAS][MEM];
  for (int b = 0; b < PIEZAS; b++)
    for (int k = 0; k < MEM; k++)
      for (int q = 0; q < W; q++) otra[b][k][q] = s[b][k][(q + 1) % W];
"""

fichero = sys.argv[1]
with open(fichero) as f:
    codigo = f.read()
for viejo, nuevo in [(ESCUCHA.format("s"), ESCUCHA.format("otra")), (RITMOS, OTRA + RITMOS)]:
    assert codigo.count(viejo) == 1, viejo
    codigo = codigo.replace(viejo, nuevo)
with open(fichero, "w") as f:
    f.write(codigo)
P
(cd $copia && bash ../../compila.sh && cp cuerpo.wasm ../ajeno.wasm)
