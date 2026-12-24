#!/bin/bash
# Qué cambia si se cambia el motor. Tres pruebas, con los mismos cuerpos que raros.json; deja una medida de cada en variantes/.
#   ./variantes.sh [cuántos cuerpos] [semilla]      dos o tres minutos con cuatro núcleos
set -e
cd "$(dirname "$0")"; AQUI=$PWD; N=${1:-192}; SEM=${2:-20261224}; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; mkdir -p variantes
cambia() { # carpeta, archivo, lo que dice, lo que pasa a decir
  [ -d "$T/$1" ] || { mkdir "$T/$1"; cp -r ./*.h libre.cpp compila.sh web_inc "$T/$1"; }
  python3 - "$T/$1/$2" "$3" "$4" <<'P'
import sys
f, a, b = sys.argv[1:]
t = open(f).read()
assert t.count(a) == 1, a
open(f, "w").write(t.replace(a, b))
P
}
# La fórmula, con el mismo azar en los gestos que la red
cambia formula-con-azar libre.cpp 'marcha(m, MARCHA, relojM[l], mu);' 'marcha(m, MARCHA, relojM[l], mu);
      for (int j = 1; j < n; j++) for (int x = 0; x < 2; x++) for (int k = 0; k < W; k++) mu[j][x][k] += ruido[l] * m.z.n();'
# La luz, solo para el primer centro
cambia un-centro-la-ve mundo.h 'if (!c.t.niv[b]) return F(1);' 'if (!c.t.niv[b]) return F(b ? 0.f : 1.f);'
# Entre centros, a un tercio, como se oye a las patas
cambia centros-a-un-tercio red.h 'u[k] = s[t.pad[b]][k] * (unida[b] * NERVIO);' 'u[k] = s[t.pad[b]][k] * (unida[b] * (centro ? ENTRE : 1.f) * NERVIO);'
cambia centros-a-un-tercio red.h 'centro && t.niv[j] ?' 'centro ?'
mide() { (cd "$T/$1" && bash compila.sh); MOTOR="$T/$1/libre.wasm" QUIEN=$2 node mide.mjs "$3" "$N" "$SEM" "$AQUI/variantes/$1.json" > "$AQUI/variantes/$1.txt"; }
mide formula-con-azar manoConAzar cinco,reves,dosreves,colgada,lado,ciempies,largo,azar & A=$!
mide un-centro-la-ve con dos,tres,ciempies,largo & B=$!
mide centros-a-un-tercio con dos,tres,ciempies,largo,azar & C=$!
wait $A; wait $B; wait $C; tail -n +1 variantes/*.txt
