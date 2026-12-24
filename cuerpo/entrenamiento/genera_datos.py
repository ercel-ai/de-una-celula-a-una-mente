# Junta lo medido (d_*.json, montaje/ y los cuadernos del entrenamiento) en datos.js, los datos del respaldo. python3 genera_datos.py [salida.js]
import os,re,sys
from rutas import J,busca,SALIDA
ex,su,cu,cz,po,pa,co,ct,pv=[J('d_%s.json'%n) for n in 'examen suelos curva cruzadas posturas pasos corta controles primera'.split()]
FA=J('RED.json');MO=lambda n:J('mon/%s.json'%n,'%s.json'%n);N=192;NV=96
es=lambda x,d=2:('%.*f'%(d,x)).replace('.',',')
V=lambda k,d=ex:d[k];mm=lambda k,d=ex:es(d[k]['media']);pp=lambda k,d=ex:d[k]['parados']
# cuadernos de los tramos que quedaron en la red final: minuto en que empieza cada uno y hasta qué decisión se usa
pts=[]
for n,o,tope in FA['cuadernos']:
    for l in open(busca(n,n.replace('/run/','/').replace('/run2/','/'))):
        g=re.search(r'([\d.]+)M.*? 5:(-?[\d.]+) .*suelta (-?[\d.]+).*min ([\d.]+)',l)
        if g and float(g[1])<=tope: pts.append((round(o+float(g[4]),1),float(g[2]),float(g[3]),float(g[1])))
MIN=FA['base'][-1][1];CORTE=FA['corte'];MC=FA['baseCruz'][-1][1];DEC=FA['base'][-1][0];DIAS=round(DEC*1e6/30/86400);CADA=round(DEC*1e6/1536/1800);HAB=FA['hablan']
def fila(que,k,d=ex,**m): # m: nota
    r=d[k];return dict(que=que,valor=r['media'],mediana=r['mediana'],min=r['min'],max=r['max'],p10=r['p10'],p90=r['p90'],casos=r['casos'],parados=r['parados'],valores=r['valores'],**m)
def monta(que,f,nota,espera):
    d=MO(f);b=sorted(t for t in d['tiempos'] if t<99);assert len(b)==d['bien'] and (not b or max(b)<=d['limite'])
    return dict(que=que,bien=len(b),total=d['total'],mediana=d['mediana'] if b else None,min=min(b) if b else None,max=max(b) if b else None,unidad='s',espera=espera,limite=d['limite'],ayudas=bool(d['ayuda']),antes=dict(hasta=9,bien=sum(t<=9 for t in b),que='en los primeros 9 segundos'),valores=b,nota=nota,**({'porPatas':dict(zip(('4','5','6'),d['porPatas']))} if d.get('porPatas') else {}))
