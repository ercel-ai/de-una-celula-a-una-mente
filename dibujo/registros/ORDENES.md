# Registros de la que dibuja

Todo del 23 de diciembre de 2026, en un contenedor en la nube con 4 núcleos (`lscpu.txt`), sin tarjeta gráfica. Los ficheros están copiados tal cual. Donde se ha extraído algo del historial de la consola se dice.

## Entrenamiento (`entrenamiento/`)

| fichero | qué es |
|---|---|
| `preparacion-datos.log` | paso de Quick, Draw! a matrices (`fuente/datos/prep.py`) |
| `0-pytorch-abandonado.log` | primer intento, con PyTorch: el ritmo acumulado que apunta el registro va de 255 a 349 dibujos por segundo, con otras pruebas en marcha en la misma máquina. No sirve para comparar: la comparación buena está en `ritmo/`. Se dejó al minuto 17 y no llegó a guardar pesos. No forma parte de la red final |
| `1-hasta-interrupcion.log` | la red definitiva, primera parte. Se cortó al minuto 68 porque se apagó la máquina. El último punto guardado es el del minuto 65 |
| `2-reanudado-final.log` | segunda parte, desde ese punto guardado, 13,2 minutos |

Órdenes exactas, en la carpeta de trabajo, con el ejecutable de `fuente/entrenador/compila.sh`:

```
# 16:11:59 UTC. valida.lotes tiene que estar en la misma carpeta que el ejecutable
./entrenador --min 94 --sal corre/v2 --tren tren.bin --examen examen.bin
# 17:28:08 UTC. v2-65min.bin es el último v2.bin que se guardó
./entrenador --min 13.2 --decae --lr 0.0088 --de v2-65min.bin --sal corre/v3 --tren tren.bin --examen examen.bin
```

La reanudación empieza con el optimizador vacío: el punto guardado solo tiene los pesos medios. Los 78 minutos son 64,9 más 13,2. Los minutos 65 a 68 de la primera parte se perdieron y no cuentan. Los pasos (18.553 más 6.083, según las últimas líneas de cada registro) y los dibujos vistos (6,2 millones) tampoco los incluyen.

La semilla sale del reloj, así que repetirlo da una red parecida, no la misma.

`vuelca.py` vuelca lotes iguales para PyTorch y para el entrenador propio. `comprobar-salidas.txt` y `medir-salidas.txt` están extraídos del historial de la consola, con su hora: son las comprobaciones de aquel momento, con lotes de prueba. `comprobar-final.txt` es la misma comprobación repetida a las 18:23 UTC con los pesos definitivos. Al final dice «FALLOS: 3», uno por lote: el programa pide que el gradiente de cada matriz tenga un coseno mayor de 0,999 con el de PyTorch en 32 bits y, con la red ya entrenada y los gradientes muy pequeños, la peor de las 60 se queda en 0,9975, 0,9987 y 0,9985. La mediana es 0,9999 y el error relativo mediano (2 %) es menor que el de PyTorch en bf16 (3 %). Las pérdidas coinciden con diferencias relativas de 3 por 100.000. Con los pesos de prueba de las 16:07 y 16:14 pasaba entero («TODO CUADRA»).

`aprende/` es una **repetición** hecha después (18:26 UTC), con el mismo programa y las mismas órdenes que la primera parte, solo para guardar fotos de la red al principio, que en la primera no se guardaron. No es la misma tirada.

`aprende/aprende_crudo.json`: el mismo encargo a la red en ocho momentos, al primer intento y con la misma semilla (`respaldo/aprende.js`). Seis salen de la repetición; los dos últimos, de la red definitiva.

### PyTorch contra el programa propio (`entrenamiento/ritmo/`)

**La que vale: `ritmo/2/`, 22:02 a 22:15 UTC.** `mide2.sh` pasa los mismos 80 lotes (19.707 dibujos, lotes de 11.000 puntos) por el programa en C++ y por PyTorch, uno detrás de otro y tres vueltas alternas. Fuente en `fuente/entrenador/pytorch/`.

