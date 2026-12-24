# Cómo se hizo la comparación con sketch-rnn, paso a paso

Las reglas y sus cambios están en [`../PROTOCOLO.md`](../PROTOCOLO.md), y lo que salió, en [`../LEEME.md`](../LEEME.md). Se hizo el 24 de diciembre de 2026 en cuatro núcleos, sin tarjeta gráfica.

Todos los programas leen lo que necesitan de la carpeta donde se lanzan y, si ahí no está, de los datos guardados (`resultados/sketch-rnn/`). Escriben siempre en la carpeta donde se lanzan. Lo mejor es una carpeta vacía: así no se pisa nada ni se cuenta con lo que dejó otra orden. Lo que no está guardado son las redes, los dibujos de aprender y los ficheros intermedios: `grandes.json`, los `.pkl`, `nu*.json`, `nt*.json`, `suyos.json` y `qe*.json`.

```
P=/ruta/al/repositorio/resultados/sketch-rnn/programas
mkdir trabajo && cd trabajo
```

## Volver a contar

Hacen falta Python 3.9 o más nuevo, numpy y, solo para volver a pasar el juez en numpy, un compilador de C.

```
python3 $P/cuenta.py                     # con los aciertos y los votos guardados
python3 $P/quien_elige.py                # quién dibuja y quién elige, con los casos guardados
for f in juez aciertos revisores votos quien_elige; do cmp $f.json $P/../$f.json; done   # no dice nada: son iguales
python3 $P/cuenta.py --juez numpy        # el juez de fotos vuelve a mirar los 752 dibujos de cada quien
```

El juez en numpy trabaja con 32 bits y cambia algún dibujo dudoso: reconoce 415, 580, 510, 604, 561, 591 y 10 donde se midieron 416, 581, 509, 604, 560, 590 y 10. En PyTorch lo hace con 16, como cuando se midió. Repetido con los pesos de `dibujo/registros/juez/juez.npz`, salieron los mismos aciertos, uno por uno. Necesita `pinta.so`, que pinta las fotos y se compila una vez:

```
R=$P/../../../dibujo/fuente/datos/respaldo
gcc -O3 -march=native -shared -fPIC $R/raster.c -o $R/pinta.so -lm
python3 $P/cuenta.py --juez pytorch
```

Con `--juez`, `aciertos.json` se escribe de nuevo en la carpeta de trabajo. Si luego se lanza ahí `cuenta.py` sin nada, cuenta con ese y no con el guardado: el programa dice en la primera línea de cuál lo lee.

## Qué hay que bajar para repetirlo entero

| Qué | De dónde | Licencia | Cómo |
|---|---|---|---|
| Las redes de sketch-rnn, unos 1,4 GB | `https://storage.googleapis.com/quickdraw-models/sketchRNN/`, carpetas `large_models`, `models` y `v3` | Apache 2.0 | `python3 $P/baja.py redes` las deja en `grandes/`, `m2/` y `v3/` |
| Los dibujos que publicó para entrenarlas | `https://storage.googleapis.com/quickdraw_dataset/sketchrnn/<cosa>.full.npz` | CC BY 4.0 | `python3 $P/baja.py dibujos` los deja en `dibujos-google/`. Solo para `vistos.py` |
| Los dibujos con que aprendió «La que dibuja», 12 GB, y 2,5 GB ya preparados | `https://storage.googleapis.com/quickdraw_dataset/full/simplified/` | CC BY 4.0 | `baja.sh` y `prep.py`, en `dibujo/fuente/datos/`. Solo para `tamanos.py` |
| El programa de Google, `@magenta/sketch` 0.2.0 | npm | Apache 2.0 | `npm pack @magenta/sketch@0.2.0 && tar xf magenta-sketch-0.2.0.tgz` lo deja en `package/`. Solo para `comprueba_red.js` |

Además, PyTorch, Node, un compilador de C (también para `comienzos.py`, que lee el examen con el programa del juez) y, para las hojas, Pillow y las letras DejaVu. Los dibujos del examen, el juez de fotos, el motor y los pesos de «La que dibuja» están en el repositorio, en `dibujo/`.

