#!/bin/bash
# Lo que hace una red con los comienzos de desarrollo, para decidir mientras se practica:
#   tanda.sh pesos.bin finales.bin temperatura [lista.bin comienzos]
# Termina 16 veces cada comienzo, le pone las notas del premio y lo guarda todo sin aprender nada.
# Lo leen por_cosa.py y mira_finales.py. La lista la hace lista.js; sin decirla, des.bin y 1.024.
# Imprime las medias. Se lanza donde lanza.sh y se puede cambiar lo mismo, con las mismas variables.
AQUI=$(cd "$(dirname "$0")" && pwd)
ENTRENADOR=${ENTRENADOR:-$AQUI/../entrenador/e256x6}
MAESTRO=${MAESTRO:-mm}
MAESTRO_DE_BICIS=${MAESTRO_DE_BICIS:-m8}
FIGURAS=${FIGURAS:-figuras6.bin}
RED_DE_ANTES=$AQUI/../../registros/segunda-red/pesos-completos.bin

pesos=$1
salida=$2
temperatura=$3
lista=${4:-des.bin}
comienzos=${5:-1024}

tuberia=/dev/shm/tanda-$$
FINALES=16 python3 "$AQUI/../premio/sirve_fotos.py" $tuberia 4 > /dev/null 2>&1 &
juez=$!
while [ ! -p $tuberia.viene ]; do
  kill -0 $juez 2> /dev/null || exit 1
  sleep .2
done

# --ref es solo para que diga cuánto se aleja de lo que haría la segunda red: no pesa nada
"$ENTRENADOR" --de "$pesos" --min 1 --maestro "$MAESTRO" --maestro2 "$MAESTRO_DE_BICIS" --cosa2 11 \
  --ciego "$RED_DE_ANTES" --ref "$RED_DE_ANTES" --fotos $tuberia --figuras "$FIGURAS" \
  --lista "$lista" --grupos $comienzos --veces 16 --temp $temperatura --saca "$salida" \
  --sal $tuberia-nada | grep -A1 reparto

kill $juez 2> /dev/null
rm -f $tuberia.*
