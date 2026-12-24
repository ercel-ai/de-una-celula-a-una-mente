# Cuánto debe pesar que el dibujo le haya salido natural al elegir: lo decide el juez distinto, con la mitad de los casos; la otra mitad confirma
import re; exec(open('juzga.py').read().split('def mejor')[0])
L2=np.arange(n)%2==0
for tope in (True,False):
    for w in (0,.03,.06,.1,.15,.3):
        def mejor(o):
            me=sum(q[1] for q in o)/len(o); return max(range(len(o)),key=lambda j:(min(1,o[j][0]*np.exp(w*(o[j][1]-me))) if tope else o[j][0]*np.exp(w*(o[j][1]-me))))
        f=[]
        for k in (16,32,64):
            b=[mejor(x["o"][:k]) for x in L]; a,_=nota([x["b"]+x["o"][j][2] for x,j in zip(L,b)]); f.append((round(100*float(a[L2].mean()),1),round(100*float(a[~L2].mean()),1),round(float(np.mean([x["o"][j][1] for x,j in zip(L,b)])),2),round(float(np.mean([len(x["o"][j][2]) for x,j in zip(L,b)])))))
        print("tope" if tope else "sin tope",w,f,flush=True)
