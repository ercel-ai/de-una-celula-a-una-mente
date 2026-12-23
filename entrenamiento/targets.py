import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
CH="ABCDEFGHIJKLMNÑOPQRSTUVWXYZ˜´¿3456789,.&?⊕ercl"
LOGO=37   # células de lado del logotipo de Ercel, sacado de su fichero oficial (marca/mascara.png)
XALT=20.5 # altura de la x en células: la «ercel» minúscula junto al logotipo guarda la proporción de la marca
S=40; CAP=26; SS=16
def font():
    f=ImageFont.truetype('fonts/Archivo.ttf',int(CAP*SS/0.70))
    # axes: wdth, wght
    ax=f.get_variation_axes()
    f.set_variation_by_axes([{'Weight':760,'Width':108}.get(a['name'].decode() if isinstance(a['name'],bytes) else a['name'],a['default']) for a in ax])
    return f
def edt(mask):
    # brute euclidean distance (cells) to outside
    ys,xs=np.nonzero(~mask); P=np.stack([ys,xs],1).astype(np.float32)
    out=np.zeros(mask.shape,np.float32)
    yy,xx=np.nonzero(mask)
    for y,x in zip(yy,xx):
        out[y,x]=np.sqrt(((P-[y,x])**2).sum(1).min())
    return out
