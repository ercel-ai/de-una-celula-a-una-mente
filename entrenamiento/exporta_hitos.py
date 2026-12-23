# python3 exporta_hitos.py  -> ../web/hitos.js : la misma red en varios momentos de su entrenamiento
import numpy as np,json,base64,glob,re
H=128;us=[i for i,x in enumerate(np.fromfile('peso.bin','<f4')) if x>0];sal=[]
log={int(l.split()[0]):float(l.split()[5][:-4]) for l in open('registros/c.log') if ' perdida ' in l} # segundos por ronda en cada tramo de 100
reloj=lambda v:sum(100*min(t,.075) for k,t in log.items() if k<=v)/60 # aproximado: las dos redes entrenaban a la vez
vs={int(np.frombuffer(open(f,'rb').read()[-8:],'<i8')[0]):f for f in glob.glob('momentos/h*.bin')}
for h in sorted(vs):
    f=np.fromfile(vs[h],'<f4',count=48*H+H+H*16+64*H); G=f[48*H+H+H*16:].reshape(-1,H)[us].ravel()
    bl=[f[:48*H],f[48*H:48*H+H],f[48*H+H:48*H+H+H*16],G]; q=[];e=[]
    for a in bl: s=float(np.abs(a).max()/32767) or 1.; q.append(np.round(a/s).astype('<i2')); e.append(s)
    sal.append(dict(v=h,m=round(reloj(h),2),e=e,b=base64.b64encode(np.concatenate(q).tobytes()).decode()))
open('../web/hitos.js','w').write('// La misma red en distintos momentos de su entrenamiento.\nconst HITOS='+json.dumps(sal)+';\n');print(len(sal),'hitos',sum(len(x['b']) for x in sal)//1024,'KB')