| quién | dibujos por segundo, tres vueltas | mediana |
|---|---|---|
| programa propio (59.121 dibujos en 33,5, 25,9 y 28,9 s) | 1.765, 2.283, 2.046 | 2.046 |
| PyTorch, 4 procesos, atención a mano, compilado | 813, 709, 915 | 813 |
| PyTorch, 4 procesos, `scaled_dot_product_attention`, compilado | 445, 584, 506 | 506 |
| PyTorch, 1 proceso de 4 hilos, como `entrena.py` | 482 (una vuelta) | |
| PyTorch, 1 proceso de 4 hilos, `scaled_dot_product_attention` | 289 (una vuelta) | |

- Son 2,5 veces, tanto con las medianas como con las mejores vueltas (2.283 contra 915). La máquina es compartida y las vueltas varían: por eso se dan las tres. Durante las dos primeras hubo lecturas de ficheros a la vez.
- A PyTorch no se le cuentan ni la compilación ni la primera pasada por los lotes. Al programa propio no se le quita nada.
- PyTorch no usa `scaled_dot_product_attention` porque aquí va más despacio: secuencias cortas (unas 43 fichas) en las que su vuelta atrás no aprovecha AMX. La misma primera pérdida en las variantes de cuatro procesos: 11,97662.
- Durante el entrenamiento de verdad el ritmo medio fue menor (6,2 millones de dibujos en 78 minutos, 1.325 por segundo) porque la máquina hacía otras cosas a la vez.

**Medida anterior, retirada (`mide.sh`, `torch.log`, `propio.log`, 18:45 UTC):** 2.533 contra 463, con los datos de verdad y cuatro minutos cada uno. No era justa: PyTorch iba con `entrena.py`, en un solo proceso y sin afinar.

## Examen (`examen/`)

`examen.json`: 5.120 dibujos, 20 de cada una de las 256 cosas, sacados con semilla fija de los 1.000 últimos de cada clase, que nunca se entrenan (`fuente/datos/examen.py`). Son dibujos de Quick, Draw! (Google, CC BY 4.0). Formato: `[clase, [[x, y, empieza_trazo], …]]`.

`ex0.txt`, `ex1.txt`, `ex2.txt`: salida en bruto de los tres procesos (`examen.js`): por cada fracción del dibujo, cuántos acierta a la primera, entre tres y entre diez. `examen.txt`: la suma, en tanto por ciento.

### El examen grande (`examen/25600/`)

A las 18:32 UTC se repitió con 25.600 dibujos, 100 por clase (los 20 primeros de cada una son los de antes), con los mismos pesos de 6 bits y el mismo motor. Es el que se cita desde entonces: a la primera, 19,4 %, 30,6 %, 54,5 %, 74,2 % y 80,8 % con el 15, 25, 50, 75 y 100 % del dibujo.

- `examen25600.bin`: los dibujos. Por cada uno, un byte de clase, un byte con el número de puntos L, 2L bytes de x e y, y L bytes de pluma (1 = empieza trazo). Quick, Draw!, Google, CC BY 4.0.
- `ex0.json` a `ex3.json`: `[número, clase, (puesto de la buena, clase que dijo, seguridad) × 5 cortes]`. Puesto 0 es acierto a la primera.
- `junta.py` hace las cuentas. Los programas están en `fuente/datos/respaldo/`.

Solo entran dibujos que el juego de Google había reconocido, porque los demás se quitaron al preparar los datos.

### Los que Google descartó (`examen/descartados/`)

El juego no reconoció 7,3 de cada 100 dibujos (contados en 338.951 del principio de los ficheros). Se quitaron al preparar los datos, así que la red no ha visto ninguno. `desc.bin`: 20 de cada cosa, en el formato de `examen25600.bin` (`respaldo/bajades.py`). `exdesc.json`: respuestas (`respaldo/exdesc.js`). A la primera, 7,1 %, 10,5 %, 19,1 %, 25,2 % y 26,6 % con el 15, 25, 50, 75 y 100 % del dibujo.

### Buscar el dibujo más parecido (`examen/rival/`)

