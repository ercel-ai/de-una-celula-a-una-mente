# python3 exporta_sin.py s.bin -> ../web/sin-averias.js : la red del ensayo de ablación, en el mismo formato que un hito
import numpy as np,json,base64,sys
H=128;us=[i for i,x in enumerate(np.fromfile('peso.bin','<f4')) if x>0]
f=np.fromfile(sys.argv[1],'<f4',count=48*H+H+H*16+64*H);v=int(np.frombuffer(open(sys.argv[1],'rb').read()[-8:],'<i8')[0]);G=f[48*H+H+H*16:].reshape(-1,H)[us].ravel()
q=[];e=[]
for a in (f[:48*H],f[48*H:48*H+H],f[48*H+H:48*H+H+H*16],G): s=float(np.abs(a).max()/32767) or 1.;q.append(np.round(a/s).astype('<i2'));e.append(s)
open('../web/sin-averias.js','w').write('// La misma red, entrenada las mismas vueltas pero sin averías ni memoria larga. Es el ensayo que se ve al «quitarle la escuela de averías».\nwindow.SIN_AVERIAS='+json.dumps(dict(v=v,e=e,b=base64.b64encode(np.concatenate(q).tobytes()).decode()))+';\n');print('vuelta',v)
