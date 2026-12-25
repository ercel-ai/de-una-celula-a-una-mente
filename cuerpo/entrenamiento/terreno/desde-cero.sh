#!/usr/bin/env bash
# Repite la cadena de entrenamientos que llevó a la red del suelo roto: veintidós tandas seguidas,
# cada una desde los pesos que dejó la de antes. Empieza en ../libre/cadena/nueva.bin, la red que
# mueve los cuerpos de varios centros. Unas tres horas en cuatro núcleos. Qué se buscaba en cada
# tanda y qué salió, en registros/ORDENES.md.
#   ./desde-cero.sh [carpeta de salida]     si no se dice, nueva/
#   SEMILLA=2 HILOS=2 ./desde-cero.sh otra  con otro azar y otros hilos (de fábrica, 1 y 4)
#   DESDE=s12 ./desde-cero.sh ultima        solo desde esa tanda, con los pesos de aquel día, que
#                                           están en pesos/. Vale con las que se dicen allí
#   PRUEBA=1 ./desde-cero.sh prueba         solo para probar el guion: veinte rondas pequeñas por
#                                           tanda, unos minutos en total. La red no vale para nada
# Si se corta, se lanza otra vez igual, con la misma carpeta: se salta las tandas acabadas.
#
# En qué se diferencia, por fuerza, de lo que se hizo aquel día:
# - El entrenador fue cambiando y solo se guardó la última versión. Las primeras tandas practicaron
#   con otros suelos, otra escalera de durezas y un crítico que notaba menos. Aquí, todas con lo
#   último.
# - De la tanda G no se guardó la orden. Aquí lleva la de s4, que es la que la siguió.
# - La tanda o1 tenía ojos, que después se le taparon, y el programa que los movía no se guardó.
#   Aquí practica lo mismo sin ojos, con la orden de s4. Para partir de la de verdad, DESDE=s8.
# - Aquel día las tandas se pararon a mano. Aquí se paran solas, en la misma ronda.
# - Con varios hilos cambia el orden de las sumas. Sale otra red, no la misma.
# La cadena entera no se ha vuelto a pasar: no sabemos cómo andaría la red que saliera.
set -euo pipefail
cd "$(dirname "$0")"
export LC_ALL=C
carpeta=${1:-nueva}
saltando=${DESDE:-}
mkdir -p "$carpeta"
trap 'kill $(jobs -p) 2>/dev/null || true' EXIT # si se para el guion, también lo que haya lanzado

compila() { # patas, centros, programa
  clang++ -O3 -march=native -ffast-math -std=c++20 -pthread -DPATAS_="$1" -DCENTROS_="$2" \
    -DSUELTAS=.33f -DTOPE_SUELTA=.35f -Wno-everything entrena.cpp -o "$carpeta/$3"
}
compila 6 1 entrena
compila 10 4 entrena-varios # para t1, que aún practicaba con cuerpos de varios centros

# Las dos redes de las que se parte son de cuando el crítico notaba 16 cosas y no 25. Se le añaden
# las nueve con los pesos a cero, que es no hacerles caso
ensancha() { # la red, dónde se deja
  local hasta=$(((8692 + 64 * 32) * 4)) # lo que va delante de los pesos nuevos
  { head -c $hasta "$1" && head -c $((9 * 32 * 4)) /dev/zero && tail -c +$((hasta + 1)) "$1"; } >"$2"
}
ensancha ../libre/pub.bin "$carpeta/pub-lista.bin"
ensancha ../libre/cadena/nueva.bin "$carpeta/nueva-lista.bin"
# de la fórmula, lo que copió la red: el primero de los tres juegos de 45 números
cut -d ' ' -f 1-45 formulas/rg_61n.txt >"$carpeta/formula.txt"

decisiones() { tail -c 8 "$1" | od -An -t f8 | awk '{printf "%d", $1}'; } # las que lleva una red
llega() { # registro, ronda: a qué dureza llegaba
  awk -v ronda="$2" '$2 ~ /M$/ {va = $1} va == ronda && sub(/.*llega: /, "")' "$1"
}

