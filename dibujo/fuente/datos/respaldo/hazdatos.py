# Escribe datos.js: solo cifras que salen de los registros y de las pruebas. Lo que aún no está medido no aparece.
import json,sys,os,re,base64,numpy as np; sys.path.insert(0,__file__.rsplit("/",2)[0]); from clases import ES,EN
z=np.load("junta.npz"); R,B,C,I=(z[k] for k in "RBCI"); F=[15,25,50,75,100]; N=len(C); pc=lambda x:round(100*float(x),1)
top1=[pc((R[:,k]<1).mean()) for k in range(5)]; top3=[pc((R[:,k]<3).mean()) for k in range(5)]
lee=lambda f: json.load(open(f)) if os.path.exists(f) else None
m=lee("m240.json"); M=lee("muestra.json")
def tr(x,p):
    o=[]
    for (a,b),q in zip(x,p):
        if q==1 or not o: o.append([])
        o[-1]+=[a,b]
    return o
def clase(c):
    f=C==c; o=[ES[c],pc((R[f,2]<1).mean()),pc((R[f,4]<1).mean())]
    for k in (2,4): b=np.bincount(B[f&(R[:,k]>0),k],minlength=256); o.append([[int(j),int(b[j])] for j in b.argsort()[::-1][:3] if b[j]])
    return o
clases=[clase(c) for c in range(256)]
bits=(R<1)@(1<<np.arange(5)); ABC="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
orden=np.lexsort((I%100,C)); pared="".join(ABC[b] for b in bits[orden])
val=[float(x) for x in re.findall(r"   VAL.*?acierta ([\d.]+)",open("trabajo/corre/v2-a.log").read())]; fin=float(re.search(r"FIN VAL.*?acierta ([\d.]+)",open("trabajo/corre/v3.log").read())[1])
xs=[5*(i+1) for i in range(len(val))]+[78]; ys=[pc(v) for v in val]+[pc(fin)]
D=dict(
 frase="Termina lo que empiezas a dibujar.",
 cifras=[dict(v="2.570.827",que="números que ha aprendido, todos desde cero"),dict(v="6,2 millones",que="dibujos vistos en 78 minutos, con cuatro núcleos y sin tarjeta gráfica"),dict(v="1.024",que="maneras de acabar tu trazo a la vez, en tu navegador")],
 nombres=ES,
 aprendio=dict(texto="Garabatos que dibujó gente de todo el mundo jugando a Quick, Draw!, de Google. Practicó con 6,2 millones de dibujos, sacados al azar de una colección de 20,2 millones con 256 cosas. Aquí hay uno de cada cosa, al azar, tal como llegaron: algunos no se parecen a nada. No tiene ninguno guardado.",
  licencia="Quick, Draw! Dataset, Google, CC BY 4.0",formato="[clase, [trazo, trazo…]], cada trazo es x,y,x,y… en 0..255; clase es el índice en «nombres»",
  muestra=[[c,tr(*M[c][0])] for c in range(256)]),
 curva=[dict(titulo="Cuánto adivina según lo entrenada que está",x=xs,y=ys,ejex="minutos de entrenamiento",ejey="aciertos de cada 100",marcas=[dict(x=65,t="se apagó la máquina y siguió desde aquí")],nota="Aciertos al adivinar qué se está dibujando, contando todas las veces que adivina: una tras cada punto del dibujo, desde el primero. Siempre con los mismos 12 lotes de dibujos que no entrena. Al azar acertaría 0,4."),
  dict(titulo="Cuánto adivina según lo que lleva visto del dibujo",x=F,y=top1,y3=top3,azar=round(100/256,2),ejex="parte del dibujo que ha visto, en %",ejey="aciertos de cada 100",nota="«y» es acertar a la primera; «y3», que esté entre sus tres primeras. 25.600 dibujos.")],
 decisiones=[],
 examen=dict(pregunta="¿Adivina qué es antes de que acabes de dibujarlo?",condiciones="25.600 dibujos que nunca ha visto, 100 de cada una de las 256 cosas. Mide adivinar qué es, no terminarlo. Son dibujos que el juego de Google ya había dado por buenos. Usa los mismos números de 6 bits y el mismo motor que esta página.",unidad="%",casos=N,azar=round(100/256,2),
  filas=[dict(que=f"con el {f} % del dibujo",valor=a,tres=b) for f,a,b in zip(F,top1,top3)],
  formatoClases="[nombre, % a la primera con medio dibujo, % con el dibujo entero, con qué lo confunde a medias [[clase, veces de 100]…], con qué lo confunde entero]",clases=clases,
  formatoPared="25.600 letras de base64: 100 seguidas por clase, en el orden de «nombres». Cada letra son 6 bits; los 5 bajos dicen si acertó con el 15, 25, 50, 75 y 100 %",pared=pared,
  formatoMuestra="c: clase; t: trazos; n: puntos vistos en cada corte (15, 25, 50, 75 y 100 %), contando todos los trazos seguidos; r: en cada corte, [clase, seguridad en %] de sus tres primeras respuestas, seguidas",muestra=[dict(c=x["c"],t=x["t"],n=x["n"],r=x["r"]) for x in m["m"]]),
 falla=[],
 coste=dict(minutos=78,nucleos=4,numeros=2570827,kb=round(2570827*6/8/1000),dibujos=6200000,maquina="Intel Xeon de servidor a 2,1 GHz, cuatro núcleos, sin tarjeta gráfica"),
 fuentes=["Dibujos: Quick, Draw! Dataset, Google, CC BY 4.0. https://github.com/googlecreativelab/quickdraw-dataset","Una red que continúa dibujos: D. Ha y D. Eck, «A Neural Representation of Sketch Drawings» (sketch-rnn), 2017. https://arxiv.org/abs/1704.03477","El tipo de red: Vaswani y otros, «Attention Is All You Need», 2017. https://arxiv.org/abs/1706.03762"])
