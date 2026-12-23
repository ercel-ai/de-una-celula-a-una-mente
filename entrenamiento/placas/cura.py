import sys,numpy as np
sys.path.insert(0,'placas');sys.path.insert(0,'.')
import importlib.util
sp=importlib.util.spec_from_file_location('pm','placas/mira.py');pm=importlib.util.module_from_spec(sp);sp.loader.exec_module(pm)
from mira import carga
P=carga(sys.argv[1]);R=int(sys.argv[2]) if len(sys.argv)>2 else 32;rg=np.random.default_rng(7);N=pm.N;x=np.zeros((R,N,N,16),'f4')
for i in range(9): x[:,pm.SDp[i][0]+pm.O[i][0],pm.SDp[i][1]+pm.O[i][1]]=1
g=pm.z['F']>.5;iou=lambda x:np.array([((q>.5)&g).sum()/((q>.5)|g).sum() for q in x[...,0]])
r=lambda n,v:print(f'{n}: media {v.mean():.3f} peor {v.min():.3f} de {R} pasan 0,90: {(v>=.9).sum()}',flush=True)
x=pm.corre(P,60,x,rg);r('60',iou(x));x=pm.corre(P,40,x,rg);r('100',iou(x))
yy,xx=np.mgrid[:N,:N];
for k in range(R):
    a=rg.random()*6.283;d=rg.random()*17;q=4+rg.random()*8;x[k][(yy-N/2-d*np.sin(a))**2+(xx-N/2-d*np.cos(a))**2<q*q]=0
r('herida',iou(x));x=pm.corre(P,60,x,rg);r('+60',iou(x));x=pm.corre(P,40,x,rg);r('+100',iou(x));x=pm.corre(P,300,x,rg);r('+400',iou(x))
if len(sys.argv)>3: x=pm.corre(P,1500,x,rg);r('+1900',iou(x))
