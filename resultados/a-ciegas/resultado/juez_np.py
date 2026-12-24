import zipfile,pickle,ctypes,json,sys,numpy as np
class U(pickle.Unpickler):
    def find_class(s,m,n):
        if n=='_rebuild_tensor_v2': return lambda st,off,size,stride,*a:(st,off,size,stride)
        if n=='OrderedDict':
            import collections;return collections.OrderedDict
        if n.endswith('Storage'): return n
        raise Exception(m+'.'+n)
    def persistent_load(s,p): return (p[1],p[2])
z=zipfile.ZipFile('juez.pt');W={}
T={'FloatStorage':np.float32,'LongStorage':np.int64}
for k,(st,off,size,stride) in U(z.open('juez/data.pkl')).load().items():
    a=np.frombuffer(z.read('juez/data/'+st[1]),T[st[0]])
    W[k]=np.lib.stride_tricks.as_strided(a[off:],size,[q*a.itemsize for q in stride]).copy() if size else a[off]
L=ctypes.CDLL('./pinta.so');q=lambda a:a.ctypes.data_as(ctypes.c_void_p)
def pintaf(XY,P,O,g=.7):
    n=len(O)-1;o=np.zeros((n,784),np.uint8);XY=np.ascontiguousarray(XY,np.float32);P=np.ascontiguousarray(P,np.uint8);O=np.asarray(O,np.int64);L.pintaf(q(XY),q(P),q(O),ctypes.c_int64(n),ctypes.c_float(g),q(o));return o
def conv(x,w,st):
    n,c,h,b=x.shape;x=np.pad(x,((0,0),(0,0),(1,1),(1,1)));v=np.lib.stride_tricks.sliding_window_view(x,(3,3),(2,3))[:,:,::st,::st];N,C,H,B=v.shape[:4];return (v.transpose(0,2,3,1,4,5).reshape(N*H*B,-1)@w.reshape(len(w),-1).T).reshape(N,H,B,-1).transpose(0,3,1,2)
ST=[1,2,1,2,1,2,1]
def prob(a):
    r=[]
    for i in range(0,len(a),256):
        x=(a[i:i+256].reshape(-1,1,28,28).astype(np.float32)/255-.15)/.3
        for j,s in enumerate(ST):
            x=conv(x,W[f't.{j}.0.weight'],s);p=f't.{j}.1.';m,v,g,b=[W[p+t][None,:,None,None] for t in('running_mean','running_var','weight','bias')];x=np.maximum((x-m)/np.sqrt(v+1e-5)*g+b,0)
        o=x.reshape(len(x),-1)@W['o.weight'].T+W['o.bias'];o-=o.max(1,keepdims=True);e=np.exp(o);r.append(e/e.sum(1,keepdims=True))
    return np.concatenate(r)
def fotos(D): return pintaf(np.array([p[:2] for d in D for p in d],np.float32),np.array([1 if p[2] else 0 for d in D for p in d],np.uint8),np.cumsum([0]+[len(d) for d in D]))
