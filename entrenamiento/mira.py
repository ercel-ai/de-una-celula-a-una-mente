import numpy as np,sys
from PIL import Image
D=np.load('targets.npz');T=D['T'];SD=D['S'];H=128;S=40
def carga(f):
    a=np.fromfile(f,'<f4',count=48*H+H+H*16+64*H);o=0;r=[]
    for n,s in ((48*H,(48,H)),(H,(H,)),(H*16,(H,16)),(64*H,(64,H))): r.append(a[o:o+n].reshape(s));o+=n
    return r
def mx(a):
    p=np.pad(a,((0,0),(1,1),(1,1)));m=np.maximum(np.maximum(p[:,:-2],p[:,1:-1]),p[:,2:]);return np.maximum(np.maximum(m[:,:,:-2],m[:,:,1:-1]),m[:,:,2:])
def corre(P,L,n,x=None,rg=np.random.default_rng(0)):
    W1,b1,W2,G=P;L=np.array(L);
    if x is None: x=np.zeros((len(L),S,S,16),'f4');x[np.arange(len(L)),SD[L][:,0],SD[L][:,1]]=1
    for _ in range(n):
        pre=mx(x[...,0])>.1;q=np.pad(x,((0,0),(1,1),(1,1),(0,0)));r=q[:,:-2]+2*q[:,1:-1]+q[:,2:];sx=(r[:,:,2:]-r[:,:,:-2])/8;r=q[:,:,:-2]+2*q[:,:,1:-1]+q[:,:,2:];sy=(r[:,2:]-r[:,:-2])/8
        y=np.concatenate([x,sx,sy],-1);h=np.maximum(y@W1+b1+G[L][:,None,None],0);x=x+(h@W2)*((rg.random(x.shape[:3])<.5)&pre)[...,None];post=mx(x[...,0])>.1;x=x*(pre&post)[...,None]
    return x
if __name__=='__main__':
    f=sys.argv[1];L=[41,42,43,44,45,4,17,2,11];P=carga(f);x=None;f0=[]
    for n in (20,20,26,60,120):
        x=corre(P,L,n,x);f0.append(np.concatenate(list(np.clip(x[...,:3],0,1)),1)); e=((x[...,:3]-T[L])**2*np.array([1.4,.8,.8])).mean((1,2,3));print(n,e.round(3))
    f0.append(np.concatenate(list(T[L]),1));a=np.concatenate(f0,0);Image.fromarray((a*255).astype('u1')).resize((a.shape[1]*4,a.shape[0]*4),0).save('mira.png')
