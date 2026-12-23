# Dónde está cada cosa, en la carpeta donde se trabaja y en la que se entrega (entrenamiento/, con las fuentes de la pieza en ../fuentes/).
import os,json
R=os.path.dirname(os.path.abspath(__file__))+'/'
MOTOR=R+('motor/' if os.path.isdir(R+'motor') else '')
FUENTES=R+('cuerpo/' if os.path.isdir(R+'cuerpo') else '../fuentes/')
SALIDA=R+('cuerpo/' if os.path.isdir(R+'cuerpo') else '../')
def busca(*n):
    for x in n:
        for d in ('motor/','registros/medidas_nuevas/','registros/','','mon/','registros/medidas_nuevas/montaje/'):
            if os.path.exists(R+d+x): return R+d+x
    raise FileNotFoundError(n)
J=lambda *n:json.load(open(busca(*n)))
