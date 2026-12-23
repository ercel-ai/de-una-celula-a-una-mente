# Junta las medidas de datos/*.csv en web/datos.js. Nada se escribe a mano salvo los textos: las cifras de las medidas salen de los ficheros. Las del entrenamiento (partidas y minutos) están copiadas de registros/linaje.txt y de los registros.
import csv, glob, gzip, json, os, collections
# en la carpeta de trabajo, datos/ y web/; en la que se entrega, medidas/ y al lado
BASE, SALE = ('datos', 'web/datos.js') if os.path.isdir('datos') else ('medidas', 'datos.js')
if os.path.exists('web/motor.wasm'): json.dump(os.path.getsize('web/motor.wasm'), open(BASE + '/motor-bytes.json', 'w'))
PESA = json.load(open(BASE + '/motor-bytes.json'))
abre = lambda f: open(f) if os.path.exists(f) else gzip.open(f + '.gz', 'rt')
TURNO = .2
def nombre(c): # se puede medir con los nombres de la carpeta entregada: pesos.bin es s2.bin y registros/fotos/foto-N, r/foto-N
    q, *z = c.split(':'); b = os.path.basename(q)
    q = 's2.bin' if b == 'pesos.bin' else 'r/' + b if b.startswith('foto-') else b if q.startswith('registros/') else q
    return ':'.join([q] + z)
def lee(dir):
    R = collections.defaultdict(dict)
    for f in sorted(glob.glob(f'{BASE}/{dir}/*-partidas.csv')):
        for r in csv.DictReader(open(f)): R[nombre(r['config'])][(int(r['semilla']), int(r['mundo']), int(r['partida']))] = (int(r['turnos']), int(r['minimo']))
    return R
def mundos(dir):
    return {(int(r['semilla']), int(r['mundo'])): r for f in sorted(glob.glob(f'{BASE}/{dir}/*-mundos.csv')) for r in csv.DictReader(open(f))}
def trazas(dir, clave, config):
    s, m, p = clave
    for l in abre(f'{BASE}/{dir}/{s}-trazas.txt'):
        a = l.split(' ')
        if a[:2] == [str(m), str(p)] and nombre(a[2]) == config: return [tuple(map(int, x.split('.'))) for x in a[3:] if x.strip()]
