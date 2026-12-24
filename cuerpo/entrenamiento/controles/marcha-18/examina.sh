#!/bin/bash
# Pasa a una marcha escrita a mano el mismo examen que a la red: el mismo motor, los mismos cuerpos y el mismo datos.mjs.
# Solo se cambia quién manda en los músculos. ./examina.sh erguida → erguida.json (minuto y medio)
#   AZAR=1 ./examina.sh relevo → relevo-con-azar.json, con el mismo azar en los gestos que la red
set -e
cd "$(dirname "$0")"; AQUI=$PWD; N=$1; SAL=$N; [ "${AZAR:-0}" = 0 ] || SAL+=-con-azar; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
cp ../../*.h ../../web.cpp ../../compila.sh ../../datos.mjs marcha.h "$N.h" "$T"; cp -r ../../web_inc "$T"; cd "$T"
python3 - "$N" "$SAL" <<'P'
import re, sys
def cambia(t, a, b):
    t, n = re.subn(a, lambda m: b, t)
    assert n == 1, a
    return t
t = open("web.cpp").read()
t = cambia(t, r'#include "mundo\.h"\n', f'#include "mundo.h"\n#include "marcha.h"\n#include "{sys.argv[1]}.h"\n')
t = cambia(t, r"static double hechas = ?0;|static double hechas=0;", "static double hechas = 0; static int reloj[MAXLOTE];")
t = cambia(t, r"Mundo ?& ?m = ?M\[lote\];", "Mundo &m = M[lote]; reloj[lote] = 0;")
t = cambia(t, r"piensa\(red, ?c\.L, ?m\.obs, ?c\.att, ?m\.s, ?s1, ?mu, ?z\);", "piensa(red, c.L, m.obs, c.att, m.s, s1, mu, z); marcha(m, MARCHA, reloj[l]++ * DT, mu);")
open("web.cpp", "w").write(t)
t = open("datos.mjs").read()
if "-con-azar" not in sys.argv[2]:  # a la marcha el azar en los gestos le estorba
    t = cambia(t, r"AZ ?= ?0?\.15, ?AZC ?= ?0?\.165|AZ = 0\.15,\s*AZC = 0\.165", "AZ = 0, AZC = 0")
open("datos.mjs", "w").write(t)
P
bash compila.sh
# la red se calcula igual, pero nadie le hace caso
cp "$AQUI/../../centro/run2/fin_fin.bin" red.bin
echo '{"final":"red.bin","cruz":"red.bin","calla":"red.bin","base":[[0,0]],"curva":[],"curvaCruz":[],"posturas":[]}' > RED.json
if [ -n "$SOLO" ]; then cat "$MAS" >> datos.mjs; node datos.mjs "$DEJA" "$SOLO"; exit; fi  # lo usa ../volcada/mide.sh
node datos.mjs a.json examen > /dev/null; node datos.mjs b.json suelos > /dev/null
python3 - "$AQUI/$SAL.json" <<'P'
import json, sys
r = {**json.load(open("a.json")), **json.load(open("b.json"))}
for k in ("sorteados_sin", "sorteados_seco", "sorteados_cruz2", "sorteados_cruz2seco"): r.pop(k)  # sin mensajes, sin azar y con otra red: aquí no cambian nada
json.dump(r, open(sys.argv[1], "w"), ensure_ascii=False)
for k, v in r.items(): print(k, v["media"], v["parados"])
P
