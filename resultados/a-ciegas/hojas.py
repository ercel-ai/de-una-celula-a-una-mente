# hojas a ciegas: mezcla los dibujos, los numera y hace dos juegos (sin rótulo y en un color; con lo que dice la página y a dos colores)
import json,sys,random,os
from PIL import Image,ImageDraw,ImageFont
ent,sal,sem=sys.argv[1].split(','),sys.argv[2],sys.argv[3];D=[]
for f in ent:
    for x in json.load(open(f)): x['de']=f;D.append(x)
random.Random(sem).shuffle(D);os.makedirs(sal+'/sin',exist_ok=True);os.makedirs(sal+'/con',exist_ok=True)
fu=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',34);L=600;C=5
for k,x in enumerate(D): x['num']=k+1
json.dump(D,open(sal+'/clave.json','w'),ensure_ascii=False)
for h in range(0,len(D),C*C):
    for m in('sin','con'):
        T=D[h:h+C*C];W=Image.new('RGB',(C*L,-(-len(T)//C)*(L+50)),(8,6,30));d=ImageDraw.Draw(W)
        for i,x in enumerate(T):
            X,Y=(i%C)*L,(i//C)*(L+50);P=x['b']+x['p'];n=len(x['b']);xs=[q[0] for q in P];ys=[q[1] for q in P];e=min(3.1,(L-70)/max(max(xs)-min(xs),max(ys)-min(ys),1));cx=(min(xs)+max(xs))/2;cy=(min(ys)+max(ys))/2;a0=None
            for j,q in enumerate(P):
                a=(X+L/2+(q[0]-cx)*e,Y+50+L/2+(q[1]-cy)*e);c=(235,240,240) if j<n or m=='sin' else (80,165,255)
                if a0 and not q[2]: d.line([a0,a],fill=c,width=6)
                d.ellipse([a[0]-3,a[1]-3,a[0]+3,a[1]+3],fill=c);a0=a
            d.text((X+14,Y+8),str(x['num'])+(f": {x['c']}" if m=='con' else ''),fill=(255,170,90),font=fu);d.rectangle([X,Y,X+L-1,Y+L+49],outline=(50,50,95))
        W.resize((W.width//2,W.height//2),Image.LANCZOS).save(f'{sal}/{m}/hoja-{h//(C*C)+1:02d}.png')
print(len(D),'dibujos',len(os.listdir(sal+'/sin')),'hojas')
