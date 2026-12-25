#!/usr/bin/env bash
# Mide las cuatro series de heridas seguidas, con la red de la página. Tardó hora y cuarto, con otros
# programas ocupando los cuatro núcleos.
#
#   sueno/seguidas/corre.sh CARPETA [veces=64]
#
# Deja en CARPETA lo mismo que hay guardado aquí, que salió con 64 veces:
#   siempre.csv.gz        la herida del examen, una cada 200 pasos
#   pincel.csv.gz         lo que borra un toque en la página, en los mismos sitios
#   sin-dormirse.csv.gz   la del examen, sin la regla de dormirse
#   mas-tiempo.csv.gz     la del examen, una cada 800 pasos
#
# Lo guardado se compiló para un Cascade Lake. En otro procesador, -march=native redondea de otra
# manera y las letras se separan; las medias casi no cambian. Con MAQUINA=cascadelake delante salen
# las mismas cifras, si el procesador entiende esas instrucciones.
set -euo pipefail

if [ $# -lt 1 ]; then
  echo "uso: $0 CARPETA [veces=64]" >&2
  exit 1
fi
mkdir -p "$1"
salida=$(cd "$1" && pwd)
veces=${2:-64}
cd "$(dirname "${BASH_SOURCE[0]}")"

programas=$(mktemp -d)
trap 'rm -rf "$programas"' EXIT
g++ -O3 "-march=${MAQUINA:-native}" -ffast-math -fno-finite-math-only -fopenmp \
  seguidas.cpp -o "$programas/seguidas"

# mide NOMBRE [opciones]
mide() {
  local nombre=$1
  shift
  echo "$nombre"
  "$programas/seguidas" ../../nuevared/junta/con.bin "$veces" "$salida/$nombre.csv" "$@"
  gzip -nf "$salida/$nombre.csv"
}

duerme=(--vigilia 90 --salto .3)
mide siempre "${duerme[@]}"
mide pincel --herida pincel "${duerme[@]}"
mide sin-dormirse
mide mas-tiempo --cada 800 "${duerme[@]}"
