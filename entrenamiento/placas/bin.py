import numpy as np
T=np.fromfile('T.bin','<f4').reshape(-1,40,40,3);S=np.fromfile('S.bin','<i4').reshape(-1,2);z=np.load('placas/placas.npz');n=len(T);print(n)
T=np.concatenate([T,z['T']]);S=np.concatenate([S,z['S']]);M=np.ones((len(T),40,40),'u1')
own=z['own'];N=own.shape[0]
for i,(oy,ox) in enumerate(z['O']):
    k=np.zeros((40,40),'u1')
    for y in range(40):
        for x in range(40):
            u,v=y+oy,x+ox
            if 0<=u<N and 0<=v<N and own[u,v]==i+1:k[y,x]=1
    M[n+i]=k
import os;os.makedirs('placas/P',exist_ok=True)
T.astype('<f4').tofile('placas/P/T.bin');S.astype('<i4').tofile('placas/P/S.bin');M.tofile('placas/P/M.bin');print(T.shape,S[-9:].tolist())