par=lambda que,a,b,ka,kb,**m:dict(que=que,con=a[ka]['media'],sin=b[kb]['media'],paradosCon=a[ka]['parados'],paradosSin=b[kb]['parados'],casos=a[ka]['casos'],valoresCon=a[ka]['valores'],valoresSin=b[kb]['valores'],**m)
C1,S1=pv['con'],pv['sin'];H,K,Z=pv['habla'],pv['calla'],pv['sola']
dec=[dict(problema='Hacia dónde hay que ir solo lo sabe el centro. Las patas tienen que enterarse.',
 decision='Cada pieza lee la memoria de las que toca, 24 números, 30 veces por segundo. El rumbo llega a los pies de tramo en tramo.',
 con=V('sorteados_5')['media'],sin=V('sorteados_sin')['media'],unidad='m/s',casos=N,que='velocidad media hacia donde se le pide, si se le pide 1 m/s',
 valoresCon=V('sorteados_5')['valores'],valoresSin=V('sorteados_sin')['valores'],
 nota='Es la misma red, ya entrenada, con el cable cortado. Sin mensajes, %d de %d no avanzan. Y no basta con que llegue algo: con los mensajes de otro cuerpo va a %s m/s.'%(pp('sorteados_sin'),N,mm('ajenos',ct)),
 control=dict(que='con los mensajes de otro cuerpo',valor=ct['ajenos']['media'],parados=ct['ajenos']['parados'],valores=ct['ajenos']['valores']),
 grados=[dict(oye=float(k[7:]),v=co[k]['media'],parados=co[k]['parados'],casos=co[k]['casos']) for k in co if k.startswith('nervio')],
 notaGrados='Aquí se bajan los mensajes en marcha, tras 6 segundos andando, y se mide de los 2 a los 12 segundos después.',
 alCortar=dict(ejex='segundos',ejey='m/s',corta=6,devuelve=9,x=[p[0] for p in co['corta']],y=[p[1] for p in co['corta']],alto=[p[2] for p in co['corta']],casos=N),
 desdeCero=dict(con=H['anda']['media'],sin=K['anda']['media'],unidad='m/s',casos=N,millones=HAB,valoresCon=H['anda']['valores'],valoresSin=K['anda']['valores'],
  nota='Otra red que nunca pudo hablarse: la misma primera parte y los mismos %s millones de decisiones después de quitarles el rumbo a las patas. No llega a ninguna parte, porque sin mensajes sus patas no tienen cómo saber adónde ir. La que sí puede hablarse, con esas mismas decisiones, ya iba a %s m/s.'%(es(HAB,0),es(H['anda']['media']))),
 primeraVersion=dict(con=C1['anda']['media'],sin=S1['anda']['media'],unidad='m/s',casos=N,millones=64.9,valoresCon=C1['anda']['valores'],valoresSin=S1['anda']['valores'],
  pruebas=[par(q,C1,S1,k,k) for q,k in [('5 patas','anda'),('Recién perdida una','una'),('Recién perdidas dos','dos'),('3 patas de nacimiento','tres'),('Colinas','colinas')]],
  nota='En la primera versión a cada pieza se le decía hacia dónde ir. Para comprobar si los mensajes servían, entrenamos desde cero dos redes con la misma receta, una con ellos y otra sin ellos. La que nunca se habló andaba parecido, %s frente a %s m/s, y aguantaba mejor perder una pata: %s frente a %s. Los mensajes sobraban. Por eso cambiamos el diseño: ahora el rumbo solo lo sabe el centro. Es una sola red de cada tipo.'%(es(S1['anda']['media']),es(C1['anda']['media']),es(S1['una']['media']),es(C1['una']['media'])))),
 dict(problema='Al quitarles el rumbo a las patas, practicar a solas no bastaba para que aprendieran a hablarse.',
 decision='Durante un rato la red imita a la que era antes, cuando a cada pieza se le decía hacia dónde ir. Los movimientos ya los sabía: solo le faltaba contárselos.',
 con=H['anda']['media'],sin=Z['anda']['media'],unidad='m/s',casos=N,que='velocidad media tras %s millones de decisiones sin decirles el rumbo a las patas'%es(HAB,0),
 valoresCon=H['anda']['valores'],valoresSin=Z['anda']['valores'],
 nota='Misma red de partida y mismas decisiones. Sin imitarse, %d de %d casi se paran. Las patas sueltas sí aprendieron: a su primer tramo se le sigue dando el rumbo. Es un entrenamiento de cada tipo.'%(Z['anda']['parados'],N)),
 dict(problema='Con las rodillas cruzadas nunca había practicado, y lo que sabía se le queda corto.',decision='No se programa nada nuevo: se la pone a practicar otra vez, %s minutos, con las rodillas ya cruzadas.'%es(MC,0),con=V('sorteados_cruz2')['media'],sin=V('sorteados_cruz')['media'],unidad='m/s',casos=N,que='velocidad media con las rodillas cruzadas, después y antes de volver a practicar',valoresCon=V('sorteados_cruz2')['valores'],valoresSin=V('sorteados_cruz')['valores'],nota='Sin practicar, %d de %d casi se paran; después, %d. Primero empeora, porque se le sube el azar para que pruebe cosas nuevas. Y al aprender esto olvida buena parte de lo anterior: con las rodillas bien, esta red va a %s m/s. Al descruzarlas, la pieza vuelve a poner la red de antes.'%(pp('sorteados_cruz'),N,pp('sorteados_cruz2'),mm('cruz_vuelta',ct)))]
