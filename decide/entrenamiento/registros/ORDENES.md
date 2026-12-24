# Registros del entrenamiento de «decide»

Todo es del 23-12-2026, en horas UTC. Los `.log` y las fotos son los ficheros originales. Los que empiezan por «Salida copiada…» se sacaron por programa de la consola, porque solo salieron en pantalla.

En las órdenes, `r/` es la carpeta de resultados y los números son: minutos, pesos de entrada (`-` es desde cero), futuros por jugada y ritmo.

## Máquina
4 núcleos, 15 GB de memoria, sin tarjeta gráfica: `maquina/sesion.txt`, mirado al empezar. `maquina/lscpu.txt` se sacó a las 18:28, después de un reinicio; coincide en núcleos y memoria caché con lo mirado al empezar.

## Compilar
    g++ -O3 -march=native -ffast-math -fopenmp -std=c++17 entrena.cpp -o entrena

- Los arranques b y c y los intentos d a i se compilaron con `-std=c++20`; a, j y los dos afinados, con `c++17`.
- `examen.cpp` y `capacidad.cpp` llevan las mismas banderas, y `duelo.cpp` también, con `-std=c++20`. `suenos.cpp` va sin `-fopenmp` y con `-DNATIVO`. `lento.cpp` y `dos.cpp`, con `-O3 -march=native -fopenmp -std=c++17`.
- `entrena.cpp`, `medir.cpp`, `exacto2.h` y `compila.sh` llevan cambios hechos después (19:55), y ninguno toca el entrenamiento ni el examen: avisan si falta un fichero, crean la carpeta de salida y compilan sin AVX-512.
- `D2` vale siempre 32, su valor por defecto. Ninguna orden lo cambia.

## Desde cero hasta r6.bin (20.435 partidas)
Fueron tres arranques, no uno. Cada uno sigue desde los pesos del anterior, con el contador de pasos a cero.

| | Orden | Registro | Se aprovecha hasta |
|---|---|---|---|
| a | `FOTOS=r/foto ./entrena r/a.bin 600 - 126 3e-3` | `desde-cero/a.log` | 9.518 partidas (minuto 6,3 a 6,7 de 11) |
| b | `FOTOS=r/foto ./entrena r/b.bin 84 r/base.bin 126 1.5e-3` | `desde-cero/b.log` | 16.861, `r5.bin` (minuto 3,8 a 4,2 de 5) |
| c | `FOTOS=r/foto ./entrena r/c.bin 75 r/base2.bin 126 1e-3` | `desde-cero/c.log` | 20.435, `r6.bin` (minuto 1,8 a 2,1 de 2,7) |

- Los minutos de la orden (600, 84 y 75) son un tope: los tres se pararon a mano. En b y c también marcan cuánto tarda en bajar el ritmo.
- a y b se estropearon al seguir, y se volvió a unos pesos anteriores. `r3.bin` es de la parte de a que se descartó.
- El código cambió entre un arranque y otro. Los cambios están en `desde-cero/ordenes.txt`, y el código de a, en `desde-cero/codigo-de-a.txt`.

## Afinar
| | Orden | Registro | Termina en |
|---|---|---|---|
| s | `SOLO=1 MEJ=1.0 ./entrena5 r/s.bin 10 r/base3.bin 210 1.5e-3` | `afinar/s.log` | 30.155 partidas, `s1.bin`; 10 minutos enteros |
| t | `SOLO=2 MEJ=1.0 ./entrena6 r/t.bin 11 r/base6.bin 250 1.5e-3` | `afinar/t.log` | 41.422 partidas, `s2.bin` = `pesos.bin`; 11 minutos enteros |

`base3` es r6 y `base6` es s1, con el contador a cero. `entrena5` y `entrena6` son versiones de `entrena.cpp`; el `entrena.cpp` de la carpeta es el de `entrena6`. Órdenes completas: `afinar/ordenes.txt`. En total, la línea que acaba en `pesos.bin` suma unos 33 o 34 minutos de entrenamiento. Pesos, partidas y huellas de cada fichero: `linaje.txt`.

## Medir
**El examen que se publica** es el de las semillas 424201, 424202 y 424203: 480 partidas, 30 mundos, `medir.cpp`. Las semillas se escribieron a las 18:33:38, antes de mirar nada con ellas y con la red ya terminada (17:32). Órdenes, con hora: `medir/examen-ordenes.txt`. Partidas, una a una: `../medidas/`.

