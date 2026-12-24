# python3 datos_hitos.py : cómo sale el logotipo en cada momento guardado del entrenamiento, y cómo envejece con cada una de las tres redes del ensayo.
# Escribe ../web/datos-crece-formas.js. Cada rejilla de 40x40 va en base64: un byte por célula, los 4 bits altos la opacidad y los 4 bajos el tono.
import numpy as np,json,base64,os,sys
from mira import carga,corre
S=40;LOGO=41;log={};SAL=sys.argv[1] if len(sys.argv)>1 else '../web/datos-crece-formas.js'
for f in ('registros/c.log',):
    for l in open(f):
        p=l.split()
        if len(p)>5 and p[1]=='perdida': log[int(p[0])]=(float(p[2]),float(p[4]))
def emp(x):
    a=np.clip(np.where(x[...,0]>.1,x[...,0],0),0,1);t=np.clip(x[...,2]/.8,0,1);return base64.b64encode(((np.round(a*15).astype(int)<<4)|np.round(t*15).astype(int)).astype('u1').tobytes()).decode()
def vueltas(f): return int(np.frombuffer(open(f,'rb').read()[-8:],'<i8')[0])
hs=[]
for v in (200,600,1400,3000,5000,8000,12000,17000,23000,30000):
    f=f'momentos/h{v}.bin'
    if os.path.exists(f): hs.append(dict(v=v,g=emp(corre(carga(f),[LOGO],90,rg=np.random.default_rng(3))[0])))
def vida(L):
    vidas=[];T=np.load('targets.npz')['T'][L]
    for k,f in (('nada','sin-averias-30000.bin'),('memoria','memoria-sin-averias-30000.bin'),('todo','red-ercel-30000.bin')):
        if not os.path.exists(f): continue
        P=carga(f);rg=np.random.default_rng(5);x=None;ant=0;g=[]
        for n in (60,100,101,160,300,1000,2000):
            if n==101: # la herida: un disco de radio 9, el mismo sitio para las tres
                i,j=np.mgrid[:S,:S];x=x.copy();x[0][(i-26)**2+(j-27)**2<81]=0;g.append(dict(p='herida',g=emp(x[0])));ant=100;continue
            x=corre(P,[L],n-ant,x,rg);ant=n;g.append(dict(p=n,g=emp(x[0]),iou=round(float((((x[0,...,0]>.5)&(T[...,0]>.5)).sum())/max(1,((x[0,...,0]>.5)|(T[...,0]>.5)).sum())),3)))
        vidas.append(dict(red=k,vueltas=vueltas(f),pasos=g));print(L,k,[(q['p'],q.get('iou')) for q in g])
    return vidas
vidas=vida(LOGO);letra=dict(nombre='e',que='La primera letra de ercel, con la misma herida en las tres redes',vidas=vida(42));T=np.load('targets.npz')['T'][LOGO]
ls=sorted(log);cur=dict(x=ls,c=[log[i][0] for i in ls])
for k,f in (('s','registros/s.log'),('m','registros/m.log')):
    if os.path.exists(f):
        d={}
        for l in open(f):
            p=l.split()
            if len(p)>5 and p[1]=='perdida': d[int(p[0])]=float(p[2])
        cur[k]=[d.get(i) for i in ls]
open(SAL,'w').write('// Lo escribe entrenamiento/datos_hitos.py a partir de los pesos guardados y los registros.\nObject.assign((window.DATOS??={}).crece??={},'+json.dumps(dict(hitos=hs,vidas=vidas,letra=letra,registro=cur,objetivo=emp(np.concatenate([T[...,:1],np.zeros((S,S,1)),T[...,2:3]],-1))))+');\n');print(len(hs),os.path.getsize(SAL)//1024,'KB')
