# Segunda opinión: la misma red escrita aparte en numpy (sacada de view.py, sin nucleo.h). python3 comprueba_numpy.py red.bin rep pasos [max_forma]
import numpy as np,sys,os
os.environ.setdefault('OMP_NUM_THREADS','1')
H=128; f=np.fromfile(sys.argv[1],'<f4',count=48*H+H+H*16+64*H); o=0
def t(*s):
    global o; n=int(np.prod(s)); r=f[o:o+n].reshape(s); o+=n; return r
W1,b1,W2,G=t(48,H),t(H),t(H,16),t(64,H)
D=np.load('../targets.npz'); tope=int(sys.argv[4]) if len(sys.argv)>4 else 99; us=[i for i,x in enumerate(np.fromfile('../peso.bin','<f4')) if x>0 and i<tope]*int(sys.argv[2])
T,SD,S=D['T'][us][...,0]>.5,D['S'][us],40; N=len(us); rng=np.random.default_rng(7); x=np.zeros((N,S,S,16),np.float32); x[np.arange(N),SD[:,0],SD[:,1]]=1; g=G[us][:,None,None]
def pool(a):
    p=np.pad(a,((0,0),(1,1),(1,1))); return np.max([p[:,i:i+S,j:j+S] for i in range(3) for j in range(3)],0)>.1
def step(x):
    pre=pool(x[...,0]); q=np.pad(x,((0,0),(1,1),(1,1),(0,0)))
    r=q[:,:-2]+2*q[:,1:-1]+q[:,2:]; sx=(r[:,:,2:]-r[:,:,:-2])/8
    r=q[:,:,:-2]+2*q[:,:,1:-1]+q[:,:,2:]; sy=(r[:,2:]-r[:,:-2])/8
    d=np.maximum(np.concatenate([x,sx,sy],-1)@W1+b1+g,0)@W2
    x=x+d*(rng.random(x.shape[:3])<.5)[...,None]; return np.clip(x*(pre&pool(x[...,0]))[...,None],-9,9)
def mide(x,q):
    v=x[...,0]>.5; p=(v&T).sum((1,2))/np.maximum(1,(v|T).sum((1,2))); print(q,'n',N,'media %.3f ± %.3f bien %.2f'%(p.mean(),p.std()/N**.5,(p>=.9).mean()),flush=True)
yy,xx=np.mgrid[:S,:S]
for k in range(1,int(sys.argv[3])+1):
    x=step(x)
    if k in(60,100,200,300,500,1000,2000): mide(x,k)
    if k==100:
        for i in range(N):
            while True:
                q,cy,cx=4+rng.random()*8,6+rng.random()*28,6+rng.random()*28
                if T[i,round(cy),round(cx)]: break
            x[i][(yy-cy)**2+(xx-cx)**2<q*q]=0
        mide(x,'herida')
