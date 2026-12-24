#!/bin/bash
# corre.sh <vieja> <nueva> <arranques.json> <salida> [regla_nueva.js]   cuatro combinaciones de red y regla, 4 semillas nuevas
set -e; V=$1;N=$2;A=$3;O=$4;R=$5;D=$(cd "$(dirname "$0")";pwd);mkdir -p $O;export SEM0=${SEM0:-100}
una(){ local n=$1 r=$2 g=$3; for p in 0 1 2 3;do node $D/visitante.js $r $A $O/$n-$p.json 4 $p/4 $g & done;wait
 python3 - $O $n <<'P'
import json,sys
o,n=sys.argv[1:];L=sum((json.load(open(f'{o}/{n}-{p}.json')) for p in range(4)),[]);L.sort(key=lambda x:(x['a'],x['s']));json.dump(L,open(f'{o}/{n}.json','w'));print(n,len(L))
P
}
una vv $V ""; [ "$SOLOVV" ] && exit; una nn $N "$R"; if [ "$R" ];then una vn $V "$R";una nv $N "";fi
