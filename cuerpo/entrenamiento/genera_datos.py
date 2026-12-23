# Junta lo medido (motor/d_*.json, cuadernos del entrenamiento) en datos.js para el respaldo
import json,re,glob,os
S='./';M=S+'motor/'
J=lambda n:json.load(open(M+n))
ex,su,cu,po,pa,co,ct=[J('d_%s.json'%n) for n in 'examen suelos curva posturas pasos corta controles'.split()]
# cuadernos de los cinco tramos que quedaron en la red final: minuto en que empieza cada uno y hora de reloj
tr=[('f',0),('g',5.7),('h',10.0),('k',12.0),('k2',18.0)]
pts=[]
for n,o in tr:
    for l in open(M+'run/%s.log'%n):
        g=re.search(r'([\d.]+)M.*? 5:(-?[\d.]+) .*suelta (-?[\d.]+).*min ([\d.]+)',l)
        if g: pts.append((round(o+float(g[4]),1),float(g[2]),float(g[3]),float(g[1])))
V=lambda k,d=ex:d[k]
def fila(que,k,d=ex,**m):
    r=d[k];return dict(que=que,valor=r['media'],mediana=r['mediana'],min=r['min'],max=r['max'],p10=r['p10'],p90=r['p90'],casos=r['casos'],parados=r['parados'],valores=r['valores'],**m)
T=lambda f:[json.loads(l[8:]) for l in open(S+f) if l.startswith('tiempos')][0]
arma,armaOff,armaMu,vu,vuOff,vuMu,vuLe=[T(f) for f in ('d_arma.txt','d_arma_off.txt','d_arma_mudos.txt','d_vuelta.txt','d_vuelta_off.txt','d_vuelta_muda.txt','d_vuelta_lejos.txt')]
def monta(que,v,total,espera,nota,limite):
    b=[t for t in v if t<90];return dict(que=que,bien=len(b),total=total,mediana=med(b),min=min(b),max=max(b),unidad='s',espera=espera,limite=limite,antes=dict(hasta=9,bien=sum(t<=9 for t in b),que='antes de que el imán empiece a alcanzar más'),valores=b,nota=nota)
