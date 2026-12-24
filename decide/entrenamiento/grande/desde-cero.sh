#!/usr/bin/env bash
# Entrena la red del mundo grande desde números al azar, en cinco tandas seguidas: b, c, d, f y g.
# Unas cuatro horas en cuatro núcleos. Las de la red de la obra, en registros/ORDENES.md.
#   ./desde-cero.sh [carpeta de salida]
#   SEMILLA=2 ./desde-cero.sh otra                con otro azar
#   MINUTOS=0.2 ./desde-cero.sh prueba            solo para probar el guion: lo mínimo de cada tanda,
#                                                 de uno a dos minutos (diez en total con un hilo)
#   MINUTOS=12,19,12,45,30 ./desde-cero.sh media  los minutos de cada una, por orden
#   OMP_NUM_THREADS=2 ./desde-cero.sh             con dos hilos
#   POR_PASOS=1 ./desde-cero.sh                   los mismos pasos que aquel día, tarde lo que
#                                                 tarde. El reloj del entrenador va con los pasos:
#                                                 los que se dieron entonces en un minuto
# Si se corta, se lanza otra vez igual, con la misma carpeta. Se salta las tandas acabadas; f y g,
# las largas, siguen desde lo último que guardaron, que es cada dos minutos. Las demás empiezan de
# nuevo, porque sus mundos crecen según lo que caza la red y eso no se guarda.
#
# En qué se diferencia, por fuerza, de lo que se hizo aquel día:
# - Las tandas b, c y d se pararon a mano, y la siguiente siguió de lo último que habían guardado.
#   Aquí se cortan solas en ese minuto, que está sacado de los pasos que llevan los ficheros de
#   pesos/ y de los registros.
# - El programa de c no se guardó tal cual: se rehízo de una copia de aquel día.
# - La semilla de b fue la hora. Aquí es fija. Las demás son las de entonces.
# - Mientras entrenaba, la máquina hacía otras cosas. En los mismos minutos se dan más o menos
#   pasos según lo rápida y lo ocupada que esté: tras cada tanda se dice cuántos y cuántos fueron.
#   Con POR_PASOS se igualan.
# - Con varios hilos cambia el orden de las sumas. Sale otra red, no la misma.
set -euo pipefail
cd "$(dirname "$0")"
export LC_ALL=C
carpeta=${1:-nueva}
aquel_dia=(24.2 38.6 24.2 90 60)
IFS=, read -ra minutos <<<"${MINUTOS:-$(IFS=,; echo "${aquel_dia[*]}")}"
if [ ${#minutos[@]} -eq 1 ]; then
  for i in 1 2 3 4; do minutos[i]=${minutos[0]}; done
elif [ ${#minutos[@]} -ne 5 ]; then
  echo "MINUTOS: un número para todas las tandas, o cinco separados por comas" >&2
  exit 1
fi
otra=$((1000 * (${SEMILLA:-1} - 1))) # lo que se suma a las semillas de aquel día
mkdir -p "$carpeta"
trap 'kill $(jobs -p) 2>/dev/null || true' EXIT # si se para el guion, también lo que haya lanzado

compila() { g++ -O3 -march=native -ffast-math -fno-finite-math-only -fopenmp -std=c++20 "$1" -o "$carpeta/$2"; }
# los programas de b y c no tienen PASOS_POR_MINUTO: se les pone al compilarlos
compila_anterior() { # tanda
  local fuente=registros/versiones/$1/entrenag.cpp
  if [ -n "${POR_PASOS:-}" ]; then
    local hora='chrono::duration<double>(chrono::steady_clock::now() - t0).count()'
    grep -qF "return $hora;" "$fuente"
    fuente=$carpeta/entrena-$1.cpp
    sed "s/return ${hora//./\\.};/return 60 * it \/ env(\"PASOS_POR_MINUTO\", 1);/" \
      "registros/versiones/$1/entrenag.cpp" >"$fuente"
  fi
  g++ -O3 -march=native -ffast-math -fno-finite-math-only -fopenmp -std=c++20 -I "registros/versiones/$1" "$fuente" \
    -o "$carpeta/entrena-$1"
}
# los que se dieron aquel día en un minuto
por_minuto() { # pasos, minutos
  [ -z "${POR_PASOS:-}" ] || echo "PASOS_POR_MINUTO=$(awk "BEGIN {print $1 / $2}")"
}
# b y c se entrenaron con programas anteriores; en el de b, la red no tenía las 32 medidas del
# conjunto
compila_anterior b
compila_anterior c
compila entrenag.cpp entrenag
compila injerta.cpp injerta

# Cada tanda acaba dejando X-lista.bin, y de ahí sigue la siguiente
pasos() { tail -c 32 "$1" | od -An -t d8 -N 8 | tr -d ' '; }
acaba() { # tanda, fichero, pasos de aquel día
  mv "$2" "$carpeta/$1-lista.bin"
  echo "   $(pasos "$carpeta/$1-lista.bin") pasos. Aquel día, $3"
}
no_ha_salido() { # tanda
  tail -3 "$carpeta/$1.log" >&2
  echo "la tanda $1 no ha llegado al final: $carpeta/$1.log" >&2
  exit 1
}

# b, c y d. El ritmo de aprendizaje va bajando como si fueran a durar 100, 90 y 110 minutos, y se
# cortan antes, al hacer la foto de su minuto. La foto es la media móvil de la red, que es lo único
# que coge la siguiente
cortada() { # tanda, minuto del corte, el de aquel día, minutos previstos, pasos, entorno, programa...
  local tanda=$1 corte=$2 previstos foto
  [ -e "$carpeta/$tanda-lista.bin" ] && return
  # si se piden otros minutos, los previstos cambian en proporción. Al menos diez más que el
  # corte: los programas de b y c se paran al cumplirlos, aunque aún no hayan aprendido nada
  previstos=$(awk "BEGIN {m = $4 * $2 / $3; print (m > $2 + 10 ? m : $2 + 10)}")
  echo "== $tanda, $corte minutos de $previstos"
  rm -f "$carpeta/$tanda"-[0-9]*.bin
  env $6 $(por_minuto "$5" "$3") FOTOS="$carpeta/$tanda" CADA="$corte" \
    "$carpeta/$7" "$carpeta/$tanda.bin" "$previstos" "${@:8}" >"$carpeta/$tanda.log" 2>&1 &
  while true; do
    foto=$(compgen -G "$carpeta/$tanda-[0-9]*.bin" | head -1) && break
    kill -0 $! 2>/dev/null || no_ha_salido "$tanda"
    sleep 1
  done
  kill $! 2>/dev/null || true
  wait $! || true
  acaba "$tanda" "$foto" "$5"
}

# f y g, enteras. Si se cortaron, el minuto por el que iban sale del registro
entera() { # tanda, minutos, los de aquel día, pasos al acabar, al empezar, entorno, entrada, ritmo
  local tanda=$1 minutos=$2 entorno=$6 entrada=$7 hechos=0 pasos salida por_minuto
  [ -e "$carpeta/$tanda-lista.bin" ] && return
  por_minuto=$(por_minuto "($4 - $5)" "$3")
  if [ -e "$carpeta/$tanda.bin" ]; then
    [[ $entorno == *CERO=1* ]] && salida=0 || salida=$(pasos "$entrada")
    entrada=$carpeta/$tanda.bin
    entorno=${entorno/CERO=1/} # sigue con sus pasos y sus momentos
    pasos=$(pasos "$entrada")
    hechos=$(awk "\$2 == \"paso\" && \$3 <= $pasos {m = \$1 + 0} END {print m + 0}" \
      "$carpeta/$tanda.log")
    [ -z "$por_minuto" ] || hechos=$(awk "BEGIN {print ($pasos - $salida) / ${por_minuto#*=}}")
  fi
  echo "== $tanda, del minuto $hechos al $minutos"
  env $entorno $por_minuto DESDE="$hechos" \
    "$carpeta/entrenag" "$carpeta/$tanda.bin" "$minutos" "$entrada" 48 "$8" >>"$carpeta/$tanda.log" 2>&1 &
  wait $! || no_ha_salido "$tanda"
  acaba "$tanda" "$carpeta/$tanda.bin" "$4"
}

cortada b "${minutos[0]}" 24.2 100 12300 "SEMILLA=$((1 + otra))" entrena-b - 128 2e-3
"$carpeta/injerta" "$carpeta/b-lista.bin" "$carpeta/c0.bin" >/dev/null
cortada c "${minutos[1]}" 38.6 90 16600 "CERO=1 TAM=150,250,320 SEMILLA=$((31 + otra))" \
  entrena-c "$carpeta/c0.bin" 48 1.5e-3
cortada d "${minutos[2]}" 24.2 110 13520 "CERO=1 TAM=430,570,730 SEMILLA=$((41 + otra))" \
  entrenag "$carpeta/c-lista.bin" 48 1.5e-3
entera f "${minutos[3]}" 90 40600 0 "CERO=1 SOLOK=6 SEMILLA=$((51 + otra))" \
  "$carpeta/d-lista.bin" 1.2e-3
# g sigue contando los pasos de f
entera g "${minutos[4]}" 60 71440 40600 "SOLOK=6 AMIN=420 AMAX=600 SEMILLA=$((77 + otra))" \
  "$carpeta/f-lista.bin" 1.0e-3

# De lo que guarda g (la media, la red, los dos momentos y las cuentas), la media y las cuentas
una=$((($(stat -c %s "$carpeta/g-lista.bin") - 32) / 4))
{ head -c "$una" "$carpeta/g-lista.bin" && tail -c 32 "$carpeta/g-lista.bin"; } \
  >"$carpeta/final.bin"
python3 cuantiza.py "$carpeta/final.bin" "$carpeta/final-pagina.bin"
cat <<FIN
== La red está en $carpeta/final-pagina.bin, con los números ya redondeados.
Se examina, en unas dos horas con cuatro núcleos, desde $PWD:
  bash examen.sh $carpeta/examen $carpeta/final-pagina.bin
  python3 cuenta.py $carpeta/examen/{x,y}-*.csv
En los x-* la presa la mueve la propia red nueva, así que su cuenta no se compara con las 211 de
240 de la obra. Para comparar dos redes, los y-*: ahí la presa es siempre la misma.
FIN
