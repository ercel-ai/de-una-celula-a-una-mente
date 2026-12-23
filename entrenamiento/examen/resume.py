# python3 resume.py con.csv sin.csv examen.json [memoria.csv] : del registro caso a caso a las cifras. No redondea nada a mano.
import csv,gzip,json,os,sys,numpy as np
abre=lambda fn:open(fn) if os.path.exists(fn) else gzip.open(fn+'.gz','rt',encoding='utf8') # los registros van comprimidos
CH="ABCDEFGHIJKLMNÑOPQRSTUVWXYZ˜´¿3456789,.&?⊕ercl"; U=.9; NOMBRE={'⊕':'logotipo','˜':'tilde','´':'acento','.':'punto'}
def lee(fn):
    f=abre(fn); cab=f.readline().strip(); R=list(csv.DictReader(f)); g=lambda k,t=float:np.array([t(r[k]) for r in R])
    d={k:g(k) for k in('radio','quita','ops','base_parecido','base_perdida','parecido','perdida','error_alfa','visibles','repuesto')}; d.update({k:g(k,int) for k in('forma','rep','paso','se_lee_como')}); d['brazo']=g('brazo',str); return cab,d
def wil(k,n,z=1.96): p=k/n; c=(p+z*z/2/n)/(1+z*z/n); h=z*np.sqrt(p*(1-p)/n+z*z/4/n/n)/(1+z*z/n); return [round(float(c-h),4),round(float(c+h),4)]
def cif(p,**mas):
    n=len(p); k=int((p>=U).sum()); r=dict(casos=n,bien=k,bien_pct=round(100*k/n,1),bien_ic95=wil(k,n),media=round(float(p.mean()),4),**{f'p{q}':round(float(np.percentile(p,q)),4) for q in(5,10,25,50,75,90,95)},desde={str(u):round(100*float((p>=u).mean()),1) for u in(.95,.9,.85,.8,.7,.5)}); r.update(mas); return r
def paso(d,b,t,f=None): m=(d['brazo']==b)&(d['paso']==t); m=m if f is None else m&f; return m
def red(d):
    o={}
    for b,n in(('A','herida_en_100'),('B','sin_herida'),('C','herida_en_60')):
        if not (d['brazo']==b).any(): continue
        o[n]={}
        ps=sorted(set(d['paso'][d['brazo']==b]))
        for t in ps:
            m=paso(d,b,t); o[n][f'paso_{t}']=cif(d['parecido'][m],perdida=round(float(d['perdida'][m].mean()),5),error_alfa=round(float(d['error_alfa'][m].mean()),5),visibles=round(float(d['visibles'][m].mean()),1),se_lee_pct=round(100*float((d['se_lee_como'][m]==d['forma'][m]).mean()),1),**({} if b=='B' or t==ps[0] else dict(repuesto=round(float(d['repuesto'][m&(d['quita']>0)].mean()),4))))
        if b!='B':
            m=paso(d,b,ps[0]); o[n]['linea_base_herida_sin_actuar']=cif(d['base_parecido'][m],perdida=round(float(d['base_perdida'][m].mean()),5))
            z=paso(d,b,ps[1]); o[n]['arrasadas']=dict(que='heridas que no dejan ninguna célula visible',casos=int((d['base_parecido'][z]==0).sum()),vuelven=int(((d['base_parecido'][z]==0)&(d['parecido'][z]>=U)).sum()))
    o['por_radio']=[]
    for a in(4,6,8,10):
        f=(d['radio']>=a)&(d['radio']<a+2); q=lambda t:d['parecido'][paso(d,'A',t,f)]; o['por_radio'].append(dict(radio=[a,a+2],casos=len(q(200)),base=round(float(d['base_parecido'][paso(d,'A',200,f)].mean()),4),paso_200=round(float(q(200).mean()),4),paso_2000=round(float(q(2000).mean()),4),bien_200=int((q(200)>=U).sum()),bien_2000=int((q(2000)>=U).sum()),repuesto=round(float(d['repuesto'][paso(d,'A',200,f)].mean()),4)))
    F=[]
    for l in sorted(set(d['forma'])):
        f=d['forma']==l; v=lambda b,t:d['parecido'][paso(d,b,t,f)]; a=v('A',2000); F.append(dict(forma=int(l),letra=CH[l],nombre=NOMBRE.get(CH[l],CH[l]),casos=len(a),crece=round(float(v('A',100).mean()),4),herida=round(float(d['base_parecido'][paso(d,'A',100,f)].mean()),4),curada=round(float(v('A',200).mean()),4),final=round(float(a.mean()),4),final_sin_herida=round(float(v('B',2000).mean()),4),bien_crece=int((v('A',100)>=U).sum()),bien_curada=int((v('A',200)>=U).sum()),bien_final=int((a>=U).sum()),bien_final_sin_herida=int((v('B',2000)>=U).sum())))
    o['formas']=sorted(F,key=lambda x:x['final']); o['peores']=[x['nombre'] for x in o['formas'][:8]]; o['multiplicaciones_por_caso']=round(float(d['ops'][paso(d,'A',2000)].mean())*8192); return o