# Cada tanda acaba dejando X-lista.bin, y de ahí sigue la siguiente. De los dos ficheros que escribe
# el entrenador se coge el mismo que aquel día: los últimos pesos (ult) o la media (med)
tanda() { # nombre, de cuál sigue, rondas, ult o med, opciones...
  local nombre=$1 sigue=$2 rondas=$3 cual=$4 programa=entrena lotes=128 dia=$1 hasta
  shift 4
  if [ -n "$saltando" ] && [ "$nombre" != "$saltando" ]; then
    [ ! -e "pesos/$nombre.bin" ] || cp "pesos/$nombre.bin" "$carpeta/$nombre-lista.bin"
    return
  fi
  saltando=
  [ -e "$carpeta/$nombre-lista.bin" ] && return
  if [ ! -e "$carpeta/$sigue-lista.bin" ]; then
    echo "para empezar en $nombre faltan los pesos de $sigue" >&2
    exit 1
  fi
  case $nombre in
    t1) programa=entrena-varios lotes=112 dia=t1_b ;;
    G) dia=abl_G ;;
    o1c) dia=o1 ;;
  esac
  if [ -n "${PRUEBA:-}" ]; then # el entrenador hace caso a la primera de dos opciones iguales
    rondas=20 lotes=16
    set -- -rotos 12 "$@"
  fi
  hasta=$(($(decisiones "$carpeta/$sigue-lista.bin") + rondas * lotes * 24 * 16))
  echo "== $nombre, hasta $hasta decisiones"
  "$carpeta/$programa" -h "${HILOS:-4}" -sem "${SEMILLA:-1}" -tics $((hasta - 1)) -lotes $lotes \
    "$@" -cur 6e7 -cur0 5e6 -rumbo 0 -ps 1.3 -i "$carpeta/$sigue-lista.bin" \
    -o "$carpeta/$nombre" >"$carpeta/$nombre.log" 2>&1 &
  if ! wait $!; then
    tail -3 "$carpeta/$nombre.log" >&2
    echo "la tanda $nombre no ha llegado al final: $carpeta/$nombre.log" >&2
    exit 1
  fi
  echo "   llega a  $(llega "$carpeta/$nombre.log" $rondas)"
  echo "   aquel día $(llega "registros/$dia.log" $rondas)"
  mv "$carpeta/${nombre}_$cual.bin" "$carpeta/$nombre-lista.bin"
  rm -f "$carpeta/${nombre}"_*.bin
}

# Hasta s9, Adam llevaba las memorias de siempre y no había vuelta atrás si se caía
antes=(-b1 .9 -b2 .999 -salva 0)

# 1. Todos los cuerpos y, por primera vez, suelo roto. En llano sigue mirando a la red de siempre
tanda t1 nueva 140 ult "${antes[@]}" -mb 16 -ep 2 -varios 22 -rotos 64 -rotosv 12 \
  -ent .001 -ls -1.5 -lsm -1.6 -suave .03 -kl .014 -lrmax .002 -lr .001 -arrastra .3 \
  -maestro "$carpeta/pub-lista.bin" -imi 8e6 -imax .15 -imin .15 -imiu .4 -imis 1.5 \
  -imem 8 -imemlejos 1

# 2. Solo cuerpos de un centro, y sobre todo suelo roto. Sin imitar a nadie
sola=("${antes[@]}" -varios 0 -rotos 100 -mb 8 -ent .001 -ls -1.5 -lsm -1.6 -suave .02
  -kl .014 -lrmax .0015 -lr .001 -arrastra .2)
tanda e1 t1 100 ult "${sola[@]}" -ep 3
tanda e2 e1 80 ult "${sola[@]}" -ep 3 -alza 4
tanda e3 e2 80 ult "${sola[@]}" -ep 3 -alza 4
tanda e4 e3 180 ult "${sola[@]}" -ep 3 -alza 4 -hoyo .8
tanda e5 e4 520 ult "${sola[@]}" -ep 1 -alza 4 -hoyo .8
tanda e7 e5 340 ult "${sola[@]}" -ep 1 -alza 4 -hoyo .8 -vmax 2
tanda e8 e7 280 ult "${sola[@]}" -ep 1 -alza 4 -hoyo .8 -vmax 2
tanda e9 e8 420 ult "${sola[@]}" -ep 1 -alza 4 -hoyo .8 -vmax 2
tanda f2 e9 260 ult "${sola[@]}" -ep 1 -alza 4 -hoyo .8 -vmax 2.2 -alto .42

