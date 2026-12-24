# Compara con PyTorch las derivadas del entrenador de la noche: la red de 256 con las marcas de nota, la nota que se pone ella y los dibujos practicados (de esos solo cuenta lo que añadió la red)
#   python3 comprobar_noche.py ../pesos-completos.bin lotes.pt [cuántos lotes] [parte practicada]
# lotes.pt es el lotes11000.pt que crea pytorch/banco.py la primera vez (80 lotes; aquí se usan los que van del 5 en adelante). Compila una copia del entrenador en una carpeta temporal: solo cambia cómo lee los lotes de prueba, para marcar los practicados
import sys,os,io,struct,shutil,subprocess,tempfile,numpy as np,torch
AQUI=os.path.dirname(os.path.abspath(__file__)); sys.path[:0]=[os.path.join(AQUI,x) for x in ("","../datos","../motor")]; TMP=tempfile.mkdtemp()
for f in ("datos.h","entrenador.cpp","nucleos.h","optim.h","red.h"): shutil.copy(os.path.join(AQUI,f),TMP)
h=open(f"{TMP}/datos.h").read(); a="if (c[2] >> 18) d.y = ((c[2] >> 18) - 1) * (5.f / 254) - 2.5f;"; assert a in h; open(f"{TMP}/datos.h","w").write(h.replace(a,"{ int u=c[2]>>18&255; if(u) d.y=(u-1)*(5.f/254)-2.5f; } if(c[2]>>26&1) d.des=std::min(d.hh,d.T-1);"))
subprocess.run("g++ -std=c++17 -O3 -march=sapphirerapids -ffast-math -fno-finite-math-only -w -DANCHO=256 -DCAPAS=6 -o e entrenador.cpp -lpthread",shell=True,cwd=TMP,check=True)
from red2 import Red; from vuelca import escribe; from exporta import lee
torch.set_num_threads(4); PRA=float(sys.argv[4]) if len(sys.argv)>4 else .3; N=int(sys.argv[3]) if len(sys.argv)>3 else 4; bs=torch.load(sys.argv[2],weights_only=False)[5:5+N]; r=np.random.default_rng(0); P=lee(sys.argv[1])["ema"]
R=Red(256,6); R.load_state_dict({k:P[k].reshape(v.shape) for k,v in R.state_dict().items()}); f=io.BytesIO(); ex=[]
for b in bs:
    B=len(b["c"]); q=r.integers(0,4,B); pu=r.integers(0,256,B); pr=r.random(B)<PRA; T=b["L"]+1; hh=[0]*B
    for i in range(B):
        if pr[i] and T[i]>2: d=int(r.integers(1,T[i])); q[i]=1; b["sabe"][i]=False; b["sabe"][i,d:T[i]]=True; hh[i]=d
        else: pr[i]=False
    g=io.BytesIO(); escribe(g,b); raw=bytearray(g.getvalue()); o=4
    for i in range(B): t,c,h=struct.unpack_from("<3i",raw,o); struct.pack_into("<i",raw,o+8,h|int(q[i])<<16|int(pu[i])<<18|int(pr[i])<<26); o+=12+16*t+t+t+2*t
    f.write(raw); b["q"]=torch.from_numpy(q); b["m"]=b["sabe"]&b["val"]
    for i in range(B): b["obp"][i,:hh[i]]=-1; b["val"][i,:hh[i]]=False
    ex.append((torch.from_numpy(pu),torch.from_numpy(T),int(pr.sum())))
open(f"{TMP}/p.lotes","wb").write(f.getvalue())
s=subprocess.run([f"{TMP}/e","--de",sys.argv[1],"--prueba",f"{TMP}/p.lotes","--vuelca",f"{TMP}/p_","--lr","1e-9"],capture_output=True,text=True); lin=[l.split() for l in s.stdout.splitlines() if l.startswith("prueba")]; assert len(lin)==N,s.stdout+s.stderr
cos=lambda a,b: float(a.double()@b.double()/(a.double().norm()*b.double().norm()+1e-300)); peor=1
def pierde(b,pu,T):
    l,lc,_=R.perdida(b); h=R.tronco(b).float(); n=R.hq(h)[...,0].float(); m=b["m"]; nk=m.sum(1); ok=(pu>0)&(nk>0); y=(pu-1)*(5/254)-2.5; e=(n-y[:,None])**2*m
    w=.5*e.sum(1)/nk.clamp(min=1)+.5*e[torch.arange(len(T)),T-1]; return l+.25*lc,(w*ok).sum()/ok.sum()
plana=lambda n,a: (a[1:] if n=="eq.weight" else a).float().flatten()
for k,(b,(pu,T,np_)) in enumerate(zip(bs,ex)):
    R.zero_grad()
    with torch.autocast("cpu",torch.bfloat16): l,lq=pierde(b,pu,T)
    (l+.25*lq).backward(); g16={n:plana(n,p.grad.clone()) for n,p in R.named_parameters()} # PyTorch con números de 16 bits, como el nuestro: sitúa el redondeo
    R.zero_grad(); l,lq=pierde(b,pu,T); (l+.25*lq).backward(); G=lee(f"{TMP}/p_{k}.grad")["ema"]; g32={n:plana(n,p.grad) for n,p in R.named_parameters()}; gn={n:plana(n,G[n].reshape(p.shape)) for n,p in R.named_parameters()}
    dif=lambda q: float(sum((q[n]-g32[n]).double().pow(2).sum() for n in g32)**.5/sum(g32[n].double().pow(2).sum() for n in g32)**.5)
    pe=lambda q: sorted((cos(q[n],g32[n]),n) for n in g32 if g32[n].numel()>1); a,c=pe(gn),pe(g16); mio,ref=float(lin[k][3]),float(l.detach()); peor=min(peor,a[0][0])
    print(f"lote {k}: {len(T)} dibujos, {np_} practicados | error: PyTorch {ref:.6f}, el nuestro {mio:.6f}, se separan {abs(mio-ref)/ref:.1e} | derivadas, diferencia con PyTorch de 32 bits: el nuestro {dif(gn):.1e}, PyTorch de 16 bits {dif(g16):.1e} | peor matriz: el nuestro {a[0][1]} {a[0][0]:.4f}, PyTorch de 16 bits {c[0][1]} {c[0][0]:.4f} | lo de la nota:",", ".join("%s %.6f"%(n,cos(gn[n],g32[n])) for n in ("eq.weight","hq.weight")))
print("peor coseno del nuestro: %.4f"%peor)
shutil.rmtree(TMP)
