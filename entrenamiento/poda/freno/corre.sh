#!/usr/bin/env bash
# Mueve el 6.204 y los demás sesgos, y mide cómo salen las letras. Tardó hora y cuarto, con otros
# programas ocupando los cuatro núcleos.
#
#   poda/freno/corre.sh CARPETA
#
# Deja en CARPETA lo mismo que hay guardado aquí:
#   valores.csv.gz        el 6.204 a 20 valores: cada letra, a los 100 y a los 700 pasos
#   corte.csv.gz          lo mismo de −0,45 a −0,25, de centésima en centésima, a los 100
#   sesgos.csv.gz         los 128 sesgos, movidos uno a uno: la media de cada forma
#   sesgos-ercl.csv.gz    lo mismo con la e, la r, la c y la l, y las cantidades de umbrales.mjs
#   otras-redes.csv.gz    el freno de la página y el de otras cuatro redes, movidos igual
#   moldes.csv            las medidas del grosor, probadas con los moldes engordados y adelgazados
#
# Lo guardado se compiló para un Cascade Lake. En otro procesador, -march=native redondea de otra
# manera y algún caso se separa. Con MAQUINA=cascadelake delante salen las mismas cifras, si el
# procesador entiende esas instrucciones.
set -euo pipefail

if [ $# -ne 1 ]; then
  echo "uso: $0 CARPETA" >&2
  exit 1
fi
mkdir -p "$1"
salida=$(cd "$1" && pwd)
cd "$(dirname "${BASH_SOURCE[0]}")"
red=../../nuevared/junta/con.bin # la de la página

programas=$(mktemp -d)
trap 'rm -rf "$programas"' EXIT
g++ -O3 "-march=${MAQUINA:-native}" -ffast-math -fno-finite-math-only -fopenmp \
  valores.cpp -o "$programas/valores"

# mide NOMBRE RED [opciones]
mide() {
  local nombre=$1 pesos=$2
  shift 2
  echo "$nombre, $(date -u +%H:%M:%S)"
  "$programas/valores" "$pesos" "$salida/$nombre.csv" "$@"
}

mide moldes $red --moldes
mide valores $red --pasos 100,700 \
  --valores -3,-2.5,-2,-1.75,-1.5,-1.25,-1.1,-1,suyo,-.8,-.7,-.6,-.5,-.45,-.4,-.35,-.3,-.2,-.1,0
mide corte $red --valores "$(LC_ALL=C seq -s, -.45 .01 -.25)"
mide sesgos $red --numeros 6144-6271 --sumados --medias --veces 8 \
  --valores -2.1,-1.1,-.5,-.3,-.15,suyo,.15,.3,.5,1.1,2.1
mide sesgos-ercl $red --numeros 6144-6271 --sumados --medias --formas ercl --veces 32 \
  --valores -2.5,-1.1,-.36,suyo,.29,.49,1

# el freno de cada red, contado como en ../frenos.json, y su número: los sesgos empiezan en el 6144
{
  echo "red,numero,forma,valor,paso,celulas,tenues,parecido,silueta,largo,grosor,trozos,borde,parecido_borde,en_blanco"
  mide_freno() {
    mide "$1" "$2" --numeros $((6144 + $3 - 1)) --sumados --medias --formas comunes \
      --valores -2.1,-1.1,-.6,-.3,-.15,suyo,.1,.2,.3,.4,.5,.6,.9 >&2
    tail -n +2 "$salida/$1.csv" | sed "s/^/$1,/"
    rm "$salida/$1.csv"
  }
  mide_freno pagina $red 60
  mide_freno desde-cero-1 ../../../resultados/desde-cero/escribe-1/pesos.bin 93
  mide_freno desde-cero-2 ../../../resultados/desde-cero/escribe-2/pesos.bin 49
  mide_freno solo-crecer ../../nuevared/junta/sin.bin 60
  mide_freno sin-averias ../../memoria-sin-averias-30000.bin 60
} >"$salida/otras-redes.csv"

for nombre in valores corte sesgos sesgos-ercl otras-redes; do
  gzip -nf "$salida/$nombre.csv"
done
date -u +%H:%M:%S