# 3. Copia a la fórmula: en g2, en la mitad de los mundos mira cómo lleva ella el cuerpo; en g3 lo
#    lleva siempre la red
formula=(-maestror "$carpeta/formula.txt")
copia=("${antes[@]}" -varios 0 -rotos 120 -mb 32 -ep 1 -ent 0 -ls -1.6 -lsm -1.6 -suave 0
  -kl .014 -lrmax .0015 -lr .003 -vmax 2.2 "${formula[@]}" -imir 1e9 -imirmax 1 -corre .35)
tanda g2 f2 260 ult "${copia[@]}" -guia .5
tanda g3 g2 180 ult "${copia[@]}" -guia 0

# 4. La va soltando, y sigue sola
suelta=("${antes[@]}" -varios 0 -rotos 128 -mb 8 -ep 1 -ent .0005 -ls -1.7 -lsm -1.8 -kl .012
  -alza 2 -alto .42 -vmax 2.2 "${formula[@]}")
tanda g6 g3 700 ult "${suelta[@]}" -mbi 32 -suave .02 -lrmax .0015 -lr .003 -lr2 .0008 \
  -arrastra .2 -hoyo .8 -imir0 2e6 -imir 1e7 -imirmin .1
tanda g7 g6 740 ult "${suelta[@]}" -suave .01 -lrmax .0025 -lr .0015 \
  -arrastra .15 -hoyo 1.6 -imir0 0 -imir 1e9 -imirmax .02 -imirmin .02

# 5. Perdiendo patas, con el premio corregido: moverse cuesta la séptima parte y avanzar vale casi
#    el doble
perdiendo=(-varios 0 -rotos 128 -mb 8 -ep 1 -ent .0005 -ls -1.7 -lsm -1.8 -suave .01 -vmin .9
  -vmax 2.2 -valle .6 -coste .15 -avance 1.8 -arrastra .15 -alza 1 -alto .42 -hoyo .8)
s4=("${antes[@]}" "${perdiendo[@]}" -kl .012 -lrmax .0025 -lr .0015 -pierde .55)
tanda G g7 80 ult "${s4[@]}"
tanda s4 G 680 ult "${s4[@]}"
tanda o1c s4 900 ult "${s4[@]}"
tanda s8 o1c 180 med "${antes[@]}" "${perdiendo[@]}" -kl .012 -lrmax .0012 -lr .0008 \
  -pierde .65 -yasabe 1
tanda s9 s8 360 ult "${antes[@]}" "${perdiendo[@]}" -kl .012 -lrmax .0015 -lr .0008 \
  -pierde .75 -yasabe 1
tanda s10 s9 620 med "${perdiendo[@]}" -kl .007 -lrmax .0015 -lr .0005 \
  -pierde .75 -yasabe 1 -juntas .35

# 6. Con las grietas olvidadas, dos maestras: entera le enseña s4; con patas de menos, s10
imita=("${perdiendo[@]}" -mbi 32 -kl .007 -lrmax .003 -lr2 .001 -yasabe 1 -juntas .35 -salva .1
  -maestrog "$carpeta/s10-lista.bin" -maestroh "$carpeta/s4-lista.bin")
tanda s11 s10 560 med "${imita[@]}" -lr .002 -pierde .6 -mezcla 1 -imi 3e6 -imi0 2e6 -imin .25
tanda s12 s11 840 med "${imita[@]}" -lr .001 -pierde .7 -mezcla 2 -imi 1 -imi0 1 -imin .4

cat <<FIN
== La red está en $carpeta/s12-lista.bin. Para ver cuánto cruza, desde $PWD/examen y con cuerpos que
no son los del examen de verdad (semilla 900000):
  node examen.mjs salida.json 900000 192 red:$(realpath "$carpeta")/s12-lista.bin:.05:1.9 \\
    red:../pesos/s12.bin:.05:1.9 regla:ex_regla.txt -- 1,2,3,4 .4,.6 0,3
FIN
