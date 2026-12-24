# La IA que decide: cómo se hizo

Todo sale de aquí: la red, la búsqueda, el entrenamiento, las medidas y lo que corre en la página. C++ sin bibliotecas de aprendizaje automático. Cuatro núcleos, sin tarjeta gráfica.

## La IA
- `cerebro.h`: la red, 48.800 números (28 son relleno para alinear la memoria y valen 0), y su gradiente escrito a mano. `python3 gradiente.py pesos.bin` lo comprueba contra diferencias finitas (resultado en `registros/gradiente.txt`).
- `arbol.h`: imaginar antes de mover. Búsqueda en árbol guiada por la red, como AlphaZero, con tres cuerpos que mueven a la vez. Lleva la regla de no repetir situación (`Historia`).
- `mundos.h`: el generador de mundos.
- `motor.cpp`: lo que se compila a WebAssembly para la página. Usa los mismos `cerebro.h` y `arbol.h`.
- `pesos.bin`: la red que está en la página.

## Qué se le da hecho
La red no ve el mundo en bruto. Para cada sitio, `mira()` (en `cerebro.h`) le da ya calculado: la distancia a cada cuerpo, quién llega antes, el terreno que le queda a la presa antes de que la corten (`tabla_terreno`), cómo son los huecos de alrededor (`forma`), cuántos sitios hay a dos pasos (`a_dos_pasos`) y la distancia media al resto (`lejania`). La búsqueda lleva además la regla de no repetir situación. Una regla escrita a mano que solo mire el terreno y las distancias ya gana 464 de 480 (abajo, en «Medir»).

Cuánto pesa ese dato está medido, y a la segunda, con siete redes entrenadas desde cero. Todas juegan las mismas 480 partidas con 1.200 futuros:

| Red | Terreno | Gana | Segundos | Sin imaginar | Partidas de práctica | Medidas |
|---|---|---|---|---|---|---|
| la publicada | sí | 479 | 14,4 | 38 | 41.422 | `medidas/examen` |
| `caza-con-1` | sí | 473 | 12,9 | 38 | 28.552 | `medidas/repite` |
| `caza-con-2` | sí | 480 | 12,7 | 67 | 40.643 | `medidas/repite-2` |
| `caza-con-3` | sí | 480 | 11,9 | 106 | 51.795 | `medidas/repite-3` |
| `sin-terreno-igual` | no | 409 | 22,5 | 14 | 37.274 | `medidas/sinterreno-igual` |
| `caza-sin-1` | no | 415 | 21,4 | 14 | 38.951 | `medidas/sinterreno-otra` |
| `caza-sin-2` | no | 398 | 23,0 | 15 | 50.569 | `medidas/sinterreno-otra2` |

- Sin el terreno, la entrada va a cero: `fila[10] = 0` en `mira()`.
- `sin-terreno-igual` dio los mismos pasos por fase que la publicada. Las `caza-*` se hicieron con `desde-cero.sh` en otra máquina y se cortan por tiempo, así que unas practican más que otras. No es eso lo que separa a los dos grupos: la que menos gana sin el dato practicó más que tres de las que lo tienen.
- Los segundos son la media de las partidas que gana cada una.
- En la página sigue la de 479. Se eligió antes de tener las demás, y cambiarla por la mejor de cuatro mirando el examen haría que el examen dejara de medir nada.
- Pesos y registros de las `caza-*`, en [`resultados/desde-cero/`](../../resultados/desde-cero/); los de `sin-terreno-igual`, en `registros/fotos` y `registros/medir`.

La primera medida dio 266, y con ella se dijo que el terreno pesaba mucho. No valía: se dieron los mismos minutos, pero la máquina iba más cargada y en las fases b y c la red dio 270 y 130 pasos en vez de 1.090 y 480. Casi dos tercios de aquella diferencia eran entrenamiento de menos. Por eso `entrena.cpp` admite ahora `RITMO` (pasos por minuto: el reloj cuenta pasos y no segundos) y `PASOS` (cuántos dar antes de guardar y acabar). La medida vieja se conserva en `medidas/sinterreno`.

## Entrenar
    bash desde-cero.sh carpeta

