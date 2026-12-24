#!/bin/bash
# Baja los garabatos de Quick, Draw!, de Google: de cada una de las 256 cosas, el principio de su
# fichero, hasta 52 MB; unos 13 GB en total. uso: ./baja.sh
# Deja raw/<nombre>.nd junto a este fichero; la última línea puede quedar a medias, y prep.py no la
# lee. Lo que ya está no se baja otra vez.
cd "$(dirname "$0")" && mkdir -p raw

baja() {
  local nombre=$1 fichero="raw/$1.nd"
  [ -s "$fichero" ] && return
  local en_url
  en_url=$(python3 -c "import urllib.parse,sys;print(urllib.parse.quote(sys.argv[1]))" "$nombre")
  local web=https://storage.googleapis.com/quickdraw_dataset/full/simplified
  curl -sf --retry 4 -r 0-52000000 -o "$fichero" "$web/$en_url.ndjson" || echo FALLA "$nombre"
}
export -f baja

python3 -c "from clases import *; print('\n'.join(EN))" | xargs -P 16 -I{} bash -c 'baja "$1"' _ {}
