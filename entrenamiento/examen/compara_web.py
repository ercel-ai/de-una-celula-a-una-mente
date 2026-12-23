# python3 compara_web.py web.json : lo que da escribe-examen.js en Node frente a examen.cpp, en los mismos casos y contra los 2.304
import json,sys,numpy as np
from resume import lee,paso,U
W=json.load(open(sys.argv[1])); sal=dict(semilla=W['semilla'],casos=len(W['casos']),filas=[])
for red in('con','sin'):
    _,d=lee(f'casos_{red}.csv'); ix={(f,r,t):p for f,r,t,p in zip(*[d[k][d['brazo']=='A'] for k in('forma','rep','paso','parecido')])}; bs={(f,r):b for f,r,b in zip(*[d[k][paso(d,'A',100)] for k in('forma','rep','base_parecido')])}; lz={(f,r):a==f for f,r,a in zip(*[d[k][paso(d,'A',2000)] for k in('forma','rep','se_lee_como')])}
    for k,t in(('antes',100),('herida',-1),('curada',200),('final',2000)):
        w=np.array([c[red][k] for c in W['casos']]); m=np.array([bs[c['forma'],c['rep']] if t<0 else ix[c['forma'],c['rep'],t] for c in W['casos']]); tod=np.array(list(bs.values())) if t<0 else d['parecido'][paso(d,'A',t)]
        fo=np.array([c['forma'] for c in W['casos']]); esp=np.array([ (np.array([v for (f,r),v in bs.items() if f==x]) if t<0 else d['parecido'][paso(d,'A',t,d['forma']==x)]) for x in fo],dtype=object); se=np.sqrt(sum(np.var(e.astype(float)) for e in esp))/len(w) # margen del azar con ese reparto de letras
        r=dict(red=red,momento=k,web=round(float(w.mean()),4),nativo_mismos=round(float(m.mean()),4),nativo_todos=round(float(tod.mean()),4),margen95=round(float(1.96*se),4),bien_web=round(100*float((w>=U).mean()),1),bien_nativo=round(100*float((tod>=U).mean()),1)); r['dentro']=bool(abs(r['web']-r['nativo_todos'])<=r['margen95']+1e-9); sal['filas'].append(r); print(r)
    a=np.mean([c[red]['seLee'] for c in W['casos']]); print(red,'se lee web %.3f nativo %.3f'%(a,np.mean(list(lz.values())))); sal['se_lee_'+red]=[round(float(a),4),round(float(np.mean(list(lz.values()))),4)]
json.dump(sal,open('comprobacion_web_%d.json'%W['semilla'],'w'),indent=1)