Son las cinco fases seguidas, unos 34 minutos: tres con la red entera, cada una desde los pesos de la anterior, y dos que solo afinan las salidas (primero la que elige jugada y luego también la que calcula el tiempo). `a-cero.py` pone el contador a cero entre una y otra.

- La red de la página se hizo así, pero a mano y por tanteo: las dos primeras fases se estropearon al seguir y se volvió a unos pesos anteriores, y el código cambió entre fases. El guion corta antes de que pase. Órdenes originales, registros y lo que salió mal, en `registros/ORDENES.md`.
- Seguir con la red entera desde unos pesos buenos no la mejoró: se intentó siete veces; tres se midieron entonces, con pocas partidas, y cuatro se pararon al ver que su registro iba a peor. Los dos últimos se midieron después en el examen entero: 344 y 426 de 480, cuando los pesos de partida ganaban 471 (`medidas/f`, `medidas/c` y `medidas/e`). Congelar el tronco y afinar solo las salidas bajó la caza de 17,7 a 14,2 segundos en las 470 partidas que ganan las dos. En partidas ganadas, de 471 a 479: casi lo mismo que se mueve el resultado por el redondeo (abajo).
- La red de la página salió con la hora como semilla. Ahora es siempre la 1, y con `SEMILLA=2` se pide otra. Aun así, volver a lanzarlo da otra red: hay varios hilos y cada fase se corta por tiempo. Hecho tres veces en otra máquina, las nuevas ganaron 473, 480 y 480 de las mismas 480 partidas (38, 67 y 106 sin imaginar).

## Medir
No fiarse de la pérdida: medir jugando.

`medir.cpp` es el examen. Partida a partida, contra una presa que juega con la solución exacta. Con esto salen los CSV de `medidas/examen` y, de ellos, `datos.js`:

    g++ -O3 -march=native -ffast-math -fopenmp -std=c++20 medir.cpp -o medir
    for s in 424201 424202 424203; do
      ./medir medidas/examen 10 16 $s pesos.bin:1200 pesos.bin:0 pesos.bin:10 pesos.bin:50 pesos.bin:200 directas
    done
    python3 datos.py

- Los números de `./medir` son mundos, partidas por mundo y semilla. Detrás, cada jugador: `pesos:futuros`, `directas` o una regla a mano. En los CSV, `s2.bin` es `pesos.bin` y `r/foto-N` es `registros/fotos/foto-N`.
- Las órdenes de casi todas las demás carpetas, con su hora: `registros/medir/examen-ordenes.txt`. De `ajuste2`, `dice`, `repite`, `sinterreno` y `mano` no quedó la hora; ahí se dice cómo se repiten.
- Quedan fuera los mundos de más de 158 sitios, uno de cada seis de los que salen del generador. Cuántos salen de cada tamaño, en 100.000, está en `medidas/sitios.csv`: `./mundos_muestra 5 100000 | awk '{n[gsub(/1/, "", $3)]++} END {for (i in n) print i "," n[i]}' | sort -n`.
- `mano.h` tiene los dos primeros rivales escritos a mano; el tercero está en `grande/mira.h`. `mano:0:1:.6` es una regla de un paso, sin red ni búsqueda: entre todas las jugadas de las tres, la que menos sitios le deja a la presa y más cerca las pone, sin repetir situación. `mano:1200:1:1` es esa idea dentro de la misma búsqueda, con otro peso para la distancia: 440. Con el mismo peso, `mano:1200:1:.6`, gana 426 (`medidas/mano06`). Con un cuarto número, `mano:1200:1:.6:5`, la regla dice también qué jugadas mirar primero: 462. `mano:1200:0:0` es la fuerza bruta: la misma búsqueda a ciegas, con todas las jugadas iguales y el mismo valor para cualquier situación (`medidas/ciegas`). El peso de la regla sin búsqueda se eligió en otros mundos (`medidas/ajuste` y `ajuste2`); los de la que busca, no: 1 y 1 es lo mejor de tres pares probados en los del examen (0,5 y 0,5 gana 414; 1 y 0,6, 426).
- `datos.py` saca las cifras de los CSV. Las del entrenamiento (partidas, minutos y los puntos de la curva) están copiadas de `registros/linaje.txt` y de los registros.
- `examen_pagina.mjs` juega las 480 partidas con lo que hay en la página, WebAssembly y los pesos redondeados a 16 bits: gana 476, y 41 sin imaginar. Son 3 menos y 3 más que con el programa nativo.
- `anillo/`: cuánto acierta el sitio donde la página dice que la va a cazar, con el motor de la página y a la velocidad de la película.
- `exacto2.h` es la solución exacta. Usa AVX-512; en un procesador que no lo tenga se compila sola con `resuelve.h`, que da los mismos valores, más despacio y con un solo hilo. `resuelve.h` es también la que lleva la página. `prueba_resuelve.cpp` las compara estado por estado. `lento.cpp` y `viable.cpp` sí necesitan AVX-512.
- `zonas.cpp`: desde dónde se escapa con dos cuerpos (`./zonas 20261223 8 > medidas/zonas.json`). `mundos_muestra.cpp`: los mundos de ejemplo (`./mundos_muestra 5 12`). `dice.cpp`: lo que la red calcula que va a tardar antes de cada partida, para compararlo con lo que tarda. `duelo.cpp`: contra sí misma. `suenos.cpp`: cuántos futuros imaginados acaban en captura.
- `capacidad.cpp` y `afina.cpp` (este con `-DAFINA`): pruebas de si la red cabe y de las constantes de la búsqueda. Los pesos publicados no se entrenaron con la solución exacta; `capacidad.cpp` sí entrena con ella. Se usó antes de empezar, para probar qué información darle a la red, y esos pesos se tiraron.