med=lambda v:round(sorted(v)[len(v)//2-1]/2+sorted(v)[len(v)//2]/2,1)
es=lambda x,d=2:('%.*f'%(d,x)).replace('.',',')
c=ex
N=192
dec=[dict(problema='Quince o más piezas tienen que ponerse de acuerdo sin que nadie mande.',
 decision='Cada pieza lee la memoria de las que toca. Nada más.',
 con=V('sorteados_5')['media'],sin=V('sorteados_sin')['media'],unidad='m/s',casos=N,que='velocidad media, si se le pide 1 m/s',
 valoresCon=V('sorteados_5')['valores'],valoresSin=V('sorteados_sin')['valores'],
 nota='Es la misma red, ya entrenada, con el cable cortado: no otra entrenada sin mensajes. Sin ellos, %d de %d casi se paran. Y no basta con que llegue algo: con los mensajes de otro cuerpo va a %s.'%(V('sorteados_sin')['parados'],N,es(ct['ajenos']['media'])),
 control=dict(que='con los mensajes de otro cuerpo',valor=ct['ajenos']['media'],parados=ct['ajenos']['parados'],valores=ct['ajenos']['valores']),
 grados=[dict(oye=float(k[7:]),v=co[k]['media'],parados=co[k]['parados'],casos=48) for k in co if k.startswith('nervio')],
 alCortar=dict(ejex='segundos',ejey='m/s',corta=6,devuelve=9,x=[p[0] for p in co['corta']],y=[p[1] for p in co['corta']],alto=[p[2] for p in co['corta']],casos=48))]
if os.path.exists(M+'d_ensayos.json'):
    E=J('d_ensayos.json');dec+=E.get('decisiones',[])
    if 'notaMensajes' in E: dec[0]['nota']+=' '+E['notaMensajes']
    if 'desdeCero' in E: dec[0]['desdeCero']=E['desdeCero']
dec.append(dict(problema='Con las rodillas cruzadas, la red nueva se queda quieta si no tantea.',decision='Se le deja el mismo punto de azar con el que practicó: 0,165 en cada gesto.',con=V('sorteados_cruz2')['media'],sin=V('sorteados_cruz2seco')['media'],unidad='m/s',casos=N,que='velocidad media con las rodillas cruzadas, tras volver a practicar',valoresCon=V('sorteados_cruz2')['valores'],valoresSin=V('sorteados_cruz2seco')['valores'],nota='Con las rodillas bien, la red de siempre no necesita azar.'))
F=[fila('5 patas','sorteados_5'),fila('Recién perdida una','sorteados_quita1'),fila('Recién perdidas dos','sorteados_quita2'),fila('Recién perdidas tres','sorteados_quita3'),
 fila('Sin mensajes entre piezas','sorteados_sin'),fila('Con los mensajes de otro cuerpo','ajenos',ct),fila('Rodillas cruzadas, sin practicar','sorteados_cruz'),fila('Rodillas cruzadas y 13 minutos más de práctica','sorteados_cruz2'),
 fila('6 patas','sorteados_6'),fila('4 patas de nacimiento','sorteados_4'),fila('3 patas de nacimiento','sorteados_3'),fila('Hielo','sorteados_hielo'),fila('Gravedad de la Luna','sorteados_luna'),fila('Empieza volcada','sorteados_volcada'),
 fila('Cuestas sorteadas, de suaves a fuertes','mezcla',ct),fila('Cuestas sorteadas, sin mensajes','mezcla_sin',ct),fila('Colinas','suelo_colinas',su),fila('Escalones','suelo_escalones',su)]
D=dict(frase='Aprende a andar y se vuelve a montar.',
 cifras=[dict(v='1.536',que='cuerpos practicando a la vez'),dict(v='25 días',que='de práctica simulada en 32 minutos'),dict(v='8.690',que='números, los mismos en cada pieza del cuerpo')],
 aprendio=dict(texto='No ha visto a nadie andar. Practicó con cuerpos sorteados de 3 a 6 patas, de distinto tamaño y fuerza, en llano, cuestas, escalones y hielo, con empujones y patas que se caían. Se le premia por ir hacia donde se le pide, alta y derecha, y se le resta por arrastrar los pies y malgastar fuerza. Los pasos no se los ha dibujado nadie.',
  muestra=dict(tipo='posturas',orden='centro x,y,z y, por pata, cadera, rodilla, tobillo y pie; en centímetros',fps=po['posturas'][0]['fps'],momentos=[dict(min=p['min'],cuadros=p['cuadros']) for p in po['posturas']])),
 curva=[dict(nombre='andar',x=[p[0] for p in pts],y=[round(p[1]*100) for p in pts],millones=[p[3] for p in pts],ejex='minutos de entrenamiento',ejey='% de la velocidad que se le pide, con 5 patas',
   marcas=[dict(x=3.6,t='empiezan las cuestas y los empujones'),dict(x=10,t='entran patas sueltas'),dict(x=12,t='cambia cómo se puntúa a las patas sueltas'),dict(x=18,t='menos azar en los gestos')],
   fecha='23 de diciembre de 2026, de 15:57 a 16:36 (hora universal)',
   nota='Del cuaderno del entrenamiento, medido mientras practica: con azar en los gestos y un terreno que se va complicando, por eso no llega al 100. Son los cinco tramos que quedaron en la red final; los intentos descartados no están aquí, están en los registros.'),
  dict(nombre='pata suelta',x=[p[0] for p in pts],y=[p[2] for p in pts],ejex='minutos de entrenamiento',ejey='metros por segundo de una pata suelta',marcas=[dict(x=12,t='cambia cómo se puntúa a las patas sueltas')],nota='El mismo cuaderno. Hasta el minuto 12 la pata suelta no aprendía nada. En ese minuto se cambiaron cuatro ajustes a la vez, así que no sabemos cuál lo arregló.'),
  dict(nombre='rodillas cruzadas',x=[p['min'] for p in cu['cruzadas']],y=[p['v'] for p in cu['cruzadas']],p10=[p['p10'] for p in cu['cruzadas']],p90=[p['p90'] for p in cu['cruzadas']],ejex='minutos de práctica con las rodillas cruzadas',ejey='metros por segundo',marcas=[],fecha='23 de diciembre de 2026, de 16:41 a 16:56 (hora universal)',nota='Medido después, sobre los pesos guardados: 48 cuerpos en cada punto, se pide 1 m/s, con el azar que se le deja puesto.'),
  dict(nombre='sin azar, en llano',x=[p['min'] for p in cu['curva']],y=[p['v'] for p in cu['curva']],p10=[p['p10'] for p in cu['curva']],p90=[p['p90'] for p in cu['curva']],parados=[p['parados'] for p in cu['curva']],ejex='minutos de entrenamiento',ejey='metros por segundo, si se le pide 1',marcas=[],nota='Los pesos guardados, examinados después sin azar en los gestos y en llano: 48 cuerpos en cada punto. A mitad de camino hay redes que sin ese azar se quedan quietas (minutos 18 y 28).')],
 decisiones=dec,
 examen=dict(pregunta='¿A qué velocidad va si se le pide 1 metro por segundo?',unidad='m/s',
  condiciones='192 cuerpos por caso, sorteados con semillas que no se usaron al practicar: tamaño (de 0,85 a 1,15 veces), largo de cada tramo (de 0,82 a 1,2), sitio de cada pata, fuerza (de 0,85 a 1,2) y roce con el suelo (de 0,5 a 1,2); el peso sale de las medidas. Son los mismos márgenes con los que practicó. Suelo llano salvo donde se dice, sin azar en los gestos (menos en «rodillas cruzadas y 13 minutos más»). Se les deja arrancar 6 segundos y se mide durante 10; con patas recién perdidas, de los 2 a los 10 segundos después. «Casi parados»: menos de 0,2 m/s. Cada punto es un cuerpo.',
  filas=F,
  montaje=[monta('Desmontada entera, se vuelve a montar',arma,100,2.4,'Los primeros 2,4 segundos las patas no se pueden enganchar. La dirección hacia el cuerpo y el imán que engancha a medio metro se los damos hechos. A partir de los 9 segundos el imán alcanza cada vez más, hasta 0,9 metros, para que nadie se quede fuera.',30),
   monta('Lo mismo, con los mensajes cortados',armaMu,100,2.4,'La misma red, sin mensajes entre piezas. Ninguna se rehace en los primeros 9 segundos: las que lo logran después es con el imán ensanchado y los empujones del programa.',30),
   monta('Lo mismo, con la red de las patas apagada',armaOff,100,2.4,'Control: mismo imán y mismo programa, patas sin red. Tampoco se rehace ninguna en los primeros 9 segundos. Los tiempos son de las que lo consiguieron en 30.',30),
   monta('Le arrancan una pata y la pata vuelve',vu,100,5,'Los primeros 5 segundos no se puede enganchar. A los 4,4 segundos el cuerpo también va a su encuentro. Mirado cada medio segundo.',40),
   monta('Lo mismo, con los mensajes cortados',vuMu,100,5,'La misma red, sin mensajes entre piezas.',40),
   monta('Lo mismo, con la red de esa pata apagada',vuOff,100,5,'Control: el cuerpo va a buscarla y el imán hace casi todo. La red de la pata no es imprescindible aquí: ahorra tiempo.',40),
   monta('Si el cuerpo se va tras una luz lejana, la pata lo alcanza',vuLe,100,5,'La luz está a 30 metros y el cuerpo no espera.',40)],
  pasos=dict(que='Qué patas pisan, 30 veces por segundo durante 5 segundos',antes=pa['pasos']['antes'],despues=pa['pasos']['despues'],quitada=pa['pasos']['quitada'])),
 falla=[dict(t='Con dos patas menos, %d de %d casi se paran.'%(c['sorteados_quita2']['parados'],N),muestra=dict(tipo='posturas',que='la que peor salió de 48: %s m/s'%es(po['peor2']['v']),sueltas=po['peor2']['sueltas'],fps=po['peor2']['fps'],cuadros=po['peor2']['cuadros'])),
  dict(t='En colinas va a %s m/s y %d de %d casi se paran.'%(es(su['suelo_colinas']['media']),su['suelo_colinas']['parados'],N)),
  dict(t='Recién perdida una pata la mayoría sigue, pero %d de %d casi se paran.'%(c['sorteados_quita1']['parados'],N)),
  dict(t='Con dos patas de nacimiento no sabe andar: %s m/s.'%es(c['sorteados_2']['media'])),
  dict(t='Si el cuerpo se va tras una luz a 30 metros y no espera a su pata, %d de 100 no lo alcanzan en 40 segundos.'%(100-len(vuLe))),
  dict(t='No es un robot: vive en una física simulada y se le da hecha la dirección de la luz. La pata suelta sabe dónde está su cuerpo y se engancha con un imán que, pasados 9 segundos, alcanza más. Si una pata o un cuerpo se atascan, el programa los empuja.')],
 coste=dict(minutos=32,minutosExtra=13.5,nucleos=4,maquina='cuatro núcleos de un procesador de servidor, sin tarjeta gráfica',numeros=8690,kb=17,multiplicaciones=dict(porCriatura=251566,red=136704,fisica=114862,que='por decisión, 30 veces por segundo, con 5 patas y 6 huecos aparte')),
 fuentes=['Repetir la misma red en cada pieza del cuerpo: Pathak y otros (NeurIPS 2019) y Huang, Mordatch y Pathak (ICML 2020).','Hablar solo con los vecinos: Mordvintsev y otros (Distill, 2020).','El método de aprendizaje, PPO: Schulman y otros (2017). Con muchas copias a la vez: Rudin y otros (2021).','La física: pasos pequeños de Macklin y otros (2019) y uniones blandas de Erin Catto (2024).','Los datos: medidos con entrenamiento/datos.mjs sobre el mismo motor que corre en la página. Registros en entrenamiento/registros/.'])
D['coste']['multiplicaciones']['que']='por decisión de una criatura de 5 patas, 30 decisiones por segundo; contadas una a una'
s='// Datos medidos de «La que anda». Los escribe genera_datos.py a partir de lo que mide entrenamiento/datos.mjs y de los cuadernos.\n(window.DATOS??={}).cuerpo='+json.dumps(D,ensure_ascii=False,separators=(',',':'))+';\n'
open(S+'cuerpo/datos.js','w').write(s);print(len(s),'puntos',len(pts),'arma',med(arma),sorted(arma),'vuelta',med(vu));print(json.dumps([{k:v for k,v in f.items() if k!='valores'} for f in F],ensure_ascii=False)[:1800])