F=[fila('5 patas','sorteados_5'),fila('Recién perdida una','sorteados_quita1'),fila('Recién perdidas dos','sorteados_quita2'),fila('Recién perdidas tres','sorteados_quita3'),
 fila('Sin mensajes entre piezas','sorteados_sin'),fila('Con los mensajes de otro cuerpo','ajenos',ct),fila('Rodillas cruzadas, sin practicar','sorteados_cruz'),
 fila('Rodillas cruzadas y %s minutos más de práctica'%es(MC,0),'sorteados_cruz2',nota='Sin azar en los gestos va a %s m/s y %d de %d casi se paran.'%(mm('sorteados_cruz2seco'),pp('sorteados_cruz2seco'),N)),
 fila('5 patas, sin nada de azar en los gestos','sorteados_seco',nota='El azar le ayuda a arrancar. La página lleva el mismo con el que acabó de practicar.'),
 fila('6 patas','sorteados_6'),fila('4 patas de nacimiento','sorteados_4'),fila('3 patas de nacimiento','sorteados_3'),fila('Hielo','sorteados_hielo',nota='También practicó en hielo.'),fila('Gravedad de la Luna','sorteados_luna'),fila('Empieza volcada','sorteados_volcada'),
 fila('Las mismas colinas, con altura al azar entre nada y toda','mezcla',ct),fila('Las mismas colinas a altura al azar, sin mensajes','mezcla_sin',ct),fila('Colinas','suelo_colinas',su),fila('Escalones','suelo_escalones',su)]
