import numpy as np,sys,json,base64
src,H=sys.argv[1],int(sys.argv[2]); D=np.load('targets.npz'); N,S=D['T'].shape[:2]
f=np.fromfile(src,'<f4',count=48*H+H+H*16+64*H); bl=[48*H,H,H*16,N*H]; o=0; q=[];b=[]
for n in bl:
    a=f[o:o+n]; e=float(np.abs(a).max()/32767); q.append(np.round(a/e).astype('<i2')); b.append([n,e]); o+=n
it=int(np.frombuffer(open(src,'rb').read()[-8:],'<i8')[0])
from targets import CH
us=[i for i,x in enumerate(np.fromfile('peso.bin','<f4')) if x>0]
out=dict(usadas=us,H=H,S=int(S),letras=CH,w=[round(float(x),1) for x in D['W']],sem=D['S'].tolist(),bloques=b,vueltas=it,b64=base64.b64encode(np.concatenate(q).tobytes()).decode())
open('../web/red.js','w').write('// Los números de la red, entrenados desde cero. Enteros de 16 bits con su escala por bloque.\nconst RED='+json.dumps(out,ensure_ascii=False)+';\n'); print('vueltas',it,'bytes',len(out['b64'])*3//4)
