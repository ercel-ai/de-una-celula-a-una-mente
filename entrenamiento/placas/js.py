# junta sitio, semillas y genes de las nueve placas en placas.js: python3 placas/js.py con.bin sin.bin|- salida.js
import numpy as np,sys,base64,json
sys.path.insert(0,'.')
from mira import carga
z=np.load('placas/placas.npz');own=z['own'];N=own.shape[0];O=z['O'];S=z['S']
def g(f):
    G=carga(f)[3][46:55].ravel();e=float(np.abs(G).max()/32767);return {'b':base64.b64encode(np.round(G/e).astype('<i2').tobytes()).decode(),'e':e}
anillo=[1,3,5,7,9,8,6,4,2];orden=[anillo.index(i+1) for i in range(9)]
d={'n':N,'o':(N-40)//2,'sitio':''.join(map(str,own.ravel())),'sem':[[int(S[i][0]+O[i][0]),int(S[i][1]+O[i][1])] for i in range(9)],'orden':orden,'con':g(sys.argv[1])}
if sys.argv[2]!='-': d['sin']=g(sys.argv[2])
open(sys.argv[3],'w').write('// Las nueve placas del símbolo de Ercel: el sitio de cada una, su primera célula y sus 128 números. La red compartida es la de red.js, sin tocar.\nwindow.PLACAS='+json.dumps(d,separators=(',',':'))+';\n')
