# python3 dibuja.py red.bin salida.png brazo semilla forma:rep forma:rep ... : cada fila un caso; columnas: objetivo, antes, herida, curada, 500, 1000, 2000
import numpy as np,sys,subprocess
from PIL import Image
CH="ABCDEFGHIJKLMNÑOPQRSTUVWXYZ˜´¿3456789,.&?⊕ercl"
def pinta(a,h): c=np.stack([np.interp(h,[0,1],[.26,.50]),np.interp(h,[0,1],[.52,.84]),np.interp(h,[0,1],[.96,.95])],-1); return np.array([5,2,26])/255*(1-a[...,None])+c*a[...,None]
def caso(red,l,r,brazo='A',sem=1,pasos='100,200,500,1000,2000'):
    t='_caso.bin'; o=subprocess.run(['./examen',red,'-1',t,brazo,str(l),str(r),str(sem),pasos],capture_output=True,text=True).stdout.split()
    f=np.fromfile(t,'<f4').reshape(-1,1+3200); return o,{int(x[0]):(np.clip(x[1:1601],0,1).reshape(40,40),np.clip(x[1601:],0,1).reshape(40,40)) for x in f}
if __name__=='__main__':
    T=np.load('../targets.npz')['T']; red,sal,br,sem=sys.argv[1:5]; fil=[]
    for a in sys.argv[5:]:
        l,r=a.split(':'); l=int(l) if l.isdigit() else CH.index(l); o,d=caso(red,l,int(r),br,sem); print(CH[l],r,' '.join(o)); fil.append(np.concatenate([pinta(T[l,...,0],T[l,...,2])]+[pinta(*v) for v in d.values()],1))
    Image.fromarray((np.concatenate(fil)*255).astype(np.uint8)).resize((40*3*len(d)+120,120*len(fil)),0).save(sal)
