# Arranques reservados: 16 de personas (dibujos apartados del examen, primer o primeros trazos enteros) y 16 míos con temblor de mano.
# La semilla se da por la línea de órdenes y no se publica hasta la prueba.
import sys,json,random,math,numpy as np
sem=sys.argv[1];rn=random.Random('reservados '+sem)
B=open('../../../dibujo/registros/examen/25600/examen25600.bin','rb').read();E=[];i=0
while i<len(B):
    c,l=B[i],B[i+1];E.append((c,np.frombuffer(B,np.uint8,2*l,i+2).reshape(l,2).astype(float),np.frombuffer(B,np.uint8,l,i+2+2*l)));i+=2+3*l
s=open('../../../dibujo/registros/primera-red/pesos.js').read();a=s.index('ES:[')+3;ES=json.loads(s[a:s.index(']',a)+1])
fuera=['casa','cara','gato','bicicleta','pez','árbol','sol','flor','coche','barco','estrella','perro','mariposa','avión','pájaro','taza','helado','velero','tren','hoja','paraguas','manzana','conejo','caracol']
pool=[c for c in fuera if c in ES];A=[]
def largo(P,Q): return sum(math.hypot(*(P[i]-P[i-1])) for i in range(1,len(P)) if Q[i]!=1)
for nom in rn.sample(pool,16):
    c=ES.index(nom);J=[e for e in E if e[0]==c];rn.shuffle(J)
    for _,X,P in J:
        ini=[i for i in range(len(P)) if P[i]==1];T=largo(X,P)
        if len(ini)<3 or len(P)>110: continue
        k=next((k for k in range(1,len(ini)) if largo(X[:ini[k]],P[:ini[k]])>=.3*T),None)
        if k is None or largo(X[:ini[k]],P[:ini[k]])>.7*T: continue
        lo,hi=X.min(0),X.max(0);e=170/max((hi-lo).max(),1);o=6+.5*(244-(hi-lo)*e);n=ini[k]
        A.append(dict(n='persona-'+nom,tipo='persona',queria=nom,red=[[round(float((X[q][0]-lo[0])*e+o[0]),1),round(float((X[q][1]-lo[1])*e+o[1]),1),int(P[q]==1)] for q in range(n)],entero=[[round(float((X[q][0]-lo[0])*e+o[0]),1),round(float((X[q][1]-lo[1])*e+o[1]),1),int(P[q]==1)] for q in range(len(P))]));break
# los míos: formas básicas con tamaño, sitio, giro, cierre imperfecto y temblor al azar
def ar(cx,cy,rx,ry,a0,a1,n=70): return [(cx+rx*math.cos(a0+(a1-a0)*i/n),cy+ry*math.sin(a0+(a1-a0)*i/n)) for i in range(n+1)]
def li(*p):
    o=[]
    for (x0,y0),(x1,y1) in zip(p,p[1:]): o+=[(x0+(x1-x0)*k/16,y0+(y1-y0)*k/16) for k in range(16)]
    return o+[p[-1]]
def tiembla(T):
    g=rn.uniform(-.12,.12);e=rn.uniform(.85,1.12);dx,dy=rn.uniform(-12,12),rn.uniform(-12,12);R=[]
    for t in T:
        f=[(rn.uniform(.6,2.2),rn.uniform(.03,.22),rn.uniform(0,6.28)) for _ in range(3)];h=[(rn.uniform(.6,2.2),rn.uniform(.03,.22),rn.uniform(0,6.28)) for _ in range(3)];q=[]
        for i,(x,y) in enumerate(t):
            x+=sum(a*math.sin(b*i+c) for a,b,c in f);y+=sum(a*math.sin(b*i+c) for a,b,c in h);u,v=(x-128)*e,(y-128)*e
            q.append([min(250,max(6,128+u*math.cos(g)-v*math.sin(g)+dx)),min(250,max(6,128+u*math.sin(g)+v*math.cos(g)+dy))])
        R.append(q)
    return R
v=lambda a,b:rn.uniform(a,b)
M={'cara':[ar(128,128,75,80,-1.5,4.95)],'gato':[ar(128,145,60,55,-1.2,5.2),li((82,110),(78,60),(112,92)),li((146,92),(178,58),(176,112))],'bicicleta':[ar(68,160,36,36,0,6.4),ar(186,160,36,36,.4,6.6)],'casa':[li((70,205),(70,120),(186,120),(186,205),(70,205)),li((60,122),(128,60),(196,122))],'pez':[ar(120,128,68,36,.25,6.0)],'coche':[li((40,165),(40,130),(80,125),(100,90),(160,90),(182,125),(220,130),(220,165),(40,165))],'flor':[ar(128,90,16,16,0,6.4),li((128,106),(126,215))],'árbol':[li((112,215),(114,140)),li((142,215),(140,142))],'barco':[li((50,160),(75,200),(180,200),(206,160),(50,160))],'corazón':[li((128,200),(60,120))[:]+ar(94,105,36,34,2.7,6.1)+ar(162,105,36,34,3.3,6.7)],'estrella':[li((128,45),(150,190))],'sol':[ar(128,128,38,38,0,6.35)],'persona':[ar(128,70,24,24,-1.4,5.0),li((128,95),(128,165))],'perro':[ar(110,140,60,32,0,6.3),ar(185,100,26,24,2.6,8.7)],'taza':[li((75,90),(82,190),(165,190),(172,90),(75,90))],'pájaro':[ar(128,130,52,32,.3,6.2),ar(188,98,20,18,2,8.1)]}
for n,T in M.items(): A.append(dict(n='mio-'+n,tipo='mio',queria=n,trazos=tiembla(T)))
json.dump(A,open('reservados-crudo.json','w'),ensure_ascii=False);print(len(A),[a['n'] for a in A])
