# Registros de «Imagina»

Todo del 23 de diciembre de 2026, en un contenedor en la nube con 4 núcleos (`lscpu.txt`), sin tarjeta gráfica. Los ficheros están copiados tal cual. Donde se ha extraído algo del historial de la sesión se dice.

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
./entrenador --min 94 --sal corre/v2 --tren ../cpp/tren.bin --examen ../cpp/examen.bin
# 17:28:08 UTC. v2-65min.bin es el último v2.bin que se guardó
./entrenador --min 13.2 --decae --lr 0.0088 --de v2-65min.bin --sal corre/v3 --tren ../cpp/tren.bin --examen ../cpp/examen.bin
```

La reanudación empieza con el optimizador vacío: el punto guardado solo tiene los pesos medios. Los 78 minutos son 64,9 más 13,2. Los minutos 65 a 68 de la primera parte se perdieron y no cuentan. Los pasos (18.553 más 6.083, según las últimas líneas de cada registro) y los dibujos vistos (6,2 millones) tampoco los incluyen.

La semilla sale del reloj, así que repetirlo da una red parecida, no la misma.

`vuelca.py` vuelca lotes iguales para PyTorch y para el entrenador propio. `comprobar-salidas.txt` y `medir-salidas.txt` están extraídos del historial de la sesión, con su hora: son las comprobaciones de aquel momento, con lotes de prueba. `comprobar-final.txt` es la misma comprobación repetida a las 18:23 UTC con los pesos definitivos. Al final dice «FALLOS: 3», uno por lote: el programa pide que el gradiente de cada matriz tenga un coseno mayor de 0,999 con el de PyTorch en float64 y, con la red ya entrenada y los gradientes muy pequeños, la peor de las 60 se queda en 0,9975, 0,9987 y 0,9985. La mediana es 0,9999 y el error relativo mediano (2 %) es menor que el de PyTorch en bf16 (3 %). Las pérdidas coinciden con diferencias relativas de 3 por 100.000. Con los pesos de prueba de las 16:07 y 16:14 pasaba entero («TODO CUADRA»).

`aprende/` es una **repetición** hecha después (18:26 UTC), con el mismo programa y las mismas órdenes que la primera parte, solo para guardar fotos de la red al principio, que en la primera no se guardaron. No es la misma tirada.

## Examen (`examen/`)

`examen.json`: 5.120 dibujos, 20 de cada una de las 256 cosas, sacados con semilla fija de los 1.000 últimos de cada clase, que nunca se entrenan (`fuente/datos/examen.py`). Son dibujos de Quick, Draw! (Google, CC BY 4.0). Formato: `[clase, [[x, y, empieza_trazo], …]]`.

`ex0.txt`, `ex1.txt`, `ex2.txt`: salida en bruto de los tres procesos (`examen.js`): por cada fracción del dibujo, cuántos acierta a la primera, entre tres y entre diez. `examen.txt`: la suma, en tanto por ciento.

### El examen grande (`examen/25600/`)

A las 18:32 UTC se repitió con 25.600 dibujos, 100 por clase (los 20 primeros de cada una son los de antes), con los mismos pesos de 6 bits y el mismo motor. Es el que se cita desde entonces: a la primera, 19,4 %, 30,6 %, 54,5 %, 74,2 % y 80,8 % con el 15, 25, 50, 75 y 100 % del dibujo.

- `examen25600.bin`: los dibujos. Por cada uno, un byte de clase, un byte con el número de puntos L, 2L bytes de x e y, y L bytes de pluma (1 = empieza trazo). Quick, Draw!, Google, CC BY 4.0.
- `ex0.json` a `ex3.json`: `[número, clase, (puesto de la buena, clase que dijo, seguridad) × 5 cortes]`. Puesto 0 es acierto a la primera.
- `junta.py` hace las cuentas. Los programas están en `fuente/datos/respaldo/`.

Solo entran dibujos que el juego de Google había reconocido, porque los demás se quitaron al preparar los datos.

## Motor (`motor/`)

Extraído del historial de la sesión, con su orden y su hora:

| fichero | qué es |
|---|---|
| `cuant-salidas.txt` | cuánto se pierde con 8, 7, 6 y 5 bits por número, con redondeo simple y fino. Medido con fotos intermedias de la red, no con la final |
| `compara-salidas.txt` | el motor en C contra PyTorch, y las cuatro versiones entre sí. `compara-final.txt`: lo mismo con los pesos definitivos |
| `compara-final.txt` | motor contra PyTorch con los pesos definitivos: en coma flotante coinciden hasta la quinta cifra; con 6 bits, las cuatro versiones dan los mismos bits |
| `velocidad-salidas.txt` | puntos por segundo de cada versión. Medido mientras se entrenaba en la misma máquina, así que son cifras por debajo de lo real |
| `muestreo-salidas.txt` | dibujos de prueba |

Los `.py` y `.cjs` son los programas que las producen.
