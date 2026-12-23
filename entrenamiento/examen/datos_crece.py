# python3 datos_crece.py : del registro y del examen a datos.js. Todas las cifras salen de los ficheros; aquí no se escribe ninguna a mano.
import json,re,csv,glob,base64,collections,os,numpy as np
from dibuja import caso
RED=dict(con='../red-ercel-30000.bin',sin='../sin-averias-30000.bin')
SD=np.load('../targets.npz')['S']
from resume import CH,NOMBRE,abre,lee,paso,U
lee_csv=lee # «lee» se reutiliza más abajo para «se lee como su letra»
J=json.load(open('examen.json')); C,Z=J['con'],J['sin']; T=np.load('../targets.npz')['T']; US=[i for i,x in enumerate(np.fromfile('../peso.bin','<f4')) if x>0]
es=lambda v,d=2:f'{v:,.{d}f}'.replace(',','_').replace('.',',').replace('_','.')
nom=lambda c:NOMBRE.get(c,c)
# --- reloj del entrenamiento: el registro son dos tiradas seguidas y la segunda pone el reloj a cero
def registro(fn):
    v=[];m=[];p=[];s=[];it=[];suma=ult=0; corte=None
    for l in open(fn):
        if l.startswith('sigo desde'): suma+=ult; ult=0; corte=int(l.split()[-1]); continue
        g=re.match(r'(\d+) perdida ([\d.]+) semilla ([\d.]+) ([\d.]+)s/it ([\d.]+)m',l)
        if g: v.append(int(g[1])); p.append(float(g[2])); s.append(float(g[3])); it.append(float(g[4])); ult=float(g[5]); m.append(suma+ult)
    # minutos con más decimales que el registro: suma de segundos por vuelta
    fino=np.cumsum(np.array(it)*100/60); return dict(v=np.array(v),m=fino,reloj=np.array(m),p=np.array(p),s=np.array(s),it=np.array(it),corte=corte)
c,s=registro('../registros/c.log'),registro('../registros/s.log'); mreg=registro('../registros/m.log') if os.path.exists('../registros/m.log') else None
def frenazos(r): # tramos de 100 vueltas que tardaron más del triple que la mediana de su tirada: la máquina estaba a otra cosa
    out=0
    for m in(r['v']<=r['corte'],r['v']>r['corte']): x=r['it'][m]; q=np.median(x); out+=float((x[x>3*q]-q).sum()*100/60)
    return out