cj=lambda n:(MO(n)['total']-MO(n)['bien'])
# las otras tres redes, entrenadas desde cero, y quién se levanta si empieza volcada (controles/volcada/mide.sh)
AQUI=__import__('os').path.dirname(__import__('os').path.abspath(__file__))+'/';abre=lambda f:__import__('json').load(open(AQUI+f))
OTRAS=[abre('../../resultados/desde-cero/anda-%d/examen.json'%i) for i in (1,2,3)];LEV=abre('controles/volcada/medidas.json');ER=abre('controles/marcha-18/medidas/relevo.json');EA=abre('controles/marcha-18/medidas/relevo-con-azar.json');VA,PIE=.5,.9
PATA=abre('controles/montarse/medidas/pata-desmontada.json');RAROS=abre('libre/raros.json');POCAS=abre('libre/pocas-patas.json')
AHORA=lambda n:'Con las ayudas. En la obra, con el motor de ahora: %s segundos de mediana, y la peor, %s.'%tuple(es(abre('libre/montaje/%s-con-ayuda.json'%n)[k],1) for k in ('mediana','max'))
de_pie=lambda q:sum(v>=VA and p>=PIE for v,p in zip(LEV[q]['velocidad'],LEV[q]['de_pie']))
lista=lambda l:', '.join(map(str,l[:-1]))+' y '+str(l[-1])
assert not pp('sorteados_quita1') and de_pie('red')>max(de_pie('repetida_%d'%i) for i in (1,2,3))
falla=[dict(t='Con dos patas menos, %d de %d casi se paran.'%(pp('sorteados_quita2'),N),muestra=dict(tipo='posturas',que='la que peor salió de 48: %s m/s'%es(po['peor2']['v']),sueltas=po['peor2']['sueltas'],fps=po['peor2']['fps'],cuadros=po['peor2']['cuadros'])),
  dict(t='En colinas va a %s m/s y %d de %d casi se paran. En escalones, a %s y %d.'%(mm('suelo_colinas',su),pp('suelo_colinas',su),N,mm('suelo_escalones',su),pp('suelo_escalones',su))),
  dict(t='Si pierde tres patas de golpe, %d de %d casi se paran.'%(pp('sorteados_quita3'),N)),
  dict(t='Sin nada de azar en los gestos va más despacio: %s m/s en vez de %s. Con las rodillas cruzadas y tras practicar, %s en vez de %s, y %d de %d casi se paran.'%(mm('sorteados_seco'),mm('sorteados_5'),mm('sorteados_cruz2seco'),mm('sorteados_cruz2'),pp('sorteados_cruz2seco'),N)),
  dict(t='La de la página es la que mejor salió de cuatro. Entrenada otras tres veces desde cero, con las mismas órdenes, va a %s m/s, y recién perdida una pata casi se paran %s de %d; en esta, ninguna. Lo que sale siempre: sin mensajes se paran, y volcadas se levantan %s de %d (esta, %d).'%(
   lista([mm('sorteados_5',d) for d in OTRAS]),lista([pp('sorteados_quita1',d) for d in OTRAS]),N,lista([de_pie('repetida_%d'%i) for i in (1,2,3)]),N,de_pie('red'))),
  dict(t='Andar, levantarse y volver a montarse no piden una red. Dos marchas escritas a mano que se turnan, una de pie y otra mientras está volcada, van a %s m/s (esta, %s) y se levantan %d de %d (esta, %d). Es sin azar en los gestos, que les estorba; con el mismo que esta, %s m/s y %d. Con otra fórmula para las patas sueltas se vuelven a montar %d de 100 veces, en %s segundos de mediana (esta, %s). Eso sí, necesitan un reloj común y que todas las patas sepan el rumbo y cuáles faltan.'%(mm('sorteados_5',ER),mm('sorteados_5'),de_pie('marcha_relevo'),N,de_pie('red'),mm('sorteados_5',EA),de_pie('marcha_relevo_con_azar'),PATA['bien'],es(PATA['mediana'],1),es(MO('arma_sola')['mediana'],1))),
  dict(t='Con las cinco patas al mismo lado no anda: %d de %d. Con una del revés, %d. Y con tres patas, aunque las practicó, solo %d van de pie y a medio metro por segundo o más; con cuatro, %d.'%(RAROS['lado']['con']['bien'],N,RAROS['reves']['con']['bien'],POCAS['tresPatas']['con']['bien'],POCAS['cuatroPatas']['con']['bien'])),
  dict(t='Si el cuerpo se va y no espera a su pata, %d de 100 no lo alcanzan en 40 segundos.'%cj('lejos'))]
