#!/bin/bash
# La prueba reservada: termina los comienzos, pasa el juez y el examen y mide la variedad. Los votos
# van aparte (ver ORDENES.md). Se hace una sola vez, con la red ya cerrada.
#
#   prueba.sh [paso...]
#
# Pasos, en su orden: dibuja, google, juez, examen, variedad, intentos y descartados. Sin decir
# ninguno, todos. Deja lo suyo en la carpeta donde se lanza. Los dos últimos no son de la prueba: se
# midieron después, para la página.
#
# Con NUEVA y AHORA se le dan otras redes, y con JUEZ=numpy, el juez que no necesita PyTorch. `google`
# necesita las redes de sketch-rnn en la carpeta de trabajo, y `juez`, lo que deja `google`.
set -e
programas=$(cd "$(dirname "$0")" && pwd)
dibujo=$(cd "$programas/../../../dibujo" && pwd)
respaldo=$dibujo/fuente/datos/respaldo
nueva=${NUEVA:-$dibujo/registros/tercera-red/pesos.js}
ahora=${AHORA:-$dibujo/registros/segunda-red/pesos.js}

# Lanza cuatro procesos a la vez; en la orden, % es el número de cada uno, de 0 a 3
en_cuatro() {
  local procesos=() proceso
  for parte in 0 1 2 3; do
    "${@//%/$parte}" &
    procesos+=($!)
  done
  for proceso in "${procesos[@]}"; do wait "$proceso"; done
}

dibuja() {
  for grupo in prueba flojas; do
    "$programas/termina.sh" nueva "$nueva" $grupo
    "$programas/termina.sh" ahora "$ahora" $grupo
  done
}
google() { python3 "$programas/contra_google.py" dibuja; }
juez() { python3 "$programas/prueba.py" junta --juez "${JUEZ:-pytorch}"; }
examen() {
  PESOS=$nueva en_cuatro node "$respaldo/examen.js" % 4
  python3 "$respaldo/junta.py" >junta.txt
  python3 "$programas/examen.py"
}
variedad() {
  en_cuatro node "$programas/variedad.js" "$ahora" % 4 ahora-%.json
  en_cuatro node "$programas/variedad.js" "$nueva" % 4 nueva-%.json
  python3 "$programas/variedad.py" ahora nueva
}
intentos() {
  en_cuatro node "$programas/intentos.js" "$nueva" % 4 i-%.json
  python3 "$programas/intentos.py" "${JUEZ:-pytorch}"
}
descartados() {
  local dibujos=$dibujo/registros/examen/descartados/desc.bin
  PESOS=$nueva en_cuatro node "$respaldo/exdesc.js" % 4 "$dibujos" descartados-%.json
}

[ $# -gt 0 ] || set -- dibuja google juez examen variedad intentos descartados
for paso; do
  echo "== $paso $(date -u +%H:%M:%S)"
  $paso
done
