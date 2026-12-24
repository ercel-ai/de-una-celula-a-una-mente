#!/usr/bin/env bash
# Repite los cuatro exámenes de las letras de la marca y las cuatro medidas de su símbolo: las dos
# redes, durmiéndose y sin dormirse. Con cuatro núcleos son unos diez minutos, casi todos sin
# dormirse.
#
#   sueno/examina.sh CARPETA [veces=64]
#
# Deja en CARPETA lo mismo que hay publicado, que salió con 64 veces:
#   con_duerme, con_despierta, sin_duerme y sin_despierta, en .csv     (sueno/oficial/)
#   con, con_despiertas, sin y sin_despiertas, en .json, y mide.log    (nuevared/placas/)
# «con» es la red de la página y «sin», la que solo practicó crecer.
#
# Lo publicado se compiló para un Sapphire Rapids. En otro procesador, -march=native redondea de
# otra manera y las letras se van separando pasados unos cientos de pasos. Con
# MAQUINA=sapphirerapids delante salen las mismas cifras, si el procesador entiende esas
# instrucciones.
set -euo pipefail

if [ $# -lt 1 ]; then
  echo "uso: $0 CARPETA [veces=64]" >&2
  exit 1
fi
mkdir -p "$1"
salida=$(cd "$1" && pwd)
veces=${2:-64}
raiz=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)

programas=$(mktemp -d)
trap 'rm -rf "$programas"' EXIT
optimiza=(-O3 "-march=${MAQUINA:-native}" -ffast-math -fopenmp)
g++ "${optimiza[@]}" -fno-finite-math-only "$raiz/examen/examen.cpp" -o "$programas/examen"
g++ "${optimiza[@]}" "$raiz/placas/mide_placas.cpp" -o "$programas/mide_placas"

# examina RED NOMBRE [opciones]: un examen de las letras. Se corre desde la carpeta de las redes
# para que la cabecera del .csv diga lo mismo que la publicada.
examina() {
  local red=$1 nombre=$2
  shift 2
  (cd "$raiz/nuevared/junta" &&
    "$programas/examen" "$red.bin" "$veces" "$salida/$nombre.csv" AB 1 \
      --datos .. --usadas ../../peso.bin "$@")
}

# mide RED NOMBRE [opciones]: el símbolo, en nueve placas.
mide() {
  local red=$1 nombre=$2
  shift 2
  (cd "$raiz/nuevared/placas" &&
    "$programas/mide_placas" "$red.bin" "$veces" 1 "$salida/$nombre.json" "$@")
}

duerme=(--vigilia 90 --salto .3 --desgaste 1)
# Las placas sin dormirse se midieron con un reloj que no se acaba, como en el examen de la página,
# y las letras, sin reloj. No da lo mismo: con reloj, en el primer paso solo calcula la semilla.
sin_fin=(--vigilia 16000 --desgaste 0)

examina con con_duerme "${duerme[@]}"
examina con con_despierta
examina sin sin_duerme "${duerme[@]}"
examina sin sin_despierta

{
  mide con con "${duerme[@]}"
  mide con con_despiertas "${sin_fin[@]}"
  mide sin sin "${duerme[@]}"
  mide sin sin_despiertas "${sin_fin[@]}"
} > "$salida/mide.log"