if pp('sorteados_quita1'): falla.append(dict(t='Recién perdida una pata, %d de %d casi se paran.'%(pp('sorteados_quita1'),N)))
if cj('arma_sola'): falla.append(dict(t='Desmontada entera y sin ninguna ayuda, %d de 100 no se rehacen en 30 segundos.'%cj('arma_sola')))
falla.append(dict(t='No es un robot: vive en una física simulada y al centro se le da hecha la dirección de la luz. La pata suelta sabe dónde está su cuerpo y se engancha con un imán que, pasados 9 segundos, alcanza más. Si una pata o un cuerpo se atascan, el programa los empuja. Sus sentidos son perfectos: sabe su velocidad y su altura exactas, sin error ni retraso.'))
cuenta=J('cuenta.json','cuentas/cuenta.json')['5']
D=dict(frase='Aprende a andar y se vuelve a montar.',
 cifras=[dict(v='1.536',que='cuerpos practicando a la vez'),dict(v='%d días'%DIAS,que='de práctica, sumando los 1.536 cuerpos: %d minutos cada uno'%CADA),dict(v='8.690',que='números, los mismos en cada pieza del cuerpo')],
 aprendio=dict(texto='No ha visto a nadie andar. Practicó con cuerpos sorteados de 3 a 6 patas, de distinto tamaño y fuerza, en llano, cuestas, escalones y hielo, con empujones y patas que se caían. Se le premia por ir hacia donde se le pide, alta y derecha, y por levantar los pies al dar pasos. Se le resta por arrastrarlos, malgastar fuerza y apartarse de una postura de reposo elegida a mano. El orden de los pasos no se lo ha dibujado nadie. Primero se le decía a cada pieza hacia dónde ir. Después, solo al centro, y las piezas tuvieron que aprender a contárselo.',
  muestra=dict(tipo='posturas',orden='centro x,y,z y, por pata, cadera, rodilla, tobillo y pie; en centímetros',fps=po['posturas'][0]['fps'],nota='Grabadas con el azar que llevaban los gestos en ese momento del entrenamiento.',momentos=[dict(min=p['min'],azar=p['azar'],cuadros=p['cuadros']) for p in po['posturas']])),
 curva=[dict(nombre='andar',x=[p[0] for p in pts],y=[round(p[1]*100) for p in pts],millones=[p[3] for p in pts],ejex='minutos de entrenamiento',ejey='% de la velocidad que se le pide, con 5 patas',
   marcas=FA['marcas'],fecha=FA['fecha'],
   nota='Del cuaderno del entrenamiento, medido mientras practica: con azar en los gestos y un terreno que se va complicando, por eso no llega al 100. En el minuto %s se les deja de decir a las patas hacia dónde ir: se paran del todo, y con unos 20 segundos más de entrenamiento vuelven a andar, ya con los mensajes. Son los tramos que quedaron en la red final; las pruebas descartadas están en los registros.'%es(CORTE,0)),
  dict(nombre='pata suelta',x=[p[0] for p in pts],y=[p[2] for p in pts],ejex='minutos de entrenamiento',ejey='metros por segundo de una pata suelta',marcas=FA['marcas'][:1],nota='El mismo cuaderno. Desde el principio, en un tercio de los mundos solo hay patas sueltas. El rumbo de una pata suelta solo lo sabe su primer tramo.'),
  dict(nombre='rodillas cruzadas',x=[p['min'] for p in cz['cruzadas']],y=[p['v'] for p in cz['cruzadas']],p10=[p['p10'] for p in cz['cruzadas']],p90=[p['p90'] for p in cz['cruzadas']],ejex='minutos de práctica con las rodillas cruzadas',ejey='metros por segundo',marcas=[],fecha=FA['fechaCruz'],nota='Medido después, sobre los pesos guardados: 48 cuerpos en cada punto, se pide 1 m/s, con el azar que se le deja puesto.'),
  dict(nombre='en llano, sin complicaciones',x=[p['min'] for p in cu['curva']],y=[p['v'] for p in cu['curva']],p10=[p['p10'] for p in cu['curva']],p90=[p['p90'] for p in cu['curva']],parados=[p['parados'] for p in cu['curva']],ejex='minutos de entrenamiento',ejey='metros por segundo, si se le pide 1',marcas=FA['marcas'][:1],nota='Los pesos guardados, examinados después en llano y con el mismo azar que lleva la página: 48 cuerpos en cada punto. Hasta el minuto %s, diciéndole a cada pieza hacia dónde ir; desde ahí, solo al centro.'%es(CORTE,0))],
 decisiones=dec,
 examen=dict(pregunta='¿A qué velocidad va hacia donde se le pide, si se le pide 1 metro por segundo?',unidad='m/s',
  condiciones='192 cuerpos por caso, sorteados con semillas que no se usaron al practicar: tamaño (de 0,85 a 1,15 veces), largo de cada tramo (de 0,82 a 1,2), sitio de cada pata, fuerza (de 0,85 a 1,2) y roce con el suelo (de 0,5 a 1,2); el peso sale de las medidas. Están dentro de los márgenes con los que practicó. Es una sola red, de un solo entrenamiento: son 192 cuerpos distintos, no 192 redes. Suelo llano salvo donde se dice; colinas y escalones son un solo terreno cada uno, el de la pieza. Con el mismo azar en los gestos con el que acabó de practicar (0,15), que es el que lleva la página. Se les deja arrancar 6 segundos y se mide durante 10; con patas recién perdidas, de los 2 a los 10 segundos después. «Casi parados»: menos de 0,2 m/s hacia donde se les pide.',
  filas=F,
  condicionesMontaje='100 intentos por caso con el cuerpo de la página, en llano, sin otras criaturas y andando tras una luz que pasea. Para arrancar una pata, cuerpos de 4, 5 y 6 patas. Sin ayudas quiere decir que el programa no empuja a nadie y que el imán alcanza siempre lo mismo. Sí se dan hechos la dirección hacia el cuerpo, que solo recibe el primer tramo de la pata, y ese imán, que engancha a medio metro. Con las ayudas de la pieza, a la que se atasca se la empuja y, pasados 9 segundos, el imán alcanza cada vez más, hasta 0,9 metros.',
  montaje=[monta('Desmontada entera, se vuelve a montar','arma_sola','Sin ayudas. Los primeros 2,4 segundos las patas no se pueden enganchar.',2.4),
   monta('Lo mismo, con los mensajes cortados','arma_mudo_sola','Sin ayudas. La misma red, sin mensajes entre piezas desde que se desmonta.',2.4),
   monta('Lo mismo, con la red de las patas apagada','arma_off_sola','Sin ayudas. Las patas no mueven sus músculos: el imán solo no basta.',2.4),
   monta('Le arrancan una pata y la pata vuelve','vuelta_sola','Sin ayudas. Los primeros 5 segundos no se puede enganchar. A los 4,4 segundos el cuerpo también va a su encuentro.',5),
   monta('Lo mismo, con los mensajes cortados','vuelta_mudo_sola','Sin ayudas. La misma red, sin mensajes entre piezas desde que se le arranca.',5),
   monta('Lo mismo, con la red de esa pata apagada','vuelta_off_sola','Sin ayudas. La pata no se mueve: es el cuerpo el que va a buscarla.',5),
   monta('Si el cuerpo se va y no la espera, la pata lo alcanza','lejos','Con las ayudas de la pieza. La luz está tan lejos que el cuerpo no para de andar.',5),
   monta('Desmontada entera, con las ayudas de la pieza','arma',AHORA('cinco-patas'),2.4),
   monta('Con las ayudas y los mensajes cortados','arma_mudo','',2.4),
   monta('Con las ayudas y la red de las patas apagada','arma_off','',2.4),
   monta('Le arrancan una pata, con las ayudas de la pieza','vuelta',AHORA('cinco-patas-arrancada'),5),
   monta('Una pata, con las ayudas y los mensajes cortados','vuelta_mudo','',5),
   monta('Una pata, con las ayudas y su red apagada','vuelta_off','',5)],
  pasos=dict(que='En un solo cuerpo, qué patas pisan, 30 veces por segundo durante 5 segundos',antes=pa['pasos']['antes'],despues=pa['pasos']['despues'],quitada=pa['pasos']['quitada'])),
 falla=falla,
 coste=dict(minutos=round(MIN),minutosExtra=round(MC,1),nucleos=4,nota=FA['notaCoste'],maquina='cuatro núcleos de un procesador de servidor, sin tarjeta gráfica',numeros=8690,kb=17,multiplicaciones=dict(porCriatura=round(cuenta['porCriatura']),red=round(cuenta['red']),resto=round(cuenta['resto']),fisica=round(cuenta['resto']),que='por decisión de una criatura de 5 patas, 30 decisiones por segundo; contadas una a una. «fisica» incluye también los sentidos y la memoria de cada pieza')),
 fuentes=['Repetir la misma red en cada pieza del cuerpo: Pathak y otros (NeurIPS 2019) y Huang, Mordatch y Pathak (ICML 2020), que ya vieron que así anda en cuerpos que no practicó.','Hablar solo con los vecinos: Mordvintsev y otros (Distill, 2020).','El método de aprendizaje, PPO, que prueba, puntúa y corrige la red a pasos cortos: Schulman y otros (2017). Con muchas copias a la vez: Rudin y otros (2021).','Imitar a una red que sabe más para aprender a arreglarse con menos: Lee y otros (Science Robotics, 2020).','La física: pasos pequeños de Macklin y otros (2019) y uniones blandas de Erin Catto (2024).','Los datos: medidos con datos.mjs, montaje.mjs y cuentas/cuenta.sh, en entrenamiento/, sobre el motor que mueve a la manada en la página. Los de cuerpos que nunca practicó, con libre/mide.mjs y libre/montaje.mjs, sobre el que mueve a la criatura que se toca. Registros en entrenamiento/registros/.'])
