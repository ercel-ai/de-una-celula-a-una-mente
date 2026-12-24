#!/bin/bash
# Repite todas las medidas de la página con los pesos que dice RED.json, y escribe tabla.json,
# red.js y datos.js. Tarda unos 15 minutos con cuatro núcleos.
#   ./mide_todo.sh
# Vuelve a compilar el motor (cuerpo.wasm) y el del control (controles/ajeno.wasm). Lo medido lo
# deja en registros/medidas_nuevas/: d_*.json, lo de datos.mjs; montaje/*.json, lo de montaje.mjs.
# En la carpeta donde se trabaja, con motor/ y mon/, lo deja en esas dos.
cd "$(dirname "$0")"
aqui=$PWD
motor=.
[ -d motor ] && motor=motor
montajes=registros/medidas_nuevas/montaje
[ -d mon ] && montajes=mon
mkdir -p "$montajes"

# ---------- el motor, y lo que mide datos.mjs: cuatro partes a la vez ----------
cd "$motor"
bash compila.sh
bash controles/ajeno.sh
bash cuentas/cuenta.sh
medidas=.
[ -d registros/medidas_nuevas ] && medidas=registros/medidas_nuevas
for parte in examen controles corta suelos curva cruzadas posturas pasos; do
  node datos.mjs "$medidas/d_$parte.json" $parte > "$medidas/d_$parte.txt" &
  [ "$(jobs -r | wc -l)" -ge 4 ] && wait -n
done
bash centro/primera.sh "$medidas/d_primera.json" > /dev/null
wait

# ---------- cuánto tarda en rehacerse, sin las ayudas del programa y con ellas ----------
cd "$aqui"
monta() { # nombre y opciones de montaje.mjs
  local nombre=$1
  shift
  node montaje.mjs "$@" > "$montajes/$nombre.json"
}
las_tres() { # prueba, final del nombre y más opciones: entera, sin mensajes y con la red apagada
  local prueba=$1 final=$2
  shift 2
  monta "$prueba$final" prueba="$prueba" "$@" &
  monta "${prueba}_mudo$final" prueba="$prueba" mudo=1 "$@" &
  monta "${prueba}_off$final" prueba="$prueba" apaga=1 "$@" &
  wait
}
las_tres arma _sola ayuda=0
las_tres vuelta _sola ayuda=0
las_tres arma ""
las_tres vuelta ""
monta lejos prueba=vuelta lejos=1

python3 tabla.py && bash exp.sh && python3 genera_datos.py
