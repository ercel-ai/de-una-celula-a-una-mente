# resultado.py <salida del jurado.json> <carpeta con clave-parejas.json y clave-sueltos.json>: aplica las condiciones del protocolo
import json,sys,random
from collections import defaultdict,Counter
d=json.load(open(sys.argv[1]));r=d.get('result',d);r=json.loads(r) if isinstance(r,str) else r;C=sys.argv[2]
P={c['n']:c for c in json.load(open(C+'/clave-parejas.json'))};U={x['num']:x for x in json.load(open(C+'/clave-sueltos.json'))}
med=lambda l:sum(l)/len(l) if l else float('nan')
Q=[{f['n']:f for f in x['filas']} for x in r['notas'] if x];V=[{f['n']:f['e'] for f in x['filas']} for x in r['parejas'] if x];N=[{f['n']:f['es'] for f in x['filas']} for x in r['nombres'] if x]
print('filas',[len(x) for x in V],[len(x) for x in Q],[len(x) for x in N])
q={n:med([x[n]['q'] for x in Q if n in x]) for n in U}
def bloque(nom,vale):
    g=Counter();porpar=[]
    for n,c in P.items():
        if not vale(c['k'][0]):continue
        v=0
        for x in V:
            e=x.get(n);
            if e in('izq','der'): w=(c['izq'] if e=='izq' else ('nueva' if c['izq']=='vieja' else 'vieja'));g[w]+=1;v+=1 if w=='nueva' else -1
            else:g['igual']+=1
        porpar.append(v)
    t=g['nueva']+g['vieja'];p=g['nueva']/max(1,t)
    # azar por pareja (no por voto): cuántas veces un reparto al azar de signos daría esto o más
    S=sum(porpar);rr=random.Random(1);pv=sum(sum(v if rr.random()<.5 else -v for v in porpar)>=S for _ in range(4000))/4000
    med2={red:[q[n] for n,x in U.items() if x['red']==red and vale(x['a'])] for red in('vieja','nueva')};fl={k:med([v<1.5 for v in l]) for k,l in med2.items()}
    gr=defaultdict(dict)
    for red in('vieja','nueva'):
        h=defaultdict(list)
        for n,x in U.items():
            if x['red']==red and vale(x['a']):h[x['a']].append(q[n])
        for a,l in h.items():gr[a][red]=med(l)
    baja=[(a,round(v['vieja'],2),round(v['nueva'],2)) for a,v in gr.items() if v['vieja']>=2 and v['nueva']<1.5]
    c1,c2,c3=p>=.60,fl['nueva']<=fl['vieja']*2/3,not baja
    print(f"\n== {nom}: parejas {dict(g)} gana la nueva {p:.0%} (azar {pv:.3f}) | nota {med(med2['vieja']):.2f} -> {med(med2['nueva']):.2f} | flojos {fl['vieja']:.0%} -> {fl['nueva']:.0%} | bajan de bien a mal {baja} | condiciones {c1} {c2} {c3}")
    return c1,c2,c3,gr
T=bloque('todos',lambda a:True);H=bloque('empezados por personas',lambda a:a.startswith('persona'));bloque('míos',lambda a:a.startswith('mio'))
print('\nVEREDICTO','mejora clara' if all(T[:3]) and all(H[:3]) else 'mejora parcial' if any(T[:2]) else 'no mejora')
for a,v in sorted(T[3].items(),key=lambda t:t[1]['nueva']-t[1]['vieja']):print(f"{a:26s} {v['vieja']:.2f} -> {v['nueva']:.2f}")
for red in('vieja','nueva'):
    print(red,'fallos',Counter(x[n]['f'] for x in Q for n in U if n in x and U[n]['red']==red).most_common(5),'adivinan',round(med([U[n]['c'].lower() in x[n].lower() or x[n].lower() in U[n]['c'].lower() for x in N for n in U if n in x and U[n]['red']==red]),2))