# lo que se levanta y lo que aguanta recién perdida una pata, cuerpo a cuerpo, para los interruptores de la página
UNA=abre('controles/marcha-a-mano/red-sin-una-pata.json');TRES=lambda k:'sorteados_'+k if 'sorteados_'+k in ER else 'suelo_'+k
D['volcada']=dict(umbral=VA,pie=PIE,que='Empieza volcada, de lado o boca abajo: 6 segundos para levantarse y arrancar, y se mide durante 10. Aprueba si va a medio metro por segundo o más y está de pie nueve de cada diez instantes. %d cuerpos sorteados; se les pide 1 metro por segundo'%N,
 con=LEV['red']['velocidad'],sin=LEV['red_sin']['velocidad'],conPie=LEV['red']['de_pie'],sinPie=LEV['red_sin']['de_pie'])
D['sinUnaPata']=dict(umbral=.5,que='Recién perdida una pata: andan, se les arranca y se mide de los 2 a los 10 segundos. %d cuerpos sorteados; se les pide 1 metro por segundo'%N,con=UNA['con']['valores'],sin=UNA['sin']['valores'],
 mano=dict(que='Dos marchas, cada una con una onda por pata y 18 números, buscados por evolución en la misma física. Con el cuerpo vencido más de 60 grados manda la que practicó levantarse; si no, la que practicó andar entera, con una pata recién perdida y en cuestas. A las dos se les restan puntos por ir por el suelo. Doce minutos en cuatro núcleos.',
  numeros=[round(float(x),3) for x in re.findall(r'(-?[\d.]+)f',open(AQUI+'controles/marcha-18/relevo.h').read().split('=')[1])],**{n:ER[TRES(k)]['valores'] for n,k in (('llano','5'),('una','quita1'),('volcada','volcada'))},
  medias={n:dict(marcha=ER[TRES(k)]['media'],marchaParados=ER[TRES(k)]['parados'],red=V(TRES(k),{**ex,**su})['media'],redParados=V(TRES(k),{**ex,**su})['parados']) for n,k in (('llano','5'),('una','quita1'),('dos','quita2'),('colinas','colinas'),('escalones','escalones'),('volcada','volcada'))}),
 volcada=V('sorteados_volcada')['valores'])
# los cuerpos que nunca practicó: los mide libre/mide.mjs
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'libre'));import datos_raros
D={'raros':datos_raros.datos(),**D}
s='// Datos medidos de «La que anda». Los escribe genera_datos.py a partir de lo que miden datos.mjs y montaje.mjs, en entrenamiento/, y de los cuadernos.\n(window.DATOS??={}).cuerpo='+__import__('json').dumps(D,ensure_ascii=False,separators=(',',':'))+';\n'
assert not re.search('[—–·]',s)
open(sys.argv[1] if len(sys.argv)>1 else SALIDA+'datos.js','w').write(s);print(len(s),'letras,',len(pts),'puntos')