PUNTO={}
def oy_c(oy,t,b): return int(oy+(t+b)/2) # centro de la mayúscula
def build():
    f=font(); T=[];W=[];SEED=[]
    H=f.getbbox('H'); capTop,capBot=H[1],H[3]
    fm=ImageFont.truetype('fonts/Archivo.ttf',int(XALT*SS/0.527)); fm.set_variation_by_axes([{'Weight':720,'Width':104}.get(a['name'].decode() if isinstance(a['name'],bytes) else a['name'],a['default']) for a in fm.get_variation_axes()])
    for c in CH:
        if c=='⊕': # el logotipo: placas separadas por juntas finas. Las juntas y el hueco del centro son células vivas pero transparentes (0,2)
            m=Image.open('../marca/mascara.png').convert('L'); g=S*SS; big=Image.new('L',(g,g),0); l=LOGO*SS; big.paste(m.resize((l,l),Image.LANCZOS),((g-l)//2,(g-l)//2))
            a=np.asarray(big.resize((S,S),Image.BOX),np.float32)/255.; b4=np.asarray(big.resize((S*4,S*4),Image.BOX))>127; dist=edt(b4)[2::4,2::4]/4
            h=np.sqrt(np.clip(1-(1-np.clip(dist/3.2,0,1))**2,0,1))*a; yy,xx=np.mgrid[0:S,0:S]; disco=(yy-19.5)**2+(xx-19.5)**2<(LOGO/2-.3)**2
            hue=np.clip(1.02-.86*(xx-1.5)/LOGO,0,1)*a; a=np.where(disco,np.maximum(a,.2),a); a=np.where(a<.12,0,a)
            T.append(np.stack([a,h,hue],-1)); W.append(LOGO); SEED.append((20,20)); continue
        if c in 'ercl': # la palabra de la marca, en minúscula, con la misma línea de base que las mayúsculas
            im=Image.new('L',(S*SS,S*SS),0); d=ImageDraw.Draw(im); b=fm.getbbox(c); w=b[2]-b[0]; bx=fm.getbbox('x'); d.text(((S*SS-w)//2-b[0],int((S-CAP)/2*SS)+SS+CAP*SS-bx[3]),c,fill=255,font=fm)
            a=np.asarray(im.resize((S,S),Image.BOX),np.float32)/255.; dist=edt(np.asarray(im.resize((S*4,S*4),Image.BOX))>127)[2::4,2::4]/4; h=np.sqrt(np.clip(1-(1-np.clip(dist/3.2,0,1))**2,0,1))*a; yy,xx=np.mgrid[0:S,0:S]
            hue=np.clip(.5+((xx-S/2)*.35-(yy-S/2)*1.0)/CAP,0,1)*a; T.append(np.stack([a,h,hue],-1)); W.append(w/SS); m=a>.9; ys,xs=np.nonzero(m); k=np.argmin((ys-23)**2+(xs-S/2)**2); SEED.append((ys[k],xs[k])); continue
        im=Image.new('L',(S*SS,S*SS),0); d=ImageDraw.Draw(im)
        b=f.getbbox(c); w=b[2]-b[0]
        ox=(S*SS-w)//2-b[0]
        oy=int((S-CAP)/2*SS)+ (SS*1 if 1 else 0) - capTop
        d.text((ox,oy),c,fill=255,font=f)
        a=np.asarray(im.resize((S,S),Image.BOX),np.float32)/255.
        if c in '˜´': # la tilde y el acento, como piezas sueltas y centradas
            bb=im.getbbox(); cut=im.crop(bb); im=Image.new('L',im.size,0); im.paste(cut,((S*SS-cut.width)//2,(S*SS-cut.height)//2)); a=np.asarray(im.resize((S,S),Image.BOX),np.float32)/255.
        if c in '?¿': # sin el punto, que es otra pieza; la de abrir es la de cerrar girada
            im=Image.new('L',im.size,0); d=ImageDraw.Draw(im); b=f.getbbox('?'); w=b[2]-b[0]; ox=(S*SS-w)//2-b[0]; d.text((ox,oy),'?',fill=255,font=f)
            m=np.array(im); fil=m.max(1)>127; r=np.nonzero(fil)[0]; hueco=[y for y in range(r[0],r[-1]) if not fil[y]]; PUNTO['?']=((hueco[-1]+r[-1])/2/SS,float(np.nonzero(m[hueco[-1]+1:].max(0)>127)[0].mean()/SS),hueco[len(hueco)//2]/SS)
            m[hueco[0]:]=0
            if c=='¿': m=np.roll(m[::-1,::-1],2*oy_c(oy,capTop,capBot)-m.shape[0],0)
            im=Image.fromarray(m); a=np.asarray(im.resize((S,S),Image.BOX),np.float32)/255.
        if c=='.':
            bb=im.getbbox(); cut=im.crop(bb); im=Image.new('L',im.size,0); im.paste(cut,((S*SS-cut.width)//2,(S*SS-cut.height)//2)); a=np.asarray(im.resize((S,S),Image.BOX),np.float32)/255.
        big=np.asarray(im.resize((S*4,S*4),Image.BOX))>127
        dist=edt(big)[2::4,2::4]/4 # approx cells
        h=np.clip(dist/3.2,0,1); h=np.sqrt(np.clip(1-(1-h)**2,0,1))*a
        yy,xx=np.mgrid[0:S,0:S]
        hue=np.clip(.5+((xx-S/2)*.35-(yy-S/2)*1.0)/CAP*1.0,0,1)*a
        T.append(np.stack([a,h,hue],-1)); W.append(w/SS)
        m=a>.9; ys,xs=np.nonzero(m); k=np.argmin((ys-S/2)**2+(xs-S/2)**2); SEED.append((ys[k],xs[k]))
        if c=='U': SEED[-1]=(30,20)
    return np.array(T,np.float32),np.array(W),np.array(SEED)
if __name__=='__main__':
    T,W,Sd=build(); print(T.shape,W.round(1),Sd.tolist())
    for t,s in zip(T,Sd): t[s[0],s[1]]=[1,0,0]
    n=10; r=(len(T)+n-1)//n; sh=np.zeros((r*S,n*S,3))
    for i,t in enumerate(T): sh[i//n*S:(i//n+1)*S,i%n*S:(i%n+1)*S]=t
    Image.fromarray((sh*255).astype(np.uint8)).resize((n*S*3,r*S*3),0).save('targets.png')
    print('punto',PUNTO); np.savez('targets.npz',T=T,W=W,S=Sd); T.astype('<f4').tofile('T.bin'); Sd.astype('<i4').tofile('S.bin')
    p={'¿':2.6,'?':2.6,'.':1.6,'U':2.6,'W':2.2,'Q':2,'S':1.8,'E':1.6,'´':1.6,'˜':1.6,'⊕':4,'e':2.6,'r':2,'c':2,'l':1.6}; np.array([0 if c in 'Ñ3456789,&' else p.get(c,1.2) for c in CH],'<f4').tofile('peso.bin')
