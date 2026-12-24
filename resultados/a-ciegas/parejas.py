# parejas.py <vieja.json> <nueva.json> <salida> <semilla>: hojas de parejas, izquierda y derecha al azar, y los dibujos sueltos mezclados y numerados
import json,sys,random,os
from PIL import Image,ImageDraw,ImageFont
a,b,o,s=sys.argv[1:];A,B=[{(x['a'],x['s']):x for x in json.load(open(f))} for f in(a,b)];K=sorted(A);assert K==sorted(B);r=random.Random(s);r.shuffle(K);os.makedirs(o+'/parejas',exist_ok=True);os.makedirs(o+'/sueltos',exist_ok=True)
fu=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',30);L=440
def pinta(d,X,Y,x,col=True):
    P=x['b']+x['p'];n=len(x['b']);xs=[q[0] for q in P];ys=[q[1] for q in P];e=min(3,(L-60)/max(max(xs)-min(xs),max(ys)-min(ys),1));cx=(min(xs)+max(xs))/2;cy=(min(ys)+max(ys))/2;q0=None
    for j,q in enumerate(P):
        p=(X+L/2+(q[0]-cx)*e,Y+L/2+(q[1]-cy)*e);c=(235,240,240) if j<n or not col else (80,165,255)
        if q0 and not q[2]:d.line([q0,p],fill=c,width=5)
        d.ellipse([p[0]-2.5,p[1]-2.5,p[0]+2.5,p[1]+2.5],fill=c);q0=p
cl=[]
for i,k in enumerate(K): cl.append({'n':i+1,'k':list(k),'izq':'vieja' if r.random()<.5 else 'nueva'})
F=8 # parejas por hoja: 2 columnas de 4
for h in range(0,len(K),F):
    T=cl[h:h+F];W=Image.new('RGB',(2*(2*L+40),-(-len(T)//2)*(L+90)),(8,6,30));d=ImageDraw.Draw(W)
    for i,c in enumerate(T):
        X=(i%2)*(2*L+40);Y=(i//2)*(L+90);k=tuple(c['k']);v,n=A[k],B[k];l,q=(v,n) if c['izq']=='vieja' else (n,v)
        for z,x in enumerate((l,q)):pinta(d,X+z*L,Y+46,x);d.text((X+z*L+12,Y+50+L-4),x['c'],font=fu,fill=(170,180,210))
        d.text((X+10,Y+6),f"{c['n']}",font=fu,fill=(255,170,90));d.text((X+L-90,Y+6),"izq    der",font=fu,fill=(120,130,160));d.rectangle([X,Y,X+2*L+30,Y+L+84],outline=(60,60,110))
    W.save(f"{o}/parejas/hoja-{h//F+1:02d}.png")
json.dump(cl,open(o+'/clave-parejas.json','w'))
U=[{**x,'red':n} for n,D in(('vieja',A),('nueva',B)) for x in D.values()];r.shuffle(U)
for i,x in enumerate(U):x['num']=i+1
json.dump(U,open(o+'/clave-sueltos.json','w'),ensure_ascii=False);C=6
for h in range(0,len(U),C*5):
    for m in('sin','con'):
        T=U[h:h+C*5];W=Image.new('RGB',(C*L,-(-len(T)//C)*(L+44)),(8,6,30));d=ImageDraw.Draw(W)
        for i,x in enumerate(T):
            X,Y=(i%C)*L,(i//C)*(L+44);pinta(d,X,Y+44,x,m=='con');d.text((X+10,Y+6),str(x['num'])+(': '+x['c'] if m=='con' else ''),font=fu,fill=(255,170,90));d.rectangle([X,Y,X+L-1,Y+L+43],outline=(50,50,95))
        W.resize((W.width*2//3,W.height*2//3),Image.LANCZOS).save(f"{o}/sueltos/{m}-{h//(C*5)+1:02d}.png")
print(len(K),'parejas',len(U),'sueltos')
