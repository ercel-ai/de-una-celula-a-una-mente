# El mundo grande de «La que caza»: cómo se hizo

Seis cazadoras contra una presa el triple de rápida, en mundos de 30 por 18 casillas (unos 390 sitios). Otra red, desde cero. Todo en cuatro núcleos, sin tarjeta gráfica.

## Ficheros
- `grande.h`, `mundosg.h`: el mundo, los turnos y el sorteo de mundos. `redg.h`: la red (79.378 números; 13 son de relleno y no se usan) y cómo aprende. `arbolg.h`: la búsqueda. Lo que acaba en G es la pareja de lo que se llama igual en la carpeta de arriba (`MundoG` y `Mundo`, `EstadoG` y `Estado`, `ArbolG` y `Arbol`), y ahí está explicado con más detalle. `RedG` y lo que acaba en R (`TrazaR`, `adelanteR`, `aprendeR`) son de esta red; `BaseG`, `TrazaG` y `adelanteG` llevan la red de la obra a un mundo grande.
- `entrenag.cpp`: el entrenamiento. `practica.h`: lo que comparte con el de `presa/`: guardar y sortear lo jugado, elegir cada jugada al practicar y dar un paso de aprender. `gradg.cpp` comprueba las derivadas. `injerta.cpp` pasa lo aprendido a una red con más entradas.
- `mira.h`: la mejor regla a mano que hemos encontrado. Apunta las jugadas de las seis que mejor dejan las cosas, 256 en la que más caza, mira a dónde puede ir la presa y con qué le contestarían, y elige la que menos deja en el peor caso. Sin red ni árbol. `rapida.h`: la cuenta que más repite esa regla, con un bit por celda. Salen las mismas jugadas y tarda varias veces menos; lo mira `presa/comprueba.cpp`. Se usa sola en mundos de hasta 32 por 32; con `LENTA=1`, `medirg` cuenta como antes. No va en el motor de la página.
- `medirg.cpp`: el examen. La presa puede ser `g:pesos:futuros`, que al imaginar busca lo que más les conviene a ellas, o `p:pesos:futuros`, que prevé lo que suelen hacer; solo se usa en `presa/`. `criterio.txt`: qué se iba a examinar, escrito antes. `examen.sh`: la orden del examen. `afina.sh`: cómo se eligieron después los ajustes de la mejor regla. `cuenta.py`: cuántas caza cada una en un CSV. `medidas/`: los CSV, partida a partida, sin las trazas; en ellos `final-pagina.bin` se llama `r/qg.bin`. Los que llevan `afinada` son de la regla afinada después, y los `afina-*`, de cuando se afinó. Los `l-*.csv` son de antes del examen: la red f y la regla que mira, aún sin afinar, con la semilla 787, en mundos de 26 por 16, 28 por 17 y 30 por 18.
- `webg.cpp`, `compilag.sh`: el mismo motor para el navegador. `exportag.py`: red y motor a `decide-grande.js`. `cuantiza.py`: deja la red con los números redondeados que lleva la página, que es la que se examina. `igualweb.mjs`: repite partidas del examen con el motor de la página y las compara paso a paso.
- `datosg.py`: del examen a los datos de la pantalla y a `medido.json`. `elige.mjs`: las dos salidas de la película, `peli.json`, buscadas para que la red cace a la presa y la regla no; lleva grabada la partida de la regla.
- `hasta_donde.mjs`: hasta dónde llega lo que imagina la red en cada jugada, con el motor de la página (ver [Hasta dónde llega lo que imagina](#hasta-dónde-llega-lo-que-imagina)).
- `exv.cpp`: con tres o cuatro cazadoras, la solución exacta según la velocidad de la presa y el tamaño.
- `ficha.py`: lo que la pantalla dice de cómo aprendió, qué falla y cuánto costó, sacado de los CSV. Deja `ficha.json`.
- [`presa/`](presa/LEEME.md): una presa entrenada solo para escaparse de esta red, y otra, solo de la mejor regla. Se hizo después, con su criterio, su examen y su LEEME.
- `desde-cero.sh`: el entrenamiento entero, con una sola orden (ver [Entrenarla desde cero](#entrenarla-desde-cero)).
- `registros/`: los entrenamientos; qué se lanzó, a qué hora y con qué programa, en `registros/ORDENES.md`. `pesos/`: las redes de cada paso. `final.bin`: la red de la obra; `final-pagina.bin`, la misma con los números redondeados, que es la examinada.

Cada fichero empieza diciendo cómo se lanza, con sus opciones y sus variables de entorno.

## Órdenes
Todas desde esta carpeta. Las fuentes necesitan los `.h` de la carpeta de arriba.

Compilar, el examen y el motor del navegador (este, con clang):

    g++ -O3 -march=native -ffast-math -fopenmp -std=c++20 medirg.cpp -o medirg
    bash compilag.sh

Con la misma orden de `g++` se compilan `gradg.cpp`, `injerta.cpp` y `exv.cpp`. A `entrenag.cpp` hay que añadirle `-fno-finite-math-only`: sin ella el compilador quita la comprobación de que ningún número se ha roto.

Comprobar en unos segundos que sale lo guardado: son las cuatro primeras partidas de `medidas/y-424301.csv` contra `mano:400:.15:0`, con la red y con la regla. Tiene que decir «igual».

    VEL=3 ./medirg corta.csv 1 4 424301 30 18 6 600 g:final-pagina.bin:1200,regla:.3:8:16 mano:400:.15:0
    grep ^424301,0, medidas/y-424301.csv | grep mano | sed s#r/qg.bin#final-pagina.bin# > guardadas.csv
    tail -n +2 corta.csv | cmp - guardadas.csv && echo igual

Pasar el examen entero, unas dos horas en cuatro núcleos, o solo la primera partida de cada parte, unos diez minutos:

    bash examen.sh examen
    MUNDOS=1 PARTIDAS=1 bash examen.sh muestra

En una parte de los `y-*.csv` mueve a la presa una foto de la red d, `pesos/d-20.bin`; en `medidas/` se llama `r/d-20.bin`.

Repetir con el motor de la página la partida 0 del mundo 0, una vez con la red y otra con la regla, y compararla paso a paso (un par de minutos). Tiene que decir «idénticas 2 distintas 0»:

    TRAZA=1 VEL=3 ./medirg traza.csv 1 1 424301 30 18 6 600 g:final-pagina.bin:1200,regla:.6:8:256 g:final-pagina.bin:400
    python3 exportag.py final-pagina.bin decide-grande.js medido.json peli.json
    node igualweb.mjs decide-grande.js traza.csv final-pagina.bin 2

Repetir con el motor de la página las dos partidas de la película, la de la red y la de la regla (dos minutos). Tiene que salir el mismo `peli.json`:

    node elige.mjs ../../../web/decide.js ../../../web/decide-grande.js otra.json 51 249
    cmp otra.json peli.json && echo igual

Contar hasta dónde llega lo que imagina: lo guardado, al momento, y una partida otra vez, en medio minuto. Tiene que decir «igual». Las 24, quitando el `1 7012`, tardan diez minutos de un núcleo:

    node hasta_donde.mjs --cuenta medidas/hasta-donde.csv.gz
    node hasta_donde.mjs ../../../web/decide-grande.js una.csv 1 7012
    tail -n +2 una.csv | cmp - <(zgrep ^7012 medidas/hasta-donde.csv.gz) && echo igual

Los datos de la pantalla, con el examen entero ya pasado (en `medidas/` faltan las trazas, y de ellas sale la partida que se enseña):

    python3 ficha.py
    python3 datosg.py $(ls examen/[xy]-*.csv medidas/x-otras-*.csv | paste -sd,) grande_datos.json medido.json

Los `x-otras` son los dos ajustes de la regla que pasaron por el examen antes que el elegido: `examen.sh` no los repite, y la pantalla cuenta los cuatro.

Redondear una red, y contar lo que caza cada una en un examen:

    python3 cuantiza.py final.bin final-pagina.bin
    python3 cuenta.py medidas/z-26.csv

Elegir entre dos redes, con una semilla que no es de las del examen (unos minutos; luego se cuenta con `cuenta.py`). Así se eligió la red g antes que la f, `pesos/qf.bin` (`medidas/escoge.txt`); aquí, la redondeada contra la que no lo está:

    VEL=3 ./medirg elegir.csv 16 2 788 30 18 6 600 g:final-pagina.bin:1200,g:final.bin:1200 g:final-pagina.bin:400

## Entrenarla desde cero
Unas cuatro horas en cuatro núcleos:

    ./desde-cero.sh nueva

Son las cinco tandas de la red de la obra, seguidas: b, c, d, f y g, con los mismos programas (el de c, rehecho de una copia de aquel día, como cuenta `registros/ORDENES.md`), los mismos ajustes y los mismos minutos. Entre b y c, `injerta.cpp` añade las 32 medidas del conjunto. Al final `cuantiza.py` redondea la red, y el guion dice con qué orden se examina.

- **Otro azar:** `SEMILLA=2 ./desde-cero.sh otra`.
- **Los mismos pasos, y no los mismos minutos:** `POR_PASOS=1 ./desde-cero.sh nueva`. En una máquina más lenta, o que esté haciendo otras cosas, en los mismos minutos se aprende menos. Así el reloj del entrenador va con los pasos, y tarda lo que tarde.
- **Otros minutos:** `MINUTOS=12,19,12,45,30 ./desde-cero.sh media` los da por tandas. Con un solo número valen para todas: `MINUTOS=0.2 ./desde-cero.sh prueba` solo sirve para ver que todo funciona. Cada tanda dura al menos lo que tarda en jugar 15.000 situaciones, porque antes no aprende nada. Con dos hilos, en una máquina ocupada con otras cosas, la prueba tardó ocho minutos.
- **Si se corta,** se lanza otra vez igual. Se salta las tandas acabadas. En f y g, las largas, sigue desde lo último guardado, que es cada dos minutos. En b, c y d empieza otra vez la que estuviera a medias.

No sale la misma red. Aquel día b, c y d se pararon a mano, sin decidir antes cuándo. Aquí se cortan solas en el minuto de lo último que habían guardado, que es de donde siguió la tanda siguiente: el 24,2, el 38,6 y el 24,2. Esos minutos salen de comparar los pasos que llevan los ficheros de `pesos/` con los registros. La semilla de b fue la hora, y aquí es fija. Y en los mismos minutos se dan más o menos pasos según la máquina: tras cada tanda el guion dice cuántos ha dado y cuántos fueron aquel día. Entera no se ha lanzado todavía: solo se ha probado con tandas muy cortas.

## Lo que se probó, por orden
Partidas cazadas de las jugadas, en dos minutos. Las de los primeros pasos son pocas: sirven para decidir qué hacer, no para citarlas. De los pasos 1, 3 y 5 no se guardaron las partidas.

1. **La red de la obra, sin entrenar más, en mundos mayores.** Se hunde ella y la regla no: con la presa a su velocidad de siempre, cinco cazadoras y 776 sitios, la red caza 2 de 16 contra sí misma y la regla 16 de 16. Había que entrenar otra.
2. **Que la presa corra el triple.** Con la solución exacta de mundos pequeños y tres cazadoras (`exv.cpp`; lo que salió, en `medidas/tres-cazadoras.txt`): de 16 mundos resueltos enteros, de 62 a 192 sitios, en 11 se escapa desde más del 90 % de las posiciones y en 5 desde ninguna. Con tres no basta; con seis ya no hay memoria para la solución.
3. **Red b** (24 minutos, de 3 a 6 cazadoras, mundos que crecen): aprende a huir mejor que a cazar. Contra sí misma, 1 de 16; la regla, 14.
4. **Red c** (40 minutos): la misma, con 32 medidas del conjunto que antes no veía (el terreno que alcanza antes la presa, por dónde se le puede escapar, lo lejos que está cada una) y buscando a fondo solo en una de cada tres jugadas. Aprende mucho más deprisa.
5. **Red d** (25 minutos más). Con 26 a 30 casillas de ancho y seis cazadoras ya caza lo mismo o más que la regla que teníamos (22 de 24 contra 17 a 30 por 18). A 42 por 26 empatan.
6. **Red f** (90 minutos más, solo seis cazadoras, mundos de 230 a 640 casillas de rejilla).
7. **Una regla mejor.** Antes de presumir de nada se buscó una regla que mirase la respuesta de la presa (`mira.h`). Caza bastante más que la anterior, así que es la que hay que ganar. En la red, mirar un solo paso en vez de imaginar sale peor.
8. **Red g** (60 minutos más, solo mundos de 420 a 600 casillas de rejilla, los del tamaño del examen). Contra las presas de las dos últimas redes caza 53 de 64; f, 43 (`medidas/escoge.txt`). Es la de la obra.
9. **El examen** (`examen.sh`), con el criterio escrito antes y semillas sin usar: `medidas/examen.txt`. La red caza 211 de 240 y la regla que mira, 143. Aparte, en otros tamaños, de 32: 26 por 16, 32 y 28; 34 por 20, 17 y 8; 42 por 26, 1 y 5.
10. **Después del examen, la regla con otros pesos** (`medidas/ajustes-regla.txt`, semilla 793, 64 salidas): con 0,1 caza 33; con 0,3, el del examen, 37; con 0,6, 34; con 1, 32, y con 2, 31. En el mundo pequeño gana más con 1; aquí no. Solo se movió el peso, y no era lo que faltaba.
11. **El examen, repetido en otra máquina**, solo la red y la mejor regla (`medidas/repetido-*.csv`): las 480 partidas duran los mismos turnos que en `medidas/x-*.csv`.
12. **La regla, afinada de verdad** (`afina.sh`). Un jurado de IA vio que no la habíamos afinado como a la red, y que comparando más jugadas cazaba más. Se buscó dos veces, con 14 ajustes cada vez y sorteos que no son del examen. En el 660001, de 64 salidas, el mejor es `regla:.6:8:256`, con 51 (el siguiente, 46). En el 801, de 32, el mismo, con 26 (el siguiente, 22). Comparar aún más no ayuda: en los dos sorteos juntos, con 512 jugadas caza 66 de 96 y con 1.024, 67, y con 256, 77 (`medidas/tope-*.csv`; antes de medirlo se escribió que solo pasaría por el examen si cazaba más de 77). En el examen caza 173 de 240 (`medidas/x-afinada-*.csv`). Contra una red anterior caza 208 (la red, 235), y contra un programa que busca sin red, 240 las dos. En los otros tamaños, de 32 partidas, caza 29 en los mundos de 26 por 16, 15 en los de 34 por 20 y 9 en los de 42 por 26; la red, 32, 17 y 1. Con el criterio del examen, los dos primeros son empates y en el último gana la regla. Pensar más le cuesta: a un núcleo, 71 milésimas de segundo por jugada; la red, 29, y la regla sin afinar, 5 (`medidas/tiempos-afinada.txt`). Es de antes de `rapida.h`. Con ella juega igual y tarda entre cinco y siete veces menos, menos que la red. Lo medimos en una máquina ocupada con otras cosas.

    Las dos búsquedas no fueron ajenas al examen. La del 660001 la hizo el jurado, en otra máquina, y a medio camino pasó por el examen otros dos ajustes, `regla:.1:8:16` y `regla:1:8:64`, que cazan 141 y 165 (`medidas/x-otras-*.csv`). La del 801 empezó después, sabiendo ya que comparar más jugadas ayudaba. Y el elegido pasó por el examen dos veces, una en cada máquina, con los mismos turnos (`medidas/repetido-afinada-*.csv`). Todo eso favorece a la regla, no a la red.

En total, unas cuatro horas de cuatro núcleos y unas 83.000 partidas.

## Hasta dónde llega lo que imagina
La página dice que los 1.200 futuros de cada jugada son más anchos que hondos: que 72 de cada 100 llegan a mover a la presa y 32, a la jugada siguiente de las seis. De aquí salen esas cifras.

Se jugaron 24 partidas enteras con el motor y la red de la página, `hasta_donde.mjs`, con las reglas del examen y en mundos que no son los suyos: las semillas van de la 7001 a la 7024. La red caza en 23. En cada una de sus 2.011 jugadas se cuenta qué parte de los futuros llega a que mueva la presa y qué parte, a que vuelvan a mover las seis (`medidas/hasta-donde.csv.gz`).

| De cada 100 futuros | Media de las jugadas | Margen del 95 % | La jugada mediana | Media de las partidas |
|---|---|---|---|---|
| Llegan a mover a la presa | 72,4 | de 67,6 a 77,7 | 77,7 | 75,9 |
| Llegan a la jugada siguiente de las seis | 31,7 | de 24,7 a 39,2 | 21,9 | 36,9 |

- La página da la media de las jugadas, y ahí una partida larga pesa más que una corta. El margen se saca sorteando partidas enteras.
- **Cambia mucho de una jugada a otra.** En 40 de cada 100 jugadas, menos de 5 futuros de cada 100 llegan a la siguiente de las seis.
- Lo más lejos que llega algún futuro es, en la jugada mediana, el cuarto paso de la presa, que da tres por cada uno de ellas. El que más, el 21.
- Quien hizo la página lo midió con otro programa y le salió lo mismo: 2.011 jugadas, 72 y 32. No guardó las jugadas. Estas son de repetirlo entero.
- No dice si le vendría bien mirar más lejos. Eso no se ha medido.

## Lo que no se ha medido
- Si seis cazadoras perfectas la cogerían siempre a este tamaño: no hay solución con la que comparar.
- Cuánto varía el resultado al entrenar otra vez desde cero: esta red se ha entrenado una sola vez.
- Una presa que no salga de estas redes y sepa huir igual de bien. Las de [`presa/`](presa/LEEME.md) practicaron solo para escaparse, y lo hacen mejor, pero parten de esta red: la red baja de 211 a 177 contra la suya, y la regla, de 173 a 132. Contra un programa que busca sin red (`mano:400:.15:0`), las dos cazan las 240 de 240.
