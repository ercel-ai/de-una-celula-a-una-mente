#!/bin/bash
# Todas las medidas de montaje/, con 100 casos cada una. De un cuarto de hora a media hora con
# cuatro núcleos.
#   ./montajes.sh [cuántas a la vez]
set -e
cd "$(dirname "$0")"
mkdir -p montaje

# Cada línea, una medida: cómo se llama y con qué opciones de montaje.mjs. El final del nombre dice
# con qué programa se hace (ver abajo)
medidas() {
  local ciempies="prueba=arma ayuda=0 clase=largo limite=30"
  echo ciempies $ciempies despues=1
  echo ciempies-sin-mensajes $ciempies mudo=1
  echo ciempies-patas-apagadas $ciempies apaga=1
  echo ciempies-con-formula $ciempies
  echo ciempies-con-formula-y-azar $ciempies
  echo ciempies-uno-ve $ciempies despues=1 sigue=1
  echo ciempies-uno-ve-sin-mensajes $ciempies mudo=1
  cinco_patas cinco-patas patas-apagadas prueba=arma
  cinco_patas cinco-patas-arrancada pata-apagada prueba=vuelta
  echo cinco-patas-arrancada-se-va prueba=vuelta ayuda=0 lejos=1
  echo cinco-patas-arrancada-se-va-con-ayuda prueba=vuelta lejos=1
}
cinco_patas() { # nombre, cómo se llama la medida con la red de las patas apagada, y la prueba
  echo $1 $3 ayuda=0
  echo $1-con-ayuda $3
  echo $1-con-formula $3 ayuda=0
  echo $1-con-formula-y-azar $3 ayuda=0
  echo $1-sin-mensajes $3 ayuda=0 mudo=1
  echo $1-sin-mensajes-con-ayuda $3 mudo=1
  echo $1-$2 $3 ayuda=0 apaga=1
  echo $1-$2-con-ayuda $3 apaga=1
}

medidas | xargs -P "${1:-4}" -L 1 bash -c '
  nombre=$0
  case $nombre in
    *-con-formula) ./montaje-con-formula.sh "$@" ;;
    *-con-formula-y-azar) AZAR=1 ./montaje-con-formula.sh "$@" ;;
    *-uno-ve*) RED=cadena/nueva.bin node montaje.mjs "$@" ;;
    *) node montaje.mjs "$@" ;;
  esac > "montaje/$nombre.json"'
