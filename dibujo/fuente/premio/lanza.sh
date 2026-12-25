#!/bin/bash
# Una tanda de práctica con premio: lanza.sh nombre pesos.bin minutos ritmo parte [más opciones]
#   lanza.sh g4 corre/g2.bin 60 .0015 .6 --grupos 4000 --veces 16 --tokp 16000 --copia 5
# Pone a la espera al segundo juez de fotos (juezb.pt, donde se lance) y arranca el entrenador, que
# le pregunta en cada vuelta. parte: cuántos de los lotes son de lo que acaba de hacer; los demás son
# dibujos de personas. Deja en corre/ la red, nombre.bin, y los dos registros.
#
# Lo que se puede cambiar con variables:
#   ENTRENADOR   el programa: compila.sh e256x6 256 6
#   MAESTRO      la red que pone nota, sin .bin ni .cab
#   FIGURAS      los comienzos a regla; detrás, con .mas, las cosas que se practican de más
#   NOTAS, PUNTOS   las marcas de los dibujos de aprender (haz_notas.py, repuntua.py)
# La semilla es cualquiera; con --sem al final se elige.
AQUI=$(cd "$(dirname "$0")" && pwd)
ENTRENADOR=${ENTRENADOR:-$AQUI/../entrenador/e256x6}
MAESTRO=${MAESTRO:-$AQUI/../noche/m4}
FIGURAS=${FIGURAS:-figuras.bin}
NOTAS=${NOTAS:-trabajo/mejora/notas.u8}
PUNTOS=${PUNTOS:-trabajo/mejora/puntos.u8}
RED_DE_ANTES=$AQUI/../../registros/segunda-red/pesos-completos.bin

nombre=$1
pesos=$2
minutos=$3
ritmo=$4
parte=$5
shift 5

mkdir -p corre
tuberia=/dev/shm/premio-$nombre # en memoria: por ahí se pasan las fotos
rm -f $tuberia.*
python3 "$AQUI/sirve_fotos.py" $tuberia 4 > corre/$nombre.fotos.log 2>&1 &
juez=$!
while [ ! -p $tuberia.viene ]; do
  kill -0 $juez 2> /dev/null || exit 1 # se ha parado: lo que pasa, en corre/nombre.fotos.log
  sleep .2
done

"$ENTRENADOR" --de "$pesos" --min $minutos --lr $ritmo --parte $parte \
  --notas "$NOTAS" --puntos "$PUNTOS" --flojos .5 \
  --maestro "$MAESTRO" --ciego "$RED_DE_ANTES" --fotos $tuberia --figuras "$FIGURAS" \
  --sal corre/$nombre --sem $RANDOM --media .99 --meseta .3 "$@" > corre/$nombre.log 2>&1
salida=$?

kill $juez 2> /dev/null
rm -f $tuberia.*
exit $salida
