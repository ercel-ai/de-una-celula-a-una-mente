cd "$(dirname "$0")" && mkdir -p raw
python3 -c "from clases import *; print('\n'.join(EN))" | xargs -P 16 -I{} sh -c 'f="raw/{}.nd"; u=$(python3 -c "import urllib.parse,sys;print(urllib.parse.quote(sys.argv[1]))" "{}"); [ -s "$f" ] || curl -sf --retry 4 -r 0-52000000 -o "$f" "https://storage.googleapis.com/quickdraw_dataset/full/simplified/$u.ndjson" || echo FALLA "{}"'
