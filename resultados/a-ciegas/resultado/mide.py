from juez_np import *
import random
from collections import Counter
ES=json.load(open('es.json'));R={}
for n in('vv','nv','nn'):
    d=json.load(open('../sal/'+n+'.json'));p=prob(fotos([x['b']+x['p'] for x in d]));c=np.array([ES.index(x['c']) for x in d]);t=np.argsort(-p,1);ok=t[:,0]==c;o5=(t[:,:5]==c[:,None]).any(1);h=np.array([x['a'].startswith('persona') for x in d]);R[n]=ok
    d1=prob(fotos([x['b']+x['primero'] for x in d]));ok1=d1.argmax(1)==c
    print(n,'reconoce %.1f | personas %.1f míos %.1f | entre cinco %.1f | al primer intento %.1f'%(100*ok.mean(),100*ok[h].mean(),100*ok[~h].mean(),100*o5.mean(),100*ok1.mean()),'cosas distintas',len({x['c'] for x in d}))
b=prob(fotos([x['b'] for x in d]))
for a,b in(('vv','nn'),('vv','nv'),('nv','nn')):print(a,b,'solo la segunda',(R[b]&~R[a]).sum(),'solo la primera',(R[a]&~R[b]).sum())
