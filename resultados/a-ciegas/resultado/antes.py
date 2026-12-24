# todos los comienzos reservados con la primera semilla: antes y ahora, sin elegir ninguno
import json,sys
from PIL import Image,ImageDraw,ImageFont
A={(x['a'],x['s']):x for x in json.load(open('sal/vv.json'))};B={(x['a'],x['s']):x for x in json.load(open('sal/nn.json'))}
s0=min(k[1] for k in A)+int(sys.argv[1]);K=sorted({k[0] for k in A},key=lambda a:(a.split('-')[0]!='persona',a))
if len(sys.argv)>3:K=[k for k in K if k in sys.argv[3].split(',')]
L=300;C=4;f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',22);R=-(-len(K)//C)
W=Image.new('RGB',(C*(2*L+30),R*(L+40)),(8,6,30));d=ImageDraw.Draw(W)
def pinta(X,Y,x):
    P=x['b']+x['p'];n=len(x['b']);xs=[q[0] for q in P];ys=[q[1] for q in P];e=min(2,(L-50)/max(max(xs)-min(xs),max(ys)-min(ys),1));cx=(min(xs)+max(xs))/2;cy=(min(ys)+max(ys))/2;q0=None
    for j,q in enumerate(P):
        p=(X+L/2+(q[0]-cx)*e,Y+L/2+(q[1]-cy)*e);c=(235,240,240) if j<n else (80,165,255)
        if q0 and not q[2]:d.line([q0,p],fill=c,width=4)
        q0=p
for i,k in enumerate(K):
    X=(i%C)*(2*L+30);Y=(i//C)*(L+40)
    for z,(D,t) in enumerate(((A,'antes'),(B,'ahora'))):
        x=D[k,s0];pinta(X+z*L,Y+30,x);d.text((X+z*L+10,Y+6),t+': '+x['c'],font=f,fill=(150,160,190) if z==0 else (255,190,110))
    d.rectangle([X+2,Y+2,X+2*L+22,Y+L+36],outline=(50,50,95))
W.save(sys.argv[2]);print(W.size,s0)
