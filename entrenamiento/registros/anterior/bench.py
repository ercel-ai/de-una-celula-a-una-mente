import time,sys
sys.argv=['x']
from train import *
import numpy as np
p=init(); o=opt.init(p); L=PL[:B]; x=seeds(L); k=jax.random.PRNGKey(0)
t=time.time(); r=upd(p,o,L,x,k,32); r[2].block_until_ready(); print('compile+1',time.time()-t,flush=True)
for i in range(3):
    t=time.time(); r=upd(p,o,L,x,k,32); r[2].block_until_ready(); print('32 pasos',time.time()-t,flush=True)
a=jnp.ones((19200,48)); b=jnp.ones((48,128)); f=jax.jit(lambda a,b:a@b); f(a,b).block_until_ready(); t=time.time()
for i in range(100): f(a,b).block_until_ready()
dt=(time.time()-t)/100; print('gemm GFLOPS',2*19200*48*128/dt/1e9)
A=np.ones((19200,48),np.float32);Bb=np.ones((48,128),np.float32); t=time.time()
for i in range(100): A@Bb
print('numpy GFLOPS',2*19200*48*128/((time.time()-t)/100)/1e9)
