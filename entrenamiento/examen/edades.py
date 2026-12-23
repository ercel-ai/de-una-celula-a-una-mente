# ¿Cuántos pasos seguidos llega a vivir una letra mientras se entrena? Repite el sorteo de nca.cpp (sin la red: no cuenta las que se vuelven a sembrar por salir mal, así que es un tope por arriba)
import json,numpy as np
w=np.fromfile('../peso.bin','<f4'); N=len(w); PN=N*16; r=np.random.default_rng(1); ed=np.zeros(PN,int); B=10; h=[]
p=np.repeat(w[None],16,0).ravel(); p/=p.sum()
for it in range(5000,30000):
    ks=r.choice(PN,B,replace=False,p=p); n=r.integers(40,67); a,b=r.integers(0,B,2)
    for i,k in enumerate(ks):
        if i in(a,b): ed[k]=0
        ed[k]+=n
        if it>10000: h.append(ed[k])
h=np.array(h); print('edad al corregir: media %.0f, mediana %.0f, p90 %.0f, p99 %.0f; por encima de 500: %.1f%%, de 1000: %.2f%%, de 2000: %.3f%%'%(h.mean(),np.median(h),np.percentile(h,90),np.percentile(h,99),100*(h>500).mean(),100*(h>1000).mean(),100*(h>2000).mean()))
json.dump(dict(media=float(h.mean()),p90=float(np.percentile(h,90)),mas_de_500=float((h>500).mean()),mas_de_1000=float((h>1000).mean()),mas_de_2000=float((h>2000).mean())),open('edades.json','w'))
