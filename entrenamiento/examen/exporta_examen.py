# python3 exporta_examen.py con.bin sin.bin salida.js : las dos redes y las formas, para el examen del navegador.
# Las redes van como en red.js (enteros de 16 bits con su escala por bloque); las formas, un bit por célula.
import numpy as np,json,base64,sys
CH="ABCDEFGHIJKLMNÑOPQRSTUVWXYZ˜´¿3456789,.&?⊕ercl"; H=128
D=np.load('../targets.npz'); N,S=D['T'].shape[:2]; us=[i for i,x in enumerate(np.fromfile('../peso.bin','<f4')) if x>0]
def red(src):
    f=np.fromfile(src,'<f4',count=48*H+H+H*16+64*H); q=[];b=[];o=0
    for n in [48*H,H,H*16,N*H]:
        a=f[o:o+n]; e=float(np.abs(a).max()/32767); q.append(np.round(a/e).astype('<i2')); b.append([n,e]); o+=n
    return dict(H=H,S=int(S),bloques=b,vueltas=int(np.frombuffer(open(src,'rb').read()[-8:],'<i8')[0]),b64=base64.b64encode(np.concatenate(q).tobytes()).decode())
if __name__=='__main__':
    con,sin,sal=sys.argv[1:4]; m=np.packbits(D['T'][us][...,0]>.5,axis=None,bitorder='little')
    ob=dict(S=int(S),letras=CH,usadas=us,sem=D['S'].tolist(),mascara=base64.b64encode(m.tobytes()).decode())
    open(sal,'w').write('// Lo que necesita escribe-examen.js: la red con averías y memoria larga, la misma sin ellas, y las formas que tienen que salir.\nwindow.ESCRIBE_CON='+json.dumps(red(con))+';\nwindow.ESCRIBE_SIN='+json.dumps(red(sin))+';\nwindow.ESCRIBE_OBJETIVOS='+json.dumps(ob,ensure_ascii=False)+';\n')