b36 = lambda n: '0123456789abcdefghijklmnopqrstuvwxyz'[n // 36] + '0123456789abcdefghijklmnopqrstuvwxyz'[n % 36]
pasos = lambda t: ''.join(b36(c) for q in t for c in q)
seg = lambda t: round(t * TURNO, 1) if t else None
es = lambda n: f'{n:,}'.replace(',', '.')
coma = lambda x, d=1: f'{x:.{d}f}'.replace('.', ',')
def completa(R, c, n=480): return c in R and len(R[c]) == n
nuevo = lee('examen'); vale = all(completa(nuevo, c) for c in ('s2.bin:1200', 's2.bin:0', 's2.bin:10', 's2.bin:50', 's2.bin:200', 'directas'))
EX = 'examen' if vale else ''
E = nuevo if vale else lee('')
W = mundos(EX); claves = sorted(E['s2.bin:1200']); G = lambda c, R=E: sum(1 for t, _ in R[c].values() if t); N = len(claves)
media = lambda c, R=E: round(sum(t for t, _ in R[c].values()) * TURNO / max(1, G(c, R)), 1)
con, sola, rectas = G('s2.bin:1200'), G('s2.bin:0'), G('directas')
minimo = round(sum(E['s2.bin:1200'][k][1] for k in claves) * TURNO / N, 1)
B = lee('b'); C = lee('c'); D = lee('d'); R6 = lee('e'); F = lee('f'); C0 = lee('')
# error al calcular cuánto queda
cal = [(float(r['calcula']), int(r['real'])) for f in sorted(glob.glob(f'{BASE}/{EX}/*-calculo.csv')) for r in csv.DictReader(open(f)) if nombre(r['config']) == 's2.bin:1200']
err = sorted(abs(a - b) * TURNO for a, b in cal)
# con qué comparar ese error: lo que fallaría quien dijera siempre lo mismo (la mediana), sin mirar nada
medio = sorted(b for _, b in cal)[len(cal) // 2]; tonto = sum(abs(medio - b) for _, b in cal) / len(cal) * TURNO
larga = sum(a - b for a, b in cal) / len(cal) * TURNO
datos = {
 'frase': 'Corre la mitad que tú. Te caza imaginando lo que vas a hacer.',
 'cifras': [
  {'v': f'{con} de {N}', 'que': 'partidas ganadas a una presa que juega perfecto'},
  {'v': f'{sola} de {N}', 'que': 'las que gana la misma red si no imagina antes de moverse'},
  {'v': '34 minutos', 'que': 'de entrenamiento, en cuatro núcleos y sin tarjeta gráfica'}],
 'aprendio': {
  'texto': 'Nadie le enseñó una jugada. Empezó con números al azar y jugó 41.422 partidas contra sí misma, moviendo ella a los tres cuerpos y también a la presa, en mundos generados al azar. De cada situación aprende dos cosas: qué jugada prefirió después de imaginar y cuánto faltaba, según lo que calculó y cómo acabó la partida.',
  'muestra': {'tipo': 'mundos', 'que': 'Doce mundos del generador con el que se entrenó. Rejilla de hexágonos: las filas impares van medio sitio a la derecha. 1 es suelo y 0, hueco.', 'mundos': [dict(ancho=int(a), alto=int(b), casillas=c) for a, b, c in (l.split() for l in open(BASE + '/mundos-muestra.txt'))]}},
 'curva': None,
 'cuadro': None,
 'dosis': None,
 'decisiones': [],
 'examen': {
  'pregunta': '¿Caza a quien huye jugando perfecto?',
  'condiciones': f'{N} partidas en {len(W)} mundos que no había visto. La presa corre el doble y juega con la solución exacta. Límite de un minuto. Quedan fuera los mundos de más de 158 sitios, uno de cada seis de los que salen del generador. {"Las semillas se eligieron antes de mirarlas. Con los mismos mundos se hicieron después las demás comparaciones, y ninguna sirvió para cambiar la red. Los segundos son la media de las partidas que gana." if vale else ""}'.strip(),
  'unidad': 'segundos hasta cazarla', 'semillas': sorted({k[0] for k in claves}),
  'filas': [
   {'que': 'La red, imaginando 1.200 futuros antes de moverse', 'gana': con, 'de': N, 'segundos': media('s2.bin:1200')},
   {'que': 'La misma red sola, sin imaginar: cada cuerpo elige por su cuenta', 'gana': sola, 'de': N, 'segundos': media('s2.bin:0')},
   {'que': 'Sin red: los tres van directos a por ella', 'gana': rectas, 'de': N, 'segundos': None}],
  'minimo': minimo,
  'partidas': {'que': 'Una posición por partida, en el mismo orden en las cuatro listas. Segundos hasta cazarla; null si no la cazó en un minuto. «minimo» es lo que tardarían unas cazadoras perfectas contra esa misma presa.',
   'minimo': [seg(E['s2.bin:1200'][k][1]) for k in claves], 'imaginando': [seg(E['s2.bin:1200'][k][0]) for k in claves], 'red_sola': [seg(E['s2.bin:0'][k][0]) for k in claves], 'directas': [seg(E['directas'][k][0]) for k in claves]},
  'calculo': {'que': 'Segundos que ella calcula que faltan y segundos que faltarían si los dos lados jugaran perfecto. Contra eso se mide, no contra lo que ella tarda, que es más. Tres situaciones al azar por partida. «diciendo_siempre» es lo que fallaría quien respondiera siempre lo mismo.', 'diciendo_siempre': {'respuesta': round(medio * TURNO, 1), 'error': round(tonto, 2)}, 'de_mas': round(larga, 2), 'error_medio': round(sum(err) / len(err), 2), 'error_9_de_cada_10': round(err[int(.9 * len(err))], 1), 'casos': len(err), 'pares': [[round(a * TURNO, 1), round(b * TURNO, 1)] for a, b in cal[::3]]}},
 'exacta': None, 'falla': [],
 'coste': {'minutos': 34, 'nucleos': 4, 'numeros': 48800, 'kb': round(48800 * 2 / 1000), 'nota': '34 minutos cuenta la línea que acaba en esta red. Con lo que se descartó por el camino, más de una hora. Los números, con 16 bits cada uno, son 98 kB. El programa que imagina, otros ' + str(round(PESA / 1000)) + '.'},
 'dado': ['Las reglas y las distancias entre sitios.', 'Quién llega antes a cada sitio.', 'El terreno que le queda a la presa antes de que la corten.', 'La forma del mundo alrededor de cada sitio.', 'Que volver a una situación ya vista es perder el tiempo.'],
 'fuentes': ['La búsqueda guiada por una red que aprende jugando sola es de AlphaZero (Silver y otros, 2018).', 'Enseñar lo que piensa una máquina mientras juega: Thinking Machine, de Martin Wattenberg y Marek Walczak (2004).', 'El juego de policías y ladrones: Nowakowski y Winkler, y Quilliot. Aigner y Fromme (1984) demostraron que, a igual velocidad, tres bastan en un grafo plano.', 'Una presa más rápida que sus cazadores: Fomin, Golovach, Kratochvíl, Nisse y Suchan (2010).', 'Los mundos, las partidas y la solución exacta se han generado aquí. No hay datos de nadie.'],
 'limites': ['No se ha medido contra personas.', 'En la animación, la salida se elige para que la caza dure poco, y empieza a imaginar cuando calcula que le falta poco. En el examen no: las tres salen al azar y la presa, donde más aguanta.', 'La presa que huye sola en la animación la mueve la misma red, imaginando. La presa perfecta solo está en el examen.', 'Solo conoce este juego, en mundos de este tamaño.', 'Las partidas del entrenamiento no se pueden repetir iguales: se usó la hora como semilla.']}
# --- cuánto gana según lo que imagina
X = [(0, 's2.bin:0', E), (10, 's2.bin:10', E), (50, 's2.bin:50', E), (100, 's2.bin:100', E), (200, 's2.bin:200', E), (300, 's2.bin:300', E), (1200, 's2.bin:1200', E), (5000, 's2.bin:5000', D)]
X = [(x, G(c, R), media(c, R)) for x, c, R in X if completa(R, c)]
datos['dosis'] = {'ejex': 'futuros que imagina antes de cada movimiento', 'ejey': f'partidas ganadas de {N}', 'x': [x for x, _, _ in X], 'gana': [g for _, g, _ in X], 'segundos': [s for _, _, s in X], 'de': N, 'nota': 'Los segundos son la media de las partidas que gana. Con 0 se mueve por instinto: una sola pasada de la red. Mismas partidas y misma presa perfecta en todos los puntos.'}
# --- qué pone cada parte. El rival de verdad no es una red al azar (eso es buscar guiado por ruido): es la misma
# búsqueda con un valor escrito a mano (mano.h), con los pesos ajustados en otros mundos
MANO = lee('mano'); rival = 'mano:1200:1:1'
# y el mejor que se ha encontrado no busca: entre todas las jugadas de las tres, la que menos terreno le deja a la presa
# (medir.cpp, unpaso). Su peso sale de AJUSTE, otros mundos: la que más gana y, si empatan, la que menos tarda
UNO = lee('unpaso'); AJ = {**lee('ajuste'), **lee('ajuste2')}; regla = None
if AJ:
    g = {c: (sum(1 for t, _ in d.values() if t), -sum(t or 300 for t, _ in d.values())) for c, d in AJ.items() if len(d) == 320}
    regla = max(g, key=g.get) if g else None
    print('ajuste', {c: v[0] for c, v in g.items()}, regla, '| examen', {c: (G(c, UNO), len(UNO[c])) for c in UNO})
if regla and not completa(UNO, regla): regla = None
def ambas(a, A, b, Bb): # segundos de cada una en las partidas que ganan las dos
    q = [k for k in claves if A[a][k][0] and Bb[b][k][0]]; return len(q), seg(sum(A[a][k][0] for k in q) / len(q)), seg(sum(Bb[b][k][0] for k in q) / len(q))
mx = [x for x in (50, 200, 1200, 5000) if completa(MANO, f'mano:{x}:1:1')]
if len(mx) > 1: datos['dosis']['a_mano'] = {'que': 'La misma búsqueda con la regla escrita a mano en vez de la red', 'x': mx, 'gana': [G(f'mano:{x}:1:1', MANO) for x in mx], 'segundos': [media(f'mano:{x}:1:1', MANO) for x in mx]}
if completa(B, 'r/foto-0:1200') and completa(MANO, rival) and regla:
    datos['cuadro'] = {'pregunta': '¿Qué pone la red y qué pone imaginar?', 'de': N, 'casos': [
        {'red': 'entrenada', 'futuros': 1200, 'gana': con, 'segundos': media('s2.bin:1200'), 'que': 'La red e imaginar'},
        {'red': 'regla a mano', 'futuros': 0, 'gana': G(regla, UNO), 'segundos': media(regla, UNO), 'que': 'Una buena regla escrita a mano, sin imaginar'},
        {'red': 'regla a mano', 'futuros': 1200, 'gana': G(rival, MANO), 'segundos': media(rival, MANO), 'que': 'Imaginar 1.200 futuros con una regla parecida'},
        {'red': 'entrenada', 'futuros': 0, 'gana': sola, 'segundos': media('s2.bin:0'), 'que': 'La red sola: cada cuerpo elige por su cuenta'},
        {'red': 'sin entrenar', 'futuros': 1200, 'gana': G('r/foto-0:1200', B), 'segundos': None, 'que': 'Imaginar con la red sin entrenar'},
        {'red': None, 'futuros': 0, 'gana': rectas, 'segundos': None, 'que': 'Directas a por ella'}],
      'nota': 'La regla a mano: en cada turno, la jugada de las tres que menos sitios le deja a la presa y más cerca las pone, sin repetir situación. Gana más sin imaginar que imaginando. El peso de la que no imagina se eligió en otros mundos. La que imagina pesa distinto las distancias: es la mejor de dos versiones probadas en estos mismos.'}
UNA = 'uno:pesos.bin' # la red valora cada jugada de las tres a la vez, un solo movimiento, como la regla a mano
if completa(UNO, UNA) and datos.get('cuadro'):
    datos['cuadro']['casos'].insert(4, {'red': 'entrenada', 'futuros': 0, 'movimientos': 1, 'gana': G(UNA, UNO), 'segundos': media(UNA, UNO), 'que': 'La red mirando solo el movimiento siguiente, las tres a la vez'})
CIEGAS = lee('ciegas') # imaginar sin saber nada: todas las jugadas iguales y el mismo valor para cualquier situacion
if completa(CIEGAS, 'mano:1200:0:0') and datos.get('cuadro'):
    datos['cuadro']['casos'].insert(-1, {'red': None, 'futuros': 1200, 'gana': G('mano:1200:0:0', CIEGAS), 'segundos': None, 'que': 'Imaginar a ciegas: sin red ni regla para valorar'})
dec = datos['decisiones']
dec.append({'problema': 'Corre la mitad que su presa. Yendo a donde está no llega nunca.', 'decision': 'Antes de cada movimiento imagina 1.200 futuros con su propia red y elige con lo que ve.', 'con': con, 'sin': sola, 'unidad': f'partidas ganadas de {N}', 'casos': N, 'que': 'partidas ganadas a la presa perfecta', **({'nota': f'Sin imaginar, cada cuerpo elige por su cuenta. Mirando solo el movimiento siguiente, las tres a la vez, la misma red gana {G(UNA, UNO)}.'} if completa(UNO, UNA) else {})})
if regla:
    n, a, b = ambas('s2.bin:1200', E, regla, UNO)
    dec.append({'problema': 'Una buena regla escrita a mano, cerrarle el terreno, ya caza casi siempre.', 'decision': 'Que aprenda sola a juzgar cada situación, jugando contra sí misma.', 'con': con, 'sin': G(regla, UNO), 'unidad': f'partidas ganadas de {N}', 'casos': N, 'que': 'partidas ganadas a la presa perfecta', 'segundos_con': a, 'segundos_sin': b, 'nota': f'Los segundos son los de las {n} partidas que ganan las dos. La regla no usa la red ni imagina.'})
if completa(B, 's2.bin:1200:repite'):
    dec.append({'problema': 'Daba vueltas. Volvía a la misma situación y la partida no acababa.', 'decision': 'Una regla dada a mano: repetir una situación cuenta como no cazarla nunca.', 'con': con, 'sin': G('s2.bin:1200:repite', B), 'unidad': f'partidas ganadas de {N}', 'casos': N, 'que': 'partidas ganadas a la presa perfecta'})
ESTANCO = None; r6 = {**C.get('r6.bin:1200', {}), **R6.get('r6.bin:1200', {})}
if len(r6) == N and completa(F, 'r/i.bin:1200') and completa(F, 'r/j.bin:1200'):
    g6 = sum(1 for t, _ in r6.values() if t); gi, gj = G('r/i.bin:1200', F), G('r/j.bin:1200', F)
    q6 = [k for k in claves if r6[k][0] and E['s2.bin:1200'][k][0]]; s6, sf = (seg(sum(R[k][0] for k in q6) / len(q6)) for R in (r6, E['s2.bin:1200']))
    ESTANCO = {'t': f'Seguir entrenando la red entera {"la empeoró" if max(gi, gj) < g6 else "no la mejoró"}: de {g6} partidas ganadas de {N} a {gi} y {gj}, en los dos intentos medidos. Salió de ahí congelando lo que ya sabía ver y afinando solo cómo elige y cómo calcula el tiempo: caza en {str(sf).replace(".", ",")} segundos en vez de {str(s6).replace(".", ",")}.'}
# --- la curva: la misma prueba a la red en distintos momentos de su entrenamiento
hitos = [('r/foto-300', 535), ('r/foto-949', 977), ('r/foto-1687', 1713), ('r/foto-3000', 3034), ('r/foto-5335', 5352), ('r/foto-9487', 9518), ('r/foto-16870', 17335), ('r6.bin', 20435), ('s1.bin', 30155)]
if all(completa(C, h + ':1200', 160) for h, _ in hitos):
    ks = [k for k in claves if k[0] == 424201]; y = [G(h + ':1200', C) for h, _ in hitos] + [sum(1 for k in ks if E['s2.bin:1200'][k][0])]
    marcas = [{'x': 20435, 't': 'desde aquí afina solo cómo elige'}, {'x': 30155, 't': 'y desde aquí, también cómo calcula el tiempo'}]
    x = [0] + [p for _, p in hitos] + [41422]; y = [sum(1 for k in ks if B['r/foto-0:1200'][k][0])] + y
    datos['curva'] = [{'x': x, 'y': y, 'ejex': 'partidas jugadas contra sí misma', 'ejey': 'partidas ganadas de 160', 'marcas': marcas, 'nota': 'Copias guardadas durante el entrenamiento, examinadas todas en las mismas 160 partidas contra la presa perfecta, con 1.200 futuros. El punto 0 es otra red al azar: la de partida no se guardó. Desde las 17.335 partidas este examen ya no distingue cuál es mejor.'}]
# --- la solución exacta
if os.path.exists(BASE + '/zonas.json'):
    z = json.load(open(BASE + '/zonas.json')); esc = [round(float(w['escapa_con_dos']), 4) for w in W.values()]
    datos['exacta'] = {'texto': f'Para saber si juega bien se ha resuelto el juego entero en cada mundo del examen: {es(round(sum(float(w["posiciones"]) for w in W.values()) / len(W) / 1e6))} millones de situaciones de media. Con tres cuerpos bien llevados la presa cae siempre. Con dos, en {sum(e > .5 for e in esc)} de los {len(esc)} mundos se escapa desde más del {int(min(e for e in esc if e > .5) * 100)} % de las posiciones, si mueve ella primero.' + (f' En {sum(e <= .5 for e in esc)}, dos bastan.' if any(e <= .5 for e in esc) else ''),
      'escapa_con_dos': esc, 'escapa_con_tres': [float(w['escapa_con_tres']) for w in W.values()],
      'mundo': {'que': '«cuerpos» son las casillas de los tres; con dos solo están los dos primeros. «dos»: 1 si desde ahí la presa se escapa siempre, 0 si la cogen, - si es hueco. «tres»: turnos que aguanta jugando perfecto (0,2 s cada uno), -1 si es hueco.', **{k: z[k] for k in ('ancho', 'alto', 'casillas', 'cuerpos', 'dos', 'tres', 'sitios', 'escapan')}}}
# --- dónde falla
perd = [k for k in claves if not E['s2.bin:1200'][k][0]]
def partida(k, c='s2.bin:1200'):
    t = trazas(EX, k, c); return None if t is None else {'mundo': k[1], 'semilla': k[0], 'segundos': seg(E[c][k][0]), 'minimo': seg(E[c][k][1]), 'pasos': pasos(t)}
FORMA = 'Rejilla de hexágonos (filas impares, medio sitio a la derecha). «pasos»: ocho letras por paso, dos por cuerpo en base 36: cazadora 1, 2, 3 y presa; cada par es la casilla (fila por ancho más columna). El primer paso es la salida. Después se repite: mueve la presa, mueven las tres, mueve la presa. Cada movimiento de la presa son 0,2 s y ellas responden 0,09 s después.'
if perd:
    k = perd[0]; w = W[k[:2]]; mism = [q for q in claves if q[:2] == k[:2] and E['s2.bin:1200'][q][0]]; g = sorted(mism, key=lambda q: E['s2.bin:1200'][q][0])[len(mism) // 2]
    datos['falla'].append({'t': f'{len(perd)} de {N} partidas {"se le escapó" if len(perd) == 1 else "se le escaparon"}: un minuto rondándola sin cerrar.', 'muestra': {'forma': FORMA, 'mundo': {'ancho': int(w['ancho']), 'alto': int(w['alto']), 'casillas': w['casillas']}, 'partida': partida(k), 'ganada': partida(g), 'misma_sin_imaginar': partida(k, 's2.bin:0'), 'misma_directas': partida(k, 'directas')}})
else:
    k = max(claves, key=lambda q: E['s2.bin:1200'][q][0]); w = W[k[:2]]; mism = [q for q in claves if q[:2] == k[:2] and q != k]; g = sorted(mism, key=lambda q: E['s2.bin:1200'][q][0])[len(mism) // 2]
    datos['falla'].append({'t': f'La que más le costó: {coma(E["s2.bin:1200"][k][0] * TURNO)} segundos, cuando bastaban {coma(E["s2.bin:1200"][k][1] * TURNO)}.', 'muestra': {'forma': FORMA, 'mundo': {'ancho': int(w['ancho']), 'alto': int(w['alto']), 'casillas': w['casillas']}, 'partida': partida(k), 'ganada': partida(g), 'misma_sin_imaginar': partida(k, 's2.bin:0'), 'misma_directas': partida(k, 'directas')}})
datos['falla'].append({'t': f'Caza, pero no por el camino más corto: tarda {coma(media("s2.bin:1200"))} segundos de media y bastaban {coma(minimo)}.'})
PAG = lee('pagina'); OTRA = lee('repite'); FMA = lee('sinfma'); V4 = lee('otroprocesador')
if completa(OTRA, 'nueva.bin:1200') and completa(OTRA, 'nueva.bin:0'):
    datos['examen']['repetido'] = {'que': 'Otra red, entrenada desde cero con la misma receta y en otra máquina, en las mismas partidas. Es una repetición, no un promedio', 'imaginando': G('nueva.bin:1200', OTRA), 'sola': G('nueva.bin:0', OTRA), 'de': N, 'segundos': media('nueva.bin:1200', OTRA)}
CIEGA = lee('sinterreno-igual'); CORTA = lee('sinterreno'); CIEGB = lee('sinterreno-otra'); ciega = next((c for c in CIEGA if c.endswith(':1200') and completa(CIEGA, c)), None) # entrenada sin darle el terreno (tabla eS)
if ciega:
    c0 = ciega.replace(':1200', ':0')
    datos['examen']['sin_terreno'] = {'que': 'Otra red entrenada desde cero con la misma receta y los mismos pasos que la publicada, pero sin darle calculado el terreno que le queda a la presa, en las mismas partidas. Es una sola red', 'imaginando': G(ciega, CIEGA), 'sola': G(c0, CIEGA) if completa(CIEGA, c0) else None, 'de': N, 'segundos': media(ciega, CIEGA)}
    if completa(CIEGB, 'sin2.bin:1200'): datos['examen']['sin_terreno'].update(que='Dos redes entrenadas desde cero con la misma receta que la publicada, pero sin darles calculado el terreno que le queda a la presa, en las mismas partidas', otra=G('sin2.bin:1200', CIEGB), otra_sola=G('sin2.bin:0', CIEGB), otra_segundos=media('sin2.bin:1200', CIEGB))
    if completa(CORTA, 'sin-terreno.bin:1200'): # misma receta y mismos pasos por fase: solo cambia ese dato
        x = datos['examen']['sin_terreno']; corta = G('sin-terreno.bin:1200', CORTA); n, a, b = ambas('s2.bin:1200', E, ciega, CIEGA); rep = datos['examen'].get('repetido', {}).get('imaginando'); ot = x.get('otra')
        datos['decisiones'][1:2] = [{'problema': f'Con las distancias, quién llega antes y la forma del mundo no bastaba: se le escapan {N - x["imaginando"]} de {N}.', 'decision': 'Darle calculado el terreno que le queda a la presa antes de que la corten.', 'con': con, 'sin': x['imaginando'], 'unidad': f'partidas ganadas de {N}', 'casos': N, 'que': 'partidas ganadas a la presa perfecta', 'segundos_con': a, 'segundos_sin': b, 'nota': f'Redes entrenadas desde cero con la misma receta. Con el dato, {con} y {rep}; sin él, {x["imaginando"]} y {ot}. Son cuatro entrenamientos, no un promedio. La primera vez medimos {corta}, porque la que iba sin el dato se había entrenado menos: se repitió en igualdad. Los segundos son los de las {n} partidas que ganan las dos.'}]
        datos['dado'][2] = f'El terreno que le queda a la presa antes de que la corten. Ayuda: sin él, dos redes entrenadas igual ganan {x["imaginando"]} y {ot} de {N}.'
OTROS = lee('otrosmundos')
if completa(OTROS, 's2.bin:1200'):
    datos['examen']['otros_mundos'] = {'que': 'La misma red en otros 30 mundos, medida después y en otra máquina (semilla 2026)', 'imaginando': G('s2.bin:1200', OTROS), 'de': N, 'segundos': media('s2.bin:1200', OTROS)}
if completa(PAG, 'pagina:1200'):
    datos['limites'].insert(1, f'Las cifras son del programa de medir. Tal como corre en la página, con los números redondeados a 16 bits, gana {G("pagina:1200", PAG)} de {N}.')
    datos['examen']['en_la_pagina'] = {'que': 'Lo mismo con lo que corre en la página: WebAssembly y los números de la red redondeados a 16 bits', 'imaginando': G('pagina:1200', PAG), 'sola': G('pagina:0', PAG), 'de': N}
if regla: datos['examen']['filas'].insert(1, {'que': 'Sin red ni imaginación: una buena regla escrita a mano', 'gana': G(regla, UNO), 'de': N, 'segundos': media(regla, UNO)})
D0 = {(int(r['semilla']), int(r['mundo']), int(r['partida'])): float(r['dice']) for f in glob.glob(f'{BASE}/dice/*.csv') for r in csv.DictReader(open(f))}
gan = [k for k in claves if E['s2.bin:1200'][k][0]]
if len(D0) == N:
    dice = sum(D0[k] for k in gan) / len(gan) * TURNO; menos = sum(D0[k] < E['s2.bin:1200'][k][0] for k in gan) / len(gan)
    datos['examen']['calculo']['al_empezar'] = {'que': 'Lo que calcula antes de empezar cada partida del examen y lo que tarda de verdad, de media en las que gana', 'calcula': round(dice, 1), 'tarda': media('s2.bin:1200'), 'dice_de_menos': round(menos, 2)}
    datos['falla'].append({'t': f'Cree que juega mejor de lo que juega: antes de empezar calcula {coma(dice)} segundos y tarda {coma(media("s2.bin:1200"))}. En el {round(menos * 100)} % de las partidas dice de menos.'})
datos['falla'].append({'t': f'Al calcular cuánto quedaría si los dos jugaran perfecto falla {coma(sum(err) / len(err))} segundos de media. Respondiendo siempre {es(round(medio * TURNO))} se fallaría {coma(tonto)}: acierta, pero no por mucho.'})
if ESTANCO: datos['falla'].append(ESTANCO)
if 'casos' in (datos.get('cuadro') or {}): # las tres que cuentan el trabajo
    datos['cifras'][2] = {'v': f'{G(regla, UNO)} de {N}', 'que': 'las que gana la mejor regla escrita a mano que se ha encontrado, sin red'}
if completa(FMA, 's2.bin:1200') and completa(V4, 's2.bin:1200'):
    gf = G('s2.bin:1200', FMA)
    datos['examen']['otro_redondeo'] = {'que': 'El mismo programa y los mismos números, compilado sin instrucciones FMA. Redondea de otra forma, cambia cada partida un poco y se ve cuánto se mueve el resultado', 'gana': gf, 'de': N, 'otro_procesador': G('s2.bin:1200', V4)}
    datos['limites'].insert(2, f'El resultado se mueve unas pocas partidas según cómo redondee el procesador: {con} aquí, {gf} compilado de otra forma.')
datos = {k: v for k, v in datos.items() if v is not None}
open(SALE, 'w').write('// Datos medidos de «decide». Los escribe datos.py a partir de entrenamiento/medidas/*.csv; no se tocan a mano.\n(window.DATOS??={}).decide=' + json.dumps(datos, ensure_ascii=False, separators=(',', ':')) + ';\n')
print('examen nuevo' if vale else 'examen viejo', con, sola, rectas, 'de', N, '| dosis', list(zip(datos['dosis']['x'], datos['dosis']['gana'])), '| perdidas', perd, '| error', round(sum(err) / len(err), 2), '|', os.path.getsize(SALE) // 1024, 'kB |', [k for k in ('curva', 'cuadro') if k in datos], len(dec))
# las mismas cifras para la pieza: se escriben en decide.js, donde pone MEDIDO
e = datos.get('exacta', {}).get('escapa_con_dos', [])
q = {(x['red'], x['futuros']): x for x in (datos.get('cuadro') or {}).get('casos', [])}; p = datos['examen'].get('en_la_pagina', {})
def de(k, v, f=lambda x: x): return f(q[k][v]) if k in q else None
json.dump({'con': con, 'sola': sola, 'azar': de(('sin entrenar', 1200), 'gana'), 'regla': de(('regla a mano', 0), 'gana'), 'reglaseg': de(('regla a mano', 0), 'segundos', coma), 'mano': de(('regla a mano', 1200), 'gana'), 'pag': p.get('imaginando'), 'pagsola': p.get('sola'), 'otra': datos['examen'].get('repetido', {}).get('imaginando'), 'sinterreno': datos['examen'].get('sin_terreno', {}).get('imaginando'), 'sinterreno2': datos['examen'].get('sin_terreno', {}).get('otra'), 'uno': G(UNA, UNO) if completa(UNO, UNA) else None, 'unoseg': coma(media(UNA, UNO)) if completa(UNO, UNA) else None, 'corta': G('sin-terreno.bin:1200', CORTA) if completa(CORTA, 'sin-terreno.bin:1200') else None, 'ciegas': de((None, 1200), 'gana'), 'otros': datos['examen'].get('otros_mundos', {}).get('imaginando'), 'rectas': rectas, 'de': N, 'segundos': coma(media('s2.bin:1200')), 'minimo': coma(minimo), 'error': coma(sum(err) / len(err)), 'siempre': coma(tonto), 'dos': sum(x > .5 for x in e), 'mundos': len(e), 'sitios': int(min(x for x in e if x > .5) * 100), 'millones': round(sum(float(w['posiciones']) for w in W.values()) / len(W) / 1e7) * 10}, open(BASE + '/medido.json', 'w'))
if os.path.exists('web/decide.js'):
    import re
    d = open('web/decide.js').read(); d, n = re.subn(r'const MEDIDO=\{[^}]*\};', lambda _: 'const MEDIDO=' + re.sub(r'"(\w+)":', r'\1:', json.dumps(json.load(open(BASE + '/medido.json')), separators=(',', ':'))) + ';', d)
    assert n == 1; open('web/decide.js', 'w').write(d)
