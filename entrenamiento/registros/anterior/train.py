import os,sys,time,pickle
os.environ.setdefault('XLA_FLAGS','--xla_cpu_multi_thread_eigen=true')
import jax,jax.numpy as jnp,numpy as np,optax
from functools import partial
D=np.load('targets.npz'); T=jnp.array(D['T']); SD=D['S']; N,S=T.shape[0],T.shape[1]
C,HID=16,int(os.environ.get('HID',128)); B=int(os.environ.get('B',12)); LO,HI=int(os.environ.get('LO',44)),int(os.environ.get('HI',64))
out=os.environ.get('OUT','ck.pkl'); TMAX=float(os.environ.get('TMAX',60)); LR=float(os.environ.get('LR',2e-3))
rng=np.random.default_rng(int(os.environ.get('SEEDN',0)))
def init():
    return dict(W1=jnp.array(rng.normal(0,1/np.sqrt(48),(48,HID)),jnp.float32),b1=jnp.zeros(HID),
      G=jnp.array(rng.normal(0,.35,(N,HID)),jnp.float32),W2=jnp.zeros((HID,C)))
def pool3(a):
    p=jnp.pad(a,((0,0),(1,1),(1,1)))
    m=jnp.maximum(jnp.maximum(p[:,:-2],p[:,1:-1]),p[:,2:]); return jnp.maximum(jnp.maximum(m[:,:,:-2],m[:,:,1:-1]),m[:,:,2:])
def step(p,g,x,k):
    pre=pool3(x[...,0])>.1
    q=jnp.pad(x,((0,0),(1,1),(1,1),(0,0)))
    r=q[:,:-2]+2*q[:,1:-1]+q[:,2:]; sx=(r[:,:,2:]-r[:,:,:-2])/8
    r=q[:,:,:-2]+2*q[:,:,1:-1]+q[:,:,2:]; sy=(r[:,2:]-r[:,:-2])/8
    y=jnp.concatenate([x,sx,sy],-1).reshape(x.shape[0],S*S,48)
    h=jax.nn.relu(y@p['W1']+p['b1']+g[:,None])
    d=(h@p['W2']).reshape(x.shape)
    x=x+d*(jax.random.uniform(k,x.shape[:3])<.5)[...,None]
    post=pool3(x[...,0])>.1
    return x*(pre&post)[...,None]
def roll(p,L,x,k,n):
    g=p['G'][L]
    def f(x,i):
        return step(p,g,x,jax.random.fold_in(k,i)),None
    return jax.lax.scan(f,x,jnp.arange(n))[0]
def per(x,t): return ((x[...,:3]-t)**2*jnp.array([1.4,.8,.8])).mean((1,2,3))
def loss(p,L,x,k,n):
    y=roll(p,L,x,k,n); l=per(y,T[L])
    return l.mean()+.05*jnp.abs(y-jnp.clip(y,-2,2)).mean(),(y,l)
sched=lambda s:LR*jnp.where(s<int(os.environ.get('D1',1800)),1.,jnp.where(s<int(os.environ.get('D2',4500)),.35,.12))
opt=optax.adam(sched)
@partial(jax.jit,static_argnums=5)
def upd(p,o,L,x,k,n):
    (l,(y,pl)),g=jax.value_and_grad(loss,has_aux=True)(p,L,x,k,n)
    g=jax.tree.map(lambda a:a/(jnp.linalg.norm(a)+1e-8),g)
    u,o=opt.update(g,o); return optax.apply_updates(p,u),o,l,y,pl
P=N*24; PL=np.arange(P)%N
def seeds(L):
    x=np.zeros((len(L),S,S,C),np.float32); s=SD[L]; x[np.arange(len(L)),s[:,0],s[:,1]]=1; return x
if __name__=='__main__':
    p=init(); o=opt.init(p); it=0; hist=[]
    if len(sys.argv)>1:
        ck=pickle.load(open(sys.argv[1],'rb')); p=jax.tree.map(jnp.array,ck['p']); it=ck.get('it',0)
        if ck.get('o') is not None and ck['p']['W1'].shape[1]==HID: o=jax.tree.map(jnp.array,ck['o'])
    X=seeds(PL); yy,xx=np.mgrid[0:S,0:S]; t0=time.time(); key=jax.random.PRNGKey(int(os.environ.get('SEEDN',0))+it); Ls=[LO,(LO+HI)//2,HI]; tl=t0
    while time.time()-t0<TMAX*60:
        idx=rng.choice(P,B,replace=False); x=X[idx]; L=PL[idx]
        l0=((x[...,:3]-np.asarray(D['T'])[L])**2).mean((1,2,3)); od=np.argsort(-l0); idx,x,L=idx[od],x[od],L[od]
        x[:2]=seeds(L[:2])
        if it>300:
            for j in range(B-4,B):
                r=rng.uniform(4,11); cy,cx=rng.uniform(8,S-8,2); x[j]*=(((yy-cy)**2+(xx-cx)**2)>r*r)[...,None]
        n=Ls[it%3]
        p,o,l,y,pl=upd(p,o,L,x,jax.random.fold_in(key,it),n)
        X[idx]=np.asarray(y); hist.append(float(l)); it+=1
        if it%50==0: print(it,'%.5f'%np.mean(hist[-50:]),'%.2fs/it'%((time.time()-tl)/50),'%.0fm'%((time.time()-t0)/60),flush=True); tl=time.time()
        if it%200==0: pickle.dump(dict(p=jax.tree.map(np.asarray,p),o=jax.tree.map(np.asarray,o),it=it),open(out+'.tmp','wb')); os.replace(out+'.tmp',out)
    pickle.dump(dict(p=jax.tree.map(np.asarray,p),o=jax.tree.map(np.asarray,o),it=it),open(out,'wb'))
