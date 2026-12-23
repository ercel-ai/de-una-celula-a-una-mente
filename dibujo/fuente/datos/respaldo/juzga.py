# ¿Sirve quedarse con el mejor de varios intentos? Decide el juez distinto (la red de píxeles), que no ha intervenido en la elección
import json,numpy as np,torch; from juez import *
m=Juez().to(memory_format=torch.channels_last); m.load_state_dict(torch.load("juez.pt")); torch.set_num_threads(4)
L=[x for k in range(4) for x in json.load(open(f"in{k}.json"))]; c=np.array([x["c"] for x in L]); n=len(L)
def fotos(D):
    XY=np.array([p[:2] for d in D for p in d],np.float32); P=np.array([1 if p[2] else 0 for d in D for p in d],np.uint8); return pintaf(XY,P,np.cumsum([0]+[len(d) for d in D]))
def nota(D): p=prob(m,fotos(D)); return p.argmax(1)==c,p[np.arange(n),c]
def mejor(o): return max(range(len(o)),key=lambda j:o[j][0]) # la regla de la página: cuánto lo reconoce la propia red al releerlo a ciegas, y si está entero
def antes(o): me=sum(q[1] for q in o)/len(o); return max(range(len(o)),key=lambda j:min(1,o[j][0]*np.exp(.3*(o[j][1]-me)))) # la regla que tenía hasta las 19:12: premiaba también que le saliera natural
r=[]
for k in (1,4,16,32,64):
    b=[mejor(x["o"][:k]) for x in L]; a,p=nota([x["b"]+x["o"][j][2] for x,j in zip(L,b)]); r.append(dict(intentos=k,bien=int(a.sum()),pct=round(100*float(a.mean()),1))); print(r[-1],round(float(p.mean()),3))
    if k==1: a1=a
    if k==64: a64=a
v=[]
for k in (32,64): a,_=nota([x["b"]+x["o"][antes(x["o"][:k])][2] for x in L]); v.append(dict(intentos=k,pct=round(100*float(a.mean()),1)))
print("con la regla de antes",v)
# contraste: elegir al azar entre los 64 tiene que dar lo mismo que un intento
az=np.random.default_rng(0).integers(0,64,n); a,_=nota([x["b"]+x["o"][j][2] for x,j in zip(L,az)]); azar=round(100*float(a.mean()),1); print("al azar entre 64",azar)
a,_=nota([x["b"] for x in L]); solo=round(100*a.mean(),1); print("sin terminar",solo)
X,P,O,C=examen(); pr=prob(m,pinta(X,P,O,np.array([x["i"] for x in L]))); h=pr.argmax(1)==c; hum=round(100*h.mean(),1); print("los de las personas",hum); todo=prob(m,pinta(X,P,O,np.arange(len(C)))).argmax(1)==C
print("mejora emparejada",(a64&~a1).sum(),(a1&~a64).sum())
json.dump(dict(casos=n,filas=r,sinTerminar=solo,personas=hum,juezEn25600=round(100*todo.mean(),1),azar64=azar,reglaDeAntes=v),open("juez_crudo.json","w"))
