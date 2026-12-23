import numpy as np,sys
from PIL import Image
LOGO=float(sys.argv[1]) if len(sys.argv)>1 else 37; S=40; K=16
m=np.asarray(Image.open('/mnt/project-files/portafolio/marca/mascara.png').convert('L'))
L=int(round(LOGO*K)); M=np.asarray(Image.fromarray(m).resize((L,L),Image.LANCZOS))>127
# nueve placas, por componentes
l=np.zeros(M.shape,np.int32);n=0
for y0,x0 in zip(*np.nonzero(M)):
    if l[y0,x0]: continue
    n+=1;s=[(y0,x0)];l[y0,x0]=n
    while s:
        y,x=s.pop()
        for d,e in((1,0),(-1,0),(0,1),(0,-1)):
            u,v=y+d,x+e
            if 0<=u<L and 0<=v<L and M[u,v] and not l[u,v]: l[u,v]=n;s.append((u,v))
print(n)
N=int(np.ceil(LOGO/2)*2)+6  # recuadro del símbolo en células, con margen
off=int(round((N-LOGO)/2*K)); g=np.zeros((N*K,N*K),np.int32); g[off:off+L,off:off+L]=l
def edt(mask):
    ys,xs=np.nonzero(~mask);P=np.stack([ys,xs],1).astype('f4');o=np.zeros(mask.shape,'f4')
    for y,x in zip(*np.nonzero(mask)): o[y,x]=np.sqrt(((P-[y,x])**2).sum(1).min())
    return o
F=np.zeros((9,N,N),'f4')
for i in range(9): F[i]=(g==i+1).reshape(N,K,N,K).mean((1,3))
# de quién es cada célula: la placa más cercana (en fino, por distancia al borde)
D=np.zeros((9,N,N),'f4'); c=(np.arange(N)+.5)*K
for i in range(9):
    e=(g==i+1); b=e.copy(); b[1:-1,1:-1]&=~(e[:-2,1:-1]&e[2:,1:-1]&e[1:-1,:-2]&e[1:-1,2:]); P=np.argwhere(b).astype('f4')[::3]
    for y in range(N):
        for x in range(N):
            d=np.sqrt(((P-[c[y],c[x]])**2).sum(1).min())/K; D[i,y,x]=-d if e[int(c[y]),int(c[x])] else d
own=D.argmin(0); dmin=D.min(0); own=np.where(dmin<3.2,own+1,0)  # 0: de nadie
T=[];SD=[];ORI=[]
for i in range(9):
    a=F[i]*(own==i+1); ys,xs=np.nonzero(own==i+1); cy,cx=(ys.min()+ys.max()+1)//2,(xs.min()+xs.max()+1)//2; oy,ox=cy-S//2,cx-S//2
    big=np.zeros((S,S),'f4'); mk=np.zeros((S,S),'u1')
    for y in range(S):
        for x in range(S):
            u,v=y+oy,x+ox
            if 0<=u<N and 0<=v<N: big[y,x]=a[u,v]; mk[y,x]=own[u,v]==i+1
    a=np.where(big<.12,0,big); e=np.repeat(np.repeat(a>.5,4,0),4,1); dist=np.maximum(0,-D[i]); dd=np.zeros((S,S),'f4')
    for y in range(S):
        for x in range(S):
            u,v=y+oy,x+ox
            if 0<=u<N and 0<=v<N: dd[y,x]=dist[u,v]
    h=np.sqrt(np.clip(1-(1-np.clip(dd/3.2,0,1))**2,0,1))*a; xx=np.arange(S)[None]+ox-(N-LOGO)/2
    hue=np.clip(1.02-.86*xx/LOGO,0,1)*a; T.append(np.stack([a,h,hue],-1))
    q=np.where(dd>=dd.max()-.6); k=np.argmin((q[0]-20)**2+(q[1]-20)**2); SD.append((int(q[0][k]),int(q[1][k]))); ORI.append((oy,ox))
T=np.array(T,'f4'); np.savez('placas/placas.npz',T=T,S=np.array(SD),O=np.array(ORI),own=own,F=F.sum(0)); print(N,SD,ORI,[(t[...,0]>.5).sum() for t in T])
im=np.concatenate([np.concatenate(list(T[...,0]),1)],0); Image.fromarray((im*255).astype('u1')).resize((im.shape[1]*4,im.shape[0]*4),0).save('placas/t.png')
pal=np.array([[0,0,0],[200,80,80],[80,200,80],[80,80,220],[200,200,80],[200,80,200],[80,200,200],[240,140,60],[140,240,160],[160,140,240]],'u1')
o=(pal[own]*(.35+.65*F.sum(0)[...,None])).astype('u1'); Image.fromarray(o).resize((N*12,N*12),0).save('placas/own.png')
