#!/bin/bash
# La prueba reservada: termina los comienzos con las tres redes y con las de Google, pasa el juez y el
# examen y mide la variedad. Los revisores van aparte (ver ORDENES.md). Se hace una sola vez, con la
# red ya cerrada.
#
#   prueba.sh [paso...]
#
# Pasos, en su orden: variedad, dibuja, google, elector, juez, examen, entre48 e intentos. Sin decir
# ninguno, todos. Deja lo suyo en la carpeta donde se lanza. Los dos últimos no son de las cinco
# condiciones. Con JUEZ=numpy, el juez que no necesita PyTorch.
#
# `google` necesita las redes de sketch-rnn en la carpeta de trabajo, y `elector` y `juez`, lo que
# dejan los de antes.
set -e
aqui=$(cd "$(dirname "$0")" && pwd)
primero=$aqui/../../primer-intento
sketch=$aqui/../../sketch-rnn/programas
dibujo=$(cd "$aqui/../../../dibujo" && pwd)
respaldo=$dibujo/fuente/datos/respaldo
export DATOS=${aqui%/programas} # para los programas de primer-intento

declare -A pesos=(
  [nueva]=${NUEVA:-$dibujo/pesos.js}
  [ahora]=$dibujo/registros/tercera-red/pesos.js
  [antes]=$dibujo/registros/segunda-red/pesos.js
)

# Lanza cuatro procesos a la vez; en la orden, % es el número de cada uno, de 0 a 3
en_cuatro() {
  local procesos=() proceso
  for parte in 0 1 2 3; do
    "${@//%/$parte}" &
    procesos+=($!)
  done
  for proceso in "${procesos[@]}"; do wait "$proceso"; done
}

variedad() {
  for red in antes ahora nueva; do
    en_cuatro node "$primero/programas/variedad.js" "${pesos[$red]}" % 4 v-$red-%.json
  done
}
dibuja() {
  for grupo in prueba flojas; do
    "$primero/programas/termina.sh" nueva "${pesos[nueva]}" $grupo
    "$primero/programas/termina.sh" ahora "${pesos[ahora]}" $grupo
    "$primero/programas/termina.sh" antes "${pesos[antes]}" $grupo solo
  done
}
google() { python3 "$primero/programas/contra_google.py" dibuja; }
elector() {
  python3 "$aqui/mismo_elector.py" prepara
  (cd elector && en_cuatro node "$sketch/quien_elige.js" % 4 qe%.json "${pesos[nueva]}")
  python3 "$aqui/mismo_elector.py" elige "${JUEZ:-pytorch}"
}
juez() { python3 "$aqui/juzga.py" junta --juez "${JUEZ:-pytorch}"; }
examen() {
  PESOS=${pesos[nueva]} en_cuatro node "$respaldo/examen.js" % 4
  python3 "$respaldo/junta.py" >junta.txt
  python3 "$primero/programas/examen.py" "$primero/examen"
}
entre48() {
  for red in antes ahora nueva; do
    en_cuatro node "$aqui/variedad48.js" "${pesos[$red]}" % 4 v48-$red-%.json
  done
  python3 "$aqui/distancias.py" junta
}
intentos() {
  en_cuatro node "$primero/programas/intentos.js" "${pesos[nueva]}" % 4 i-%.json
  python3 "$primero/programas/intentos.py" "${JUEZ:-pytorch}"
}

[ $# -gt 0 ] || set -- variedad dibuja google elector juez examen entre48 intentos
for paso; do
  echo "== $paso $(date -u +%H:%M:%S)"
  $paso
done
