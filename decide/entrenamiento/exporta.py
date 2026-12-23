# pesos y motor -> .js con base64. uso: exporta.py r/a.bin [fotos...]
import sys,struct,base64,json,glob,array
D1,D2,DG,DV,K,ND=64,int(__import__('os').environ.get('D2','32')),64,64,16,32
B=[ND*D1,ND*D1,3*ND*D1,3*64*D1,64*D1,20*D1,32*D1,3*D1,D1*D2,D2,D2*DG,3*DG,D2*D2,DG*D2,D2,4*D2*DV,3*DV,DV,16,2*D2*K,2*ND*K,8*K,ND*K,2*D2,16]
NP=sum(B)
def lee(f):
    b=open(f,'rb').read(); n=NP*4; a=array.array('f',b[:n]); t=b[-32:]; it,p,j,e=struct.unpack('<qddd',t); return a,it,p,j,e
def empaca(f,bits):
    a,it,p,j,e=lee(f); o=0; bl=[]; q=array.array('b' if bits==8 else 'h'); M=127 if bits==8 else 32767
    for n in B:
        s=max(1e-9,max(abs(x) for x in a[o:o+n]))/M; bl.append([n,float('%.6g'%s)]); q.extend(max(-M,min(M,round(x/bl[-1][1]))) for x in a[o:o+n]); o+=n
    return dict(partidas=round(p),jugadas=round(j),bits=bits,bloques=bl,b64=base64.b64encode(q.tobytes()).decode())
fs=sys.argv[2:]+[sys.argv[1]]
fotos=[empaca(f,16 if i==len(fs)-1 else 8) for i,f in enumerate(fs)]
open('web/decide-pesos.js','w').write('// Los números entrenados: cada foto es la red en un momento de su aprendizaje.\nconst RED_DECIDE='+json.dumps(dict(fotos=fotos),separators=(',',':'))+';\n')
open('web/decide-motor.js','w').write('// Motor (motor.cpp) compilado a WebAssembly.\nconst DECIDE_MOTOR="'+base64.b64encode(open('web/motor.wasm','rb').read()).decode()+'";\n')
print(NP,[ (x['partidas'],len(x['b64'])) for x in fotos])
# el código que enseña la página, copiado de las fuentes: lo que hay entre las marcas //<ver y //ver>
import re,textwrap
def ver(f,n):
    t=re.search(r'//<ver '+n+r'\n(.*?)\n\s*//ver>',open(f).read(),re.S).group(1); t=textwrap.dedent(t); l=t.split('\n')
    assert len(l)<=26 and max(map(len,l))<=84,(n,len(l),max(map(len,l)),max(l,key=len)); return t
open('web/decide-motor.js','a').write('// Trozos literales de arbol.h y cerebro.h, los que se compilan.\nconst DECIDE_CODIGO='+json.dumps(dict(busqueda=ver('arbol.h','busqueda'),red=ver('cerebro.h','red')),ensure_ascii=False)+';\n')
# el examen que se repite en el aparato de quien mira
open('web/decide-motor.js','a').write('// El examen: generador de mundos, solución exacta, red y búsqueda (examen_web.cpp).\nconst DECIDE_EXAMEN="'+base64.b64encode(open('web/examen.wasm','rb').read()).decode()+'";\n')
