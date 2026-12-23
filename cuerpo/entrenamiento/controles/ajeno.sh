#!/bin/bash
# Control: cada pieza oye la memoria de la misma pieza de OTRO cuerpo. La misma cantidad de señal, pero ajena.
# Uso: bash controles/ajeno.sh (desde entrenamiento/) → controles/ajeno.wasm
D=controles/ajeno; mkdir -p $D; cp *.h web.cpp $D/; cp -r web_inc $D/
python3 - <<'P'
f='controles/ajeno/red.h';r=open(f).read()
a='    escucha(b, L, s, unida, u + SENT + MEM, u + SENT + 2 * MEM);';assert r.count(a)==1
r=r.replace(a,'    escucha(b, L, otra, unida, u + SENT + MEM, u + SENT + 2 * MEM);')
a='  ritmos(p, a);';assert r.count(a)==1
r=r.replace(a,'  static vf otra[NB][MEM]; for(int b=0;b<NB;b++)for(int k=0;k<MEM;k++)for(int q=0;q<W;q++)otra[b][k][q]=s[b][k][(q+1)%W];\n'+a)
open(f,'w').write(r)
P
(cd $D && bash ../../compila.sh && cp cuerpo.wasm ../ajeno.wasm)