def junta(r,k,n=2): m=len(r[k])//n*n; return [round(float(x),5) for x in r[k][:m].reshape(-1,n).mean(1)]
def cuando(r,v): return round(float(np.interp(v,r['v'],r['m'])),1)
# --- dibujos: cada byte es una célula, los 4 bits altos la opacidad y los 4 bajos el tono
def emp(a,h): return base64.b64encode((np.round(np.clip(a,0,1)*15).astype('u1')<<4|np.round(np.clip(h,0,1)*15).astype('u1')).tobytes()).decode()
obj=lambda l:emp(T[l,...,0],T[l,...,2])
CLAVE={100:'antes',-100:'herida',200:'curada',2000:'final'}
def dib(red,l,r,brazo='A'): o,d=caso(RED[red],l,r,brazo,1,'100,200,2000'); return {CLAVE[k]:emp(*v) for k,v in d.items()}
_,A=lee('casos_con.csv'); _,B=lee('casos_sin.csv')
def tipico(d,l,t=2000): # la repetición que cae en el medio, para no elegir a dedo
    m=paso(d,'A',t,d['forma']==l); o=np.argsort(d['parecido'][m]); return int(d['rep'][m][o[len(o)//2]])
def val(d,l,r,t): m=paso(d,'A',t,(d['forma']==l)&(d['rep']==r)); return round(float(d['parecido'][m][0]),3)
def muestra(l,r,red='con'):
    d=A if red=='con' else B; return dict(letra=CH[l],nombre=nom(CH[l]),repeticion=r,radio=round(float(d['radio'][paso(d,'A',200,(d['forma']==l)&(d['rep']==r))][0]),1),parecido=dict(antes=val(d,l,r,100),curada=val(d,l,r,200),final=val(d,l,r,2000)),**dib(red,l,r))
# --- el examen a lo largo del entrenamiento: las mismas 144 heridas (4 por forma) en cada momento guardado
def evol(let):
    r={'c':c,'s':s,'m':mreg}[let]; o=[]
    for f in glob.glob('hitos/[p%s]*[0-9].csv.gz'%let):
        v=int(re.search(r'(\d+)\.csv',f)[1]); _,d=lee_csv(f[:-3]); q=lambda t:d['parecido'][(d['paso']==t)&(d['rep']<4)]; assert len(q(200))==144; o.append((v,cuando(r,v),*[round(float(q(t).mean()),4) for t in(100,200,1000)],len(q(200))))
    return sorted(o)
Ec,Es=evol('c'),evol('s')
g=lambda o,k,t:o[k][f'paso_{t}']; HA,HB='herida_en_100','sin_herida'; base=C[HA]['linea_base_herida_sin_actuar']; n=g(C,HA,2000)['casos']; rep=n//len(US)
if not os.environ.get('ENSAYO'): assert all('vuelta 30000' in x for x in J['registros']) and c['v'][-1]==s['v'][-1]==30000 and rep>=64,'esto no son las redes finales'
cf=lambda q,o,**m:dict(que=q,valor=round(o['media'],3),min=round(o['p10'],3),max=round(o['p90'],3),bien=o['bien'],casos=o['casos'],**m)
# --- el ensayo del orden: con averías desde la primera vuelta, o primero crecer
def crece60(fn): R=[r for r in csv.DictReader(l for l in abre(fn) if l[0]!='#') if r['paso']=='60']; p=np.array([float(r['parecido']) for r in R]); return round(float(p.mean()),3),len(p)
(o1,on),(o0,_)=crece60('orden_despues.csv'),crece60('orden_desde_cero.csv')
# --- dónde falla
conf=collections.Counter(); m=paso(A,'A',2000)
for f,k in zip(A['forma'][m],A['se_lee_como'][m]):
    if f!=k: conf[(CH[f],CH[k])]+=1
F={f['letra']:f for f in C['formas']}; peor=[f for f in C['formas']][:6]; GR=C['por_radio'][-1]; PE=C['por_radio'][0]
arr=C[HA]['arrasadas']
exec(compile(open('frases.py').read(),'frases.py','exec')) # las frases, con las cifras de arriba
cuerpo=json.dumps(D,ensure_ascii=False,separators=(',',':'))
open('datos.js','w').write("""// Generado por datos_crece.py a partir de c.log, s.log, p.log y examen.json. No editar a mano.
// Dibujos (el objetivo de cada forma está en aprendio.muestra): base64 de 1.600 bytes (40x40 células, por filas). byte>>4 es la opacidad (0 a 15); byte&15, el tono, de azul (0) a hielo (15).
{const D="""+cuerpo+""";
const n=x=>(x/100).toLocaleString('es-ES',{minimumFractionDigits:2});
for(const k of ['ensayo','ensayoCura','ensayoLee'])D[k].caso=i=>{const c=D.casos,t=k==='ensayoCura'?'curada':'final';return`${c.nombres[i/c.repeticiones|0]}, herida ${i%c.repeticiones+1}<br>Parecido <b>${n(c.con[t][i])}</b><br>Sin averías ni memoria larga, <b>${n(c.sin[t][i])}</b>`};
Object.assign((window.DATOS??={}).crece??={},D)}
""")
print('datos.js',len(open('datos.js').read())//1024,'KB'); print(json.dumps({k:v for k,v in D.items() if k not in('aprendio','curva','trayectoria','porForma','porRadio','casos','ensayo','ensayoCura','ensayoLee')},ensure_ascii=False,indent=1)[:9000])