D["decisiones"].append(dict(problema="Con PyTorch, la herramienta habitual, esta red aprendía demasiado despacio en cuatro núcleos.",decision="Un programa de entrenamiento propio en C++, con las derivadas escritas a mano para esta red y este procesador.",con=2046,sin=813,unidad="dibujos leídos por segundo",que="la misma red, con los mismos lotes de dibujos y en la misma máquina, contra la versión más rápida que conseguimos en PyTorch",alMinuto4=dict(con=491000,sin=195000),nota="Mediana de tres vueltas alternas, de uno en uno, en una máquina virtual compartida y con los mismos 19.707 dibujos: el programa propio, entre 1.765 y 2.283; PyTorch, entre 709 y 915. A PyTorch le dimos todo lo que encontramos: cuatro procesos, torch.compile, bf16 y páginas grandes. Con su atención de serie, scaled_dot_product_attention, iba más despacio (506). El primer entrenador que escribimos en PyTorch, el que abandonamos, daba 482. La cifra al minuto 4 es ese ritmo por 240 segundos."))
for f in ("d_memoria.json","d_juez.json"):
    x=lee(f)
    if x: D["decisiones"].insert(0 if "memoria" in f else 1,x)
elegidos=["auriculares","taza","farola","helado","polo","gafas","boca","corona","serpiente","pajarita","mariposa","cebra"]
D["falla"].append(dict(t="Con el dibujo entero falla 19 de cada 100. Estos son 12 fallos en los que estaba muy segura: el más seguro de cada cosa, sin repetir ninguna, y de los 24 primeros, 12 elegidos a mano.",muestra=[dict(c=x["c"],dijo=x["r"][4][0],seguridad=x["r"][4][1],t=x["t"]) for x in m["fa"] if ES[x["c"]] in elegidos]))
pe=sorted(range(256),key=lambda c:clases[c][2])[:3]
D["falla"].append(dict(t="Lo que peor reconoce, con el dibujo entero: "+", ".join(f"{ES[c]} ({clases[c][2]:.0f} de 100)" for c in pe)+". Lo confunde con cosas que se dibujan casi igual."))
for f,k in (("rival.json","rival"),("aprende.json","aprende"),("descartados.json","descartados"),("intentos.json","intentos")):
    x=lee(f)
    if x: (D["examen"] if k in("rival","descartados") else D)[k]=x
s="// Datos de «La que dibuja» para el respaldo. Lo escribe fuente/datos/hazdatos.py a partir de los registros (dibujo/registros). Dibujos: Quick, Draw!, Google, CC BY 4.0\n(window.DATOS??={}).dibujo="+json.dumps(D,ensure_ascii=False,separators=(",",":"))+";\n"
open("datos.js","w").write(s); print(len(s.encode()),top1,top3,xs,ys)
print({k:len(json.dumps(v,ensure_ascii=False)) for k,v in D.items()}, D["falla"][1]["t"], len(D["falla"][0]["muestra"]))
