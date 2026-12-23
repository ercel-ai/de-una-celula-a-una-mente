# Junta la pieza en dos ficheros (cuerpo.js y cuerpo.css) y la deja en la carpeta del proyecto y en la copia de la obra.
import os,shutil,sys
S='./'
P='/mnt/project-files/portafolio/cuerpo/'
O=S+'obra/'
orden=['manada.js','escena.js','motor.js','red.js','obrero.js','examen.js','cuerpo.js']
js='// «Cuerpo», la pieza que anda. Todo en un fichero: manada, escena, motor (C++ compilado), números entrenados, obrero y pieza.\n// Las fuentes sueltas y el entrenador están en fuentes/ y entrenamiento/.\n(()=>{\n'+'\n'.join('// ===== '+f+' =====\n'+open(S+'cuerpo/'+f).read() for f in orden)+'\n})();\n'
os.makedirs(S+'junta',exist_ok=True)
open(S+'junta/cuerpo.js','w').write(js)
shutil.copy(S+'cuerpo/cuerpo.css',S+'junta/cuerpo.css')
h=open(S+'cuerpo/index.html').read()
for f in orden[:-1]: h=h.replace('<script src="%s"></script>\n'%f,'')
open(S+'junta/index.html','w').write(h)
if 'obra' in sys.argv:
    W='/mnt/project-files/portafolio/web/'
    os.makedirs(O,exist_ok=True)
    for f in os.listdir(W): shutil.copy(W+f,O+f)
    shutil.copy(S+'junta/cuerpo.js',O+'cuerpo.js');shutil.copy(S+'junta/cuerpo.css',O+'cuerpo.css')
    x=open(O+'index.html').read()
    ya='cuerpo.js' in x
    if not ya: x=x.replace('</head>','<link rel="stylesheet" href="cuerpo.css">\n</head>',1) if '</head>' in x else '<link rel="stylesheet" href="cuerpo.css">\n'+x
    i=x.index('<script src="vida.js"')
    if not ya: x=x[:i]+'<script src="cuerpo.js"></script>\n'+x[i:]
    open(O+'index.html','w').write(x)
if 'guarda' in sys.argv:
    os.makedirs(P+'fuentes',exist_ok=True)
    for f in ['cuerpo.js','cuerpo.css','index.html']: shutil.copy(S+'junta/'+f,P+f)
    for f in orden+['cuerpo.css','index.html','exporta.mjs']: shutil.copy(S+'cuerpo/'+f,P+'fuentes/'+f)
    E=P+'entrenamiento/';os.makedirs(E+'web_inc',exist_ok=True)
    for f in os.listdir(S+'motor'):
        if f.endswith(('.h','.cpp','.mjs','.sh')): shutil.copy(S+'motor/'+f,E+f)
    for f in os.listdir(S+'motor/web_inc'): shutil.copy(S+'motor/web_inc/'+f,E+'web_inc/'+f)
    for f in ['k_fase1.bin','k_fase2.bin','r_fase1.bin','s1_ult.bin','s2_ult.bin','s3_ult.bin','s4_ult.bin']:
        if os.path.exists(S+'motor/run/'+f): shutil.copy(S+'motor/run/'+f,E+f)
    # medidas, controles y ensayos nuevos, con las rutas de esta máquina quitadas
    lleva=lambda o,d:(os.makedirs(os.path.dirname(d),exist_ok=True),open(d,'w').write(open(o).read().replace(S,'./').replace(S.rstrip('/'),'.')))
    M=S+'motor/'
    for f in ['controles/ajeno.sh','cuentas/cuenta.sh','cuentas/cuenta.mjs','ensayos/sigue.sh','ensayos/largo.sh']: lleva(M+f,E+f)
    for f in ['arma.mjs','vuelta.mjs','corta.mjs','genera_datos.py','tabla.py','junta.py','empaqueta.py']: lleva(S+f,E+f)
    N=E+'registros/medidas_nuevas/'
    for f in os.listdir(M):
        if f.startswith('d_') and f.endswith(('.json','.txt')): lleva(M+f,N+f)
    for f in os.listdir(S):
        if f.startswith('d_') and f.endswith('.txt'): lleva(S+f,N+f)
    if os.path.exists(M+'cuentas/cuenta.json'): lleva(M+'cuentas/cuenta.json',N+'cuenta.json')
    for f in os.listdir(M+'ensayos/run'):
        if f.endswith(('.log','.txt')): lleva(M+'ensayos/run/'+f,E+'registros/ensayos/'+f)
        elif f.endswith('_fin.bin'): os.makedirs(E+'ensayos/run',exist_ok=True);shutil.copy(M+'ensayos/run/'+f,E+'ensayos/run/'+f)
    shutil.copy(S+'cuerpo/datos.js',P+'datos.js')
print(len(js))
