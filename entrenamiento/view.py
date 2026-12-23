# corre la red con numpy desde semilla y guarda fotos: python3 view.py a.bin
import numpy as np,sys
from PIL import Image
H=int(sys.argv[2]) if len(sys.argv)>2 else 128; f=np.fromfile(sys.argv[1],'<f4',count=48*H+H+H*16+64*H); o=0
def t(*s):
    global o; n=int(np.prod(s)); r=f[o:o+n].reshape(s); o+=n; return r
W1,b1,W2,G=t(48,H),t(H),t(H,16),t(64,H)
D=np.load('targets.npz'); N,S=D['T'].shape[:2]; SD=D['S']; rng=np.random.default_rng(1)
x=np.zeros((N,S,S,16),np.float32); x[np.arange(N),SD[:,0],SD[:,1]]=1
def pool(a):
    p=np.pad(a,((0,0),(1,1),(1,1))); return np.max([p[:,i:i+S,j:j+S] for i in range(3) for j in range(3)],0)>.1
def step(x):
    pre=pool(x[...,0]); q=np.pad(x,((0,0),(1,1),(1,1),(0,0)))
    r=q[:,:-2]+2*q[:,1:-1]+q[:,2:]; sx=(r[:,:,2:]-r[:,:,:-2])/8
    r=q[:,:,:-2]+2*q[:,:,1:-1]+q[:,:,2:]; sy=(r[:,2:]-r[:,:-2])/8
    h=np.maximum(np.concatenate([x,sx,sy],-1)@W1+b1+G[:N,None,None],0); d=h@W2
    x=x+d*(rng.random(x.shape[:3])<.5)[...,None]; return x*(pre&pool(x[...,0]))[...,None]
def sheet(x):
    n=14; r=(N+n-1)//n; sh=np.zeros((r*S,n*S,3))
    for i,t in enumerate(x): sh[i//n*S:(i//n+1)*S,i%n*S:(i%n+1)*S]=np.clip(t[...,:3],0,1)
    return sh
out=[]
for k in range(1,301):
    x=step(x)
    if k in (24,56,300): out.append(sheet(x)); print(k,((x[...,:3]-D['T'])**2).mean().round(5),'rango',x.min().round(2),x.max().round(2))
    if k==120: x[:,14:26,8:22]=0
Image.fromarray((np.concatenate(out)*255).astype(np.uint8)).resize((14*S*2,out[0].shape[0]*6),0).save('view.png')
