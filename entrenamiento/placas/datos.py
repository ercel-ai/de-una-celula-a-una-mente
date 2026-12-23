# datos-placas.js: lo que mide mide_placas.cpp, para «Los datos»
import json,base64,sys
o={}
for n in('con','sin'):
    d=json.load(open(f'globo/placas/{n}.json'))
    o[n]={k:[round(x*100) for x in d[k]] for k in('p100','herida','p200','p2000')};o[n]['repuesto']=round(100*sum(d['repuesto'])/64)
    o[n]['bien']={k:sum(x>=.9 for x in d[k]) for k in('p100','p2000')};o[n]['media']={k:round(sum(d[k])/64,2) for k in('p100','herida','p200','p2000')}
    if n=='con': o[n]['g']=[base64.b64encode(bytes(q)).decode() for q in d['dibujos']]
o['minutos']=7.4;o['que']='El símbolo, en nueve placas: cada una nace de su célula y tiene sus 128 números. La red compartida no se tocó. 64 veces, con las reglas del examen: 100 pasos, una herida de 4 a 12 células de radio y 1.900 pasos más.'
open(sys.argv[1],'w').write('// El símbolo de Ercel en nueve placas. Lo escribe entrenamiento/ercel/placas/datos.py desde mide_placas.cpp.\nObject.assign((window.DATOS??={}).crece??={},{placas:'+json.dumps(o,ensure_ascii=False,separators=(',',':'))+'});\n')
print({n:(o[n]['bien'],o[n]['media'],o[n]['repuesto']) for n in('con','sin')})
