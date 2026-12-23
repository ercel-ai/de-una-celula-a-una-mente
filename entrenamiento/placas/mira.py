import numpy as np,sys
from PIL import Image
sys.path.insert(0,'.')
from mira import carga,mx
z=np.load('placas/placas.npz');own=z['own'];O=z['O'];SDp=z['S'];N=own.shape[0]
def corre(P,n,x,rg):
    W1,b1,W2,G=P;l=np.where(own>0,45+own,0);B=b1+G[l];ow=own[None]
    # vecinas solo de la misma placa: se calcula placa a placa
    for _ in range(n):
        nx=np.zeros_like(x);u=rg.random(x.shape[:3])<.5
        for i in range(1,10):
            m=(own==i)[None,...,None];a=x*m
            pre=mx(a[...,0])>.1;q=np.pad(a,((0,0),(1,1),(1,1),(0,0)));r=q[:,:-2]+2*q[:,1:-1]+q[:,2:];sx=(r[:,:,2:]-r[:,:,:-2])/8;r=q[:,:,:-2]+2*q[:,:,1:-1]+q[:,:,2:];sy=(r[:,2:]-r[:,:-2])/8
            y=np.concatenate([a,sx,sy],-1);h=np.maximum(y@W1+B[None],0);b=(a+(h@W2)*(u&pre)[...,None])*m;po=mx(b[...,0])>.1;nx+=b*(pre&po)[...,None]
        x=nx
    return x
if __name__=='__main__':
    P=carga(sys.argv[1]);rg=np.random.default_rng(1);x=np.zeros((3,N,N,16),'f4')
    for i in range(9): x[:,SDp[i][0]+O[i][0],SDp[i][1]+O[i][1]]=1
    o=[np.concatenate([z['F']]*3,0)];an=0
    for n in(15,30,45,60,100,200,500):
        x=corre(P,n-an,x,rg);an=n;a=x[...,0]>.5;g=z['F']>.5;print(n,[round((q&g).sum()/(q|g).sum(),3) for q in a]);o.append(np.concatenate(list(np.clip(x[...,0],0,1)),0))
    im=np.concatenate(o,1);Image.fromarray((im*255).astype('u1')).resize((im.shape[1]*5,im.shape[0]*5),0).save('placas/m.png')
