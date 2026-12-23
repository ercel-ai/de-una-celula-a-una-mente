#!/bin/bash
# exp.sh: escribe red.js, los números de los momentos que se ven en la página, a partir de RED.json
cd "$(dirname "$0")"; F=cuerpo; [ -d motor ] && cd motor || F=fuentes
python3 - "$F" <<'P'
import json,subprocess,sys
d=json.load(open('RED.json'));q=lambda l:','.join(x[:-4] for x in l)
subprocess.run(['node','../%s/exporta.mjs'%sys.argv[1],'../%s/red.js'%sys.argv[1],'primera='+q(d['pelicula']),'segunda='+d['final'][:-4],'cruz='+q(d['peliculaCruz'])],check=True)
P