if __name__=='__main__':
    (ca,a),(cb,b)=lee(sys.argv[1]),lee(sys.argv[2]); m=paso(a,'A',2000); assert (a['forma'][m]==b['forma'][paso(b,'A',2000)]).all() and (a['radio'][m]==b['radio'][paso(b,'A',2000)]).all(); x,y=a['parecido'][m],b['parecido'][paso(b,'A',2000)]
    J=dict(umbral=U,por_que=open('UMBRAL.md').read(),protocolo='Una célula crece 100 pasos; se arranca un disco de radio 4 a 12 con el centro al azar sobre la forma; se la deja sola hasta el paso 2.000. Mismas heridas y mismas semillas de azar para las dos redes. Pesos en enteros de 16 bits y estado recortado a ±9, como en la página.',registros=[ca,cb],con=red(a),sin=red(b),cara_a_cara=dict(casos=len(x),mejor_con=int((x>y).sum()),mejor_sin=int((y>x).sum()),iguales=int((x==y).sum())))
    if len(sys.argv)>4: cm,mm=lee(sys.argv[4]); J['registros'].append(cm); J['memoria']=red(mm); z={t:(a['parecido'][paso(a,'A',t)],mm['parecido'][paso(mm,'A',t)]) for t in(200,2000)}; J['cara_a_cara_memoria']={str(t):dict(casos=len(p),mejor_con=int((p>q).sum()),mejor_memoria=int((q>p).sum()),iguales=int((p==q).sum())) for t,(p,q) in z.items()} # tercera red: memoria larga sin averías
    json.dump(J,open(sys.argv[3],'w'),ensure_ascii=False,indent=1)
    for n,o in[(k.upper(),J[k]) for k in('con','sin','memoria') if k in J]:
        print(n)
        for k in('herida_en_100','sin_herida','herida_en_60'):
            for t,v in o.get(k,{}).items():
                if 'media' in v: print(f"  {k:14s}{t:30s} n {v['casos']} media {v['media']:.3f} p10 {v['p10']:.2f} p50 {v['p50']:.2f} p90 {v['p90']:.2f} bien {v['bien']} ({v['bien_pct']}%) >=.8 {v['desde']['0.8']}% >=.7 {v['desde']['0.7']}% pérdida {v['perdida']:.4f} se lee {v.get('se_lee_pct')} repuesto {v.get('repuesto')}")
                else: print('  ',t,v)
        for r in o['por_radio']: print('  ',r)
        print('   peores',[(f['letra'],f['crece'],f['herida'],f['curada'],f['final']) for f in o['formas'][:8]]); print('   mejores',[(f['letra'],f['final']) for f in o['formas'][-6:]])
    print(J['cara_a_cara'],J.get('cara_a_cara_memoria'))