`respaldo/rival.py`: 1.024.000 dibujos de entrenamiento guardados como fotos de 28x28, y 5.120 del examen (20 por clase). Se busca por coseno y se vota entre los 1, 20 o 50 más parecidos, siempre con la misma parte del dibujo a los dos lados. Lo mejor de las tres maneras: 6,9 %, 13,2 %, 29,2 %, 42,5 % y 48,8 %. La red, con los mismos 5.120: 19,1 %, 30,9 %, 53,8 %, 74,5 % y 80,9 %.

## Terminar dibujos: el juez distinto (`juez/`)

Todo lo anterior mide adivinar. Esto mide terminar.

1. `respaldo/intentos.js` (19:00 UTC): a 1.024 dibujos no vistos, cuatro por clase, se les deja la primera cuarta parte y la red los termina 64 veces, sabiendo qué tienen que ser. Los ficheros en bruto pesan 21 MB y no se incluyen: por dibujo, `[nota al releerlo, soltura, puntos]` de cada intento.
2. `respaldo/juez.py 8 8000`: una red convolucional de 1.618.016 números, entrenada 8 minutos con 2.048.000 fotos de dibujos de personas. No comparte nada con la que dibuja. Reconoce el 79,8 % de los 25.600 del examen (`juez.log`; sus pesos no se incluyen).
3. `respaldo/juzga.py` (`juzga.txt`, `juez_crudo.json`): el juez reconoce el 43,7 % de los primeros intentos y, eligiendo el mejor de 4, 16, 32 y 64, el 66,7 %, 80,5 %, 82,3 % y 86,4 %. De los originales de las personas, el 80,1 %. Uno al azar de los 64, el 46,2 %.

El juez encontró un fallo. Hasta las 19:12 UTC, al elegir se premiaba también que el dibujo le saliera natural a la red (`exp(0,3 · soltura)`). Con esa regla se quedaba en el 75,4 % con 32 intentos y el 75,7 % con 64. `respaldo/barre.py` prueba seis pesos con dos mitades de los casos por separado (`barre.txt`): en las dos, cuanto más pesa, peor. Se quitó de la página.

`raster.py` necesita `pinta.so`: `gcc -O3 -march=native -shared -fPIC raster.c -o pinta.so -lm`.

## El examen en la página

`examen()` de `dibujo.js` usa `dibujo-examen.js` (`respaldo/hazexamen.py`): 512 dibujos, los dos primeros de cada clase del examen grande. Con la mitad de cada uno, el examen grande acierta 288 de 512. En la página, al completar los 512, salen los mismos 288 (comprobado a las 19:17 UTC).

`mira()` da las tres apuestas para un dibujo a medias. En 1.200 casos (240 dibujos de `datos.js`, cinco cortes) coincide siempre con la respuesta guardada.

## Motor (`motor/`)

Extraído del historial de la consola, con su orden y su hora:

| fichero | qué es |
|---|---|
| `cuant-salidas.txt` | cuánto se pierde con 8, 7, 6 y 5 bits por número, con redondeo simple y fino. Medido con fotos intermedias de la red, no con la final |
| `compara-salidas.txt` | el motor en C contra PyTorch, y las cuatro versiones entre sí. `compara-final.txt`: lo mismo con los pesos definitivos |
| `compara-final.txt` | motor contra PyTorch con los pesos definitivos: en coma flotante coinciden hasta la quinta cifra; con 6 bits, las cuatro versiones dan los mismos bits |
| `velocidad-salidas.txt` | puntos por segundo de cada versión. Medido mientras se entrenaba en la misma máquina, así que son cifras por debajo de lo real |
| `muestreo-salidas.txt` | dibujos de prueba |
| `memoria.txt` | con y sin memoria: mismos bits, primera medida |
| `memoria5.txt` | la medida que se cita: cinco tandas alternadas en un núcleo, con la máquina sola (`mide_memoria.js`). Mediana de 325 dibujos por segundo con memoria y 7,7 sin ella |

Los programas que las producen están en `fuente/motor/pruebas/`.