La red también juega sin búsqueda de dos maneras. Con `pesos.bin:0` cada cuerpo elige su jugada por su cuenta, con la salida de la red que propone: 38. Con `uno:pesos.bin` la red valora todas las jugadas de las tres a la vez, un solo movimiento, como hace la regla escrita a mano: 447, en 22,3 s. Lo que añade imaginar 1.200 futuros va de 447 a 479 y de 22,3 a 14,4 s. Se mide con el mismo `medir`: `./medir medidas/unpaso 10 16 424201 uno:pesos.bin mano:0:1:.6`, y las otras dos semillas. Las mezclas de la red y la regla, y la regla guiando también la búsqueda (462), en [`resultados/rivales/`](../../resultados/rivales/LEEME.md). Allí está también la regla que se escribió después para el mundo grande, que mira qué contestará la presa: `mira:.3:8:16`, 465; con otros pesos, hasta 476.

En otros 30 mundos, medida después y en otra máquina (semilla 2026, `medidas/otrosmundos`), la misma red gana 477 de 480, en 15,9 s de media.

El examen se repite igual, partida a partida, con el mismo compilador y el mismo tipo de procesador. En otro cambian partidas sueltas, porque el redondeo no es idéntico, y el resultado se mueve unas pocas: 479 aquí, 476 en la página, 476 compilado para otro procesador (`-march=x86-64-v4`, `medidas/otroprocesador`) y 474 sin instrucciones FMA (`-mno-fma -ffp-contract=off`, `medidas/sinfma`). Casi todas las derrotas caen en el mismo mundo, el 8 de la semilla 424203.

Las tres semillas cambian los mundos, no el sorteo de las salidas: la partida 3 del mundo 5 empieza en el mismo sitio relativo en las tres. Como el mundo es otro, la partida también: quitada la media de cada mundo, lo que duran dos partidas con el mismo sorteo no se parece (correlación entre −0,02 y 0,08).

## Llevarla al navegador
    mkdir -p web && cp ../index.html ../*.js ../*.css web/
    bash compila.sh
    F=registros/fotos; python3 exporta.py pesos.bin $F/foto-0 $F/foto-300 $F/foto-949 $F/foto-3000 $F/foto-9487
    cp web/decide-motor.js web/decide-pesos.js ../

`exporta.py` mete el motor y las redes en la página, y copia los dos trozos de código que se enseñan tal cual, de las marcas `<ver … ver>` de `arbol.h` y `cerebro.h`.

`pruebas/` son las del navegador. Se lanzan desde aquí, leen la página de `web/` y dejan sus fotos en `fotos/`:

    npm install playwright && npx playwright install chromium && mkdir -p fotos
    node pruebas/api.mjs; node pruebas/flujo.mjs