El primer examen fue este, 160 partidas por semilla contra una presa que juega perfecto:

    ./examen s2.bin 1200 10 16 20261223    → medir/final-20261223.txt
    ./examen s2.bin 1200 10 16 20261224    → medir/final-20261224.txt
    ./examen s2.bin 1200 10 16 20261225    → medir/final-20261225.txt
    ./duelo s2.bin 1200 60 20261223        → medir/final-duelo.txt

**Esas tres semillas ya se habían usado antes para medir r6** (`medir/examen-a.txt`, `-b` y `-c`, mismas órdenes con `r6.bin`). No se usaron para elegir entre s1 y s2.

Antes y después de afinar, con los mismos mundos:

    ./duelo r6.bin 200 64 3      → medir/duelo-r6.txt
    ./duelo s1.bin 200 64 3      → medir/duelo-s1.txt
    ./duelo s2.bin 200 64 3      → medir/duelo-s2.txt
    ./suenos s2.bin 40 200 1 0   → medir/suenos-s2.txt

`suenos-s2.txt` es de un `motor.cpp` anterior, que soñaba una vez en lugar de elegir entre seis. Con el que se entrega, la misma red caza en el 52 % de los futuros que enseña, no en el 18 %: `medir/suenos-ahora.txt`.

`suenos` de r6 y s1, y los exámenes cortos con las semillas 5, 20261 y 20262, están en `medir/medidas-de-la-sesion.txt`.

Los pesos no son lo único que cambió: a las 16:44 se añadió la regla de no repetir una situación. Con los mismos pesos (r6) y los mismos 24 mundos, `duelo` contra sí misma pasó del 54,2 % al 95,8 % (`lo-que-salio-mal/medidas-de-la-sesion.txt`).

## Lo que salió mal
**Seguir entrenando la red entera desde r6.** Siete intentos, `d.log` a `j.log`; órdenes y cambios en `lo-que-salio-mal/ordenes.txt`.

| | Orden | Se midió |
|---|---|---|
| d | `./entrena r/d.bin 72 r/base3.bin 126 5e-4` | no |
| e | `./entrena r/e.bin 70 r/base3.bin 126 8e-4` | no |
| f | `./entrena2 r/f.bin 70 r/base3.bin 126 8e-4` | sí, como `r8.bin` |
| g | `./entrena2 r/g.bin 66 r/f.bin 126 7e-4` (sigue desde f) | no |
| h | `./entrena3 r/h.bin 64 r/base5.bin 126 1e-3` | no |
| i | `./entrena3 r/i.bin 62 r/base3.bin 126 1.5e-4` | sí, a mitad, como `r9.bin` |
| j | `OMP_NUM_THREADS=3 ./entrena4 r/j.bin 38 r/base3.bin 126 1.5e-4` | sí |

Las medidas están en `medidas-de-la-sesion.txt`, `duelo-r9.txt`, `duelo-j.txt` y los `examen-*.txt` de esa carpeta. d, e, g y h se descartaron solo por su registro.

Los dos últimos se midieron más tarde en el examen que se publica, con sus pesos finales: i gana 344 de 480 y j, 426. r6, de donde salían, 471 (`medidas/f`; r6 está en `medidas/c` y `medidas/e`).

**Prueba de capacidad**: `MAPAS=14 ./capacidad x 1 - 40 3e-3` → `lo-que-salio-mal/capacidad.txt`. La red aprende de la solución exacta para saber si le cabe. Esos pesos se tiraron. Se hizo dos veces, y entre una y otra (16:15:28) se añadió a la entrada de la red el terreno que le queda a la presa antes de que la corten, la tabla `tabla_terreno` de `cerebro.h`: el error en mundos nuevos bajó de 4,50 a 3,83 turnos. O sea, la solución exacta no entrenó la red que se publica, pero sí ayudó a decidir qué información recibe.

**Arranques desde cero abandonados** antes de a: `intentos-anteriores.txt`, `v1-a.log` y `v2-a.log`.

## Dos cuerpos
La medida a la mitad de velocidad es de `lento.cpp`. `dos.cpp` mide otra cosa, dos cuerpos a la misma velocidad que la presa, y ahí siempre la cogen (`dos-cuerpos/misma-velocidad.txt`).

