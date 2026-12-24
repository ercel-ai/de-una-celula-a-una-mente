#!/bin/bash
# Como ../cuentas/cuenta.sh, para el motor libre: multiplicaciones de la física por criatura y decisión según patas y centros. Uso: bash cuentas/cuenta.sh (desde libre/)
F="--target=wasm32 -O3 -msimd128 -mbulk-memory -ffast-math -std=c++20 -nostdlib -fno-exceptions -fno-rtti -Iweb_inc -DW=4 -DSUELTAS=0.f -DRUMBO0=0.f -DPATAS_=12 -DCENTROS_=6 -Wno-deprecated-enum-float-conversion -fvisibility=hidden"
clang++ $F -S -emit-llvm libre.cpp -o cuentas/web.ll
python3 - <<'P'
import re
s=open('cuentas/web.ll').read().split('\n');o=[];n=0
for l in s:
    o.append(l)
    m=re.search(r'= (?:tail )?(?:fmul|call [^@]*@llvm\.fmuladd\S*\()[^<f]*?(<4 x float>|float)',l) or re.search(r'= fmul [a-z ]*(<4 x float>|float)',l)
    if m and ' fmul ' in l:
        k=4 if '4 x' in m.group(1) else 1;n+=1
        o.append(f'  %cu{n}a = load i64, ptr @CUENTAS, align 8\n  %cu{n}b = add i64 %cu{n}a, {k}\n  store i64 %cu{n}b, ptr @CUENTAS, align 8')
i=next(i for i,l in enumerate(o) if l.startswith('target triple'))
o.insert(i+1,'@CUENTAS = global i64 0, align 8')
t='\n'.join(o)+'\ndefine double @cuentas() #999 {\n  %a = load i64, ptr @CUENTAS, align 8\n  store i64 0, ptr @CUENTAS, align 8\n  %b = uitofp i64 %a to double\n  ret double %b\n}\nattributes #999 = { "wasm-export-name"="cuentas" "target-features"="+simd128,+bulk-memory" }\n'
open('cuentas/web2.ll','w').write(t);print('multiplicaciones marcadas',n)
P
clang --target=wasm32 -O1 -nostdlib -Wno-override-module -Wl,--no-entry -Wl,--export-dynamic -Wl,--allow-undefined -Wl,--export=cuentas -Wl,-z,stack-size=1048576 cuentas/web2.ll -o cuentas/web.wasm && node cuentas/cuenta.mjs; rm -f cuentas/web.ll cuentas/web2.ll cuentas/web.wasm
