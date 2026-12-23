cd "$(dirname "$0")"; for i in 0 1 2; do node examen.js $i 3 > ex$i.txt & done; wait; python3 -c "
import json; r=[json.loads(open(f'ex{i}.txt').read()) for i in range(3)]; n=sum(x['n'] for x in r)
for k,f in enumerate(r[0]['F']): print(f, [round(100*sum(x['a'][k][j] for x in r)/n,1) for j in range(3)], n)"