- `dos-cuerpos/lento.txt`: todas las órdenes y salidas.
- `dos-cuerpos/los-38-mundos.txt`: las 38 líneas. La presa escapa siempre desde entre el 90,39 % y el 98,85 % de las posiciones. Hay otros 8 mundos medidos aparte, dentro de ese margen.
- Con tres cuerpos, `lento.cpp` resolvió 28 mundos distintos y el examen final, otros 30: ninguna posición con escape.

## Fotos de los pesos
En `fotos/` están todas las redes con las que se midió la curva (`../medidas/c`). `r6.bin` y `s1.bin` van recortadas a la media de los pesos, que es lo que juega; su huella en `linaje.txt` es la del fichero entero.

`fotos/sin-terreno.bin` es la red entrenada sin el terreno, recortada igual. Se entrenó en otra máquina con `desde-cero.sh`, los mismos minutos por fase y una línea cambiada en `cerebro.h`: `i[10] = 0;` en vez de `i[10] = mn(seg[c], ND - 1);`. Para medirla hay que compilar `medir.cpp` con esa misma línea. Durante la última fase la máquina hizo además otras tareas ligeras, alrededor de un minuto. Registro: `medir/sin-terreno.txt`; partidas: `../medidas/sinterreno`. Esa comparación se tiró: con los mismos minutos dio muchos menos pasos.

`fotos/sin-terreno-igual.bin` es la que vale, con el mismo cambio en `cerebro.h` y los mismos pasos por fase que `pesos.bin`: 1.780, 1.090 y 480 en las tres primeras; 1.630 y 1.760 en las dos últimas, donde la publicada dio 1.650 y 1.780. En total jugó 37.274 partidas contra sí misma; la publicada, 41.422. Las órdenes van al principio de `medir/sin-terreno-igual.txt`. `RITMO` y `PASOS` hacen que el calendario dependa de los pasos y no de lo ocupada que esté la máquina. Partidas: `../medidas/sinterreno-igual`.

`fotos/i.bin` y `fotos/j.bin` son los dos intentos de seguir con la red entera que se midieron en el examen (344 y 426), recortados igual.

`fotos/foto-300`, `-949`, `-3000` y `-9487` son del arranque a, antes del punto en que se dejó, así que están en la línea de `pesos.bin`. El nombre es el umbral; las partidas reales son 535, 977, 3.034 y 9.518.

`fotos/foto-0` no es el principio de ese entrenamiento. Es otra red al azar, sacada después con `./entrena r/z.bin 0.03 - 8 1e-12`.

Las cinco redes de [`resultados/desde-cero/`](../../../resultados/desde-cero/) (`caza-con-1`, `-2` y `-3`; `caza-sin-1` y `-2`) se entrenaron en otra máquina con `desde-cero.sh`. Cada carpeta trae sus pesos, el registro de las cinco fases, sus partidas del examen y `entrenamiento.json`, con los pasos de cada fase y las partidas que jugó contra sí misma. Las `sin` llevan el mismo cambio en `cerebro.h`. La tabla con las siete está en `LEEME.md`.

## Lo que falta
- La red al azar con la que empezó a: no se guardó.
- No se puede repetir igual: la semilla del entrenamiento es la hora (`mt(time(0))`).
- `cerebro.h` tal como estaba en a: no hay copia entera, solo los dos cambios que se le hicieron después (`desde-cero/ordenes.txt`).
- Los registros de tres arranques parados enseguida (el primero de e, el primero de s y el primero de t): los pisó el siguiente. Del de s quedan cuatro líneas en `afinar/ordenes.txt`.
- `duelo` de r6 con 1.200 futuros y 100 mundos (17:03): se paró antes de acabar y no dejó salida.

## Pruebas de la página, 23-dic por la noche
Una revisión con casos raros encontró fallos y se corrigieron: frases con cifras que no tocaban con dos cuerpos o con una red a medio entrenar, un examen dejado a medias que contaba mal, la obra parada al girar el móvil y la imagen perdida si el navegador suelta la tarjeta gráfica. En `pruebas/` están las del recorrido normal; los casos raros se probaron aparte.

Las rutas `` que salen en los registros son las de la máquina donde se entrenó. Se dejan como salieron.