## Los pasos

**1. Comprobar que la red está bien leída.** `sketch_rnn.py` da lo mismo que el programa de Google: con cinco redes probadas, la mayor diferencia es de una parte en un millón. La primera orden avisa de que no hay WebGL: es normal.

```
node $P/comprueba_red.js package/dist/magentasketch.js grandes/cat.gen.json google.json
python3 $P/sketch_rnn.py grandes/cat.gen.json google.json
```

**2. Sacar los comienzos**, 376 de ajuste y 752 de prueba.

```
python3 $P/comienzos.py                  # comienzos.json
```

**3. El tamaño y la red de cada cosa.** Por la mediana del error; la búsqueda por la media se descartó. El tamaño es el divisor de los desplazamientos: `esc` en los ficheros que deja.

```
python3 $P/tamanos.py                    # grandes.json y elegidas.json
```

**4. Los ajustes a favor de sketch-rnn**, con los comienzos de ajuste: la temperatura y la regla para elegir entre 48.

```
T=0.1,0.2,0.3,0.4,0.5,0.62,0.8
python3 $P/rival.py ajuste aj_elegidas.pkl $T 48 elegidas.json
python3 $P/rival.py mide aj_elegidas.pkl aj_elegidas.json pytorch
python3 $P/rival.py ajuste aj_grandes.pkl $T 48 grandes.json
python3 $P/rival.py mide aj_grandes.pkl aj_grandes.json pytorch
```

Con lo que sale se escribe a mano `ajustes.json`: qué redes, la temperatura para un intento, la temperatura para 48 y la regla.

**5. La prueba.** Primero sketch-rnn, con un intento a 0,1 y a 0,62 y con 48 a 0,4. Luego la nuestra, repartida en cuatro procesos.

```
python3 $P/rival.py prueba pr_1.pkl 0.1,0.62 1 elegidas.json
python3 $P/rival.py prueba pr_48.pkl 0.4 48 elegidas.json
for k in 0 1 2 3; do node $P/nuestra.js $k 4 nu$k.json & done; wait
```

**6. Contar lo que reconoce el juez.**

```
python3 $P/cuenta.py junta --juez pytorch   # terminados.json, aciertos.json y juez.json
```

**7. A ciegas.** Se pintan las hojas, se dan a los revisores con las instrucciones de [`revisores.md`](revisores.md) y lo que devuelven se guarda en `respuestas.json`.

```
python3 $P/hojas.py                      # ciego/ y claves/
python3 $P/cuenta.py                     # con respuestas.json: revisores.json y votos.json
```

**8. Cuántos de los dibujos de la prueba había visto sketch-rnn.**

```
python3 $P/vistos.py                     # vistos.json
```

**9. La nuestra a otras temperaturas**, después de la prueba y con los comienzos de ajuste.

```
T=0.1,0.2,0.3,0.4,0.5,0.62,0.8
for k in 0 1 2 3; do node $P/nuestra.js $k 4 nt$k.json $T & done; wait
python3 $P/cuenta.py temperaturas nt0.json nt1.json nt2.json nt3.json --juez pytorch
```

**10. Quién dibuja y quién elige**, después de la prueba. Lo pidió quien la revisó. Usa `pr_48.pkl`, del paso 5. Una media hora.

```
node $P/quien_elige.js comprueba         # leer un final ya hecho da la misma nota que al dibujarlo: 0
python3 $P/quien_elige.py prepara        # suyos.json
for k in 0 1 2 3; do node $P/quien_elige.js $k 4 qe$k.json & done; wait
python3 $P/quien_elige.py cuenta pytorch # quien_elige_casos, quien_elige_finales y quien_elige.json
```

`rival.py ajuste` y `rival.py prueba` aceptan al final una lista de cosas, como `ant,tent`, para probar sin bajarlo todo. `tamanos.py` también, detrás de la carpeta de los dibujos. El azar de cada cosa no depende de las demás. Con otra versión de PyTorch o en otro procesador puede cambiar algún dibujo de sketch-rnn, porque cambian los últimos decimales. Los de la nuestra salen iguales en todos.
