# El mundo grande de «La que caza»: cómo se hizo

Seis cazadoras contra una presa el triple de rápida, en mundos de 30 por 18 casillas (unos 390 sitios). Otra red, desde cero. Todo en cuatro núcleos, sin tarjeta gráfica.

## Ficheros
- `grande.h`, `mundosg.h`: el mundo, los turnos y el sorteo de mundos. `redg.h`: la red (79.378 números; 13 son de relleno y no se usan) y cómo aprende. `arbolg.h`: la búsqueda. Lo que acaba en G es la pareja de lo que se llama igual en la carpeta de arriba (`MundoG` y `Mundo`, `EstadoG` y `Estado`, `ArbolG` y `Arbol`), y ahí está explicado con más detalle. `RedG` y lo que acaba en R (`TrazaR`, `adelanteR`, `aprendeR`) son de esta red; `BaseG`, `TrazaG` y `adelanteG` llevan la red de la obra a un mundo grande.
- `entrenag.cpp`: el entrenamiento. `gradg.cpp` comprueba las derivadas. `injerta.cpp` pasa lo aprendido a una red con más entradas.
- `mira.h`: la mejor regla a mano que hemos encontrado. Apunta las jugadas de las seis que mejor dejan las cosas, 256 en la que más caza, mira a dónde puede ir la presa y con qué le contestarían, y elige la que menos deja en el peor caso. Sin red ni árbol.
- `medirg.cpp`: el examen. `criterio.txt`: qué se iba a examinar, escrito antes. `examen.sh`: la orden del examen. `afina.sh`: cómo se eligieron después los ajustes de la mejor regla. `cuenta.py`: cuántas caza cada una en un CSV. `medidas/`: los CSV, partida a partida, sin las trazas; en ellos `final-pagina.bin` se llama `r/qg.bin`. Los que llevan `afinada` son de la regla afinada después, y los `afina-*`, de cuando se afinó. Los `l-*.csv` son de antes del examen: la red f y la regla que mira, aún sin afinar, con la semilla 787, en mundos de 26 por 16, 28 por 17 y 30 por 18.
- `webg.cpp`, `compilag.sh`: el mismo motor para el navegador. `exportag.py`: red y motor a `decide-grande.js`. `cuantiza.py`: deja la red con los números redondeados que lleva la página, que es la que se examina. `igualweb.mjs`: repite partidas del examen con el motor de la página y las compara paso a paso.
- `datosg.py`: del examen a los datos de la pantalla y a `medido.json`. `elige.mjs`: las dos salidas de la película, `peli.json`, buscadas para que la red cace a la presa y la regla no; lleva grabada la partida de la regla.
- `exv.cpp`: con tres o cuatro cazadoras, la solución exacta según la velocidad de la presa y el tamaño.
- `ficha.py`: lo que la pantalla dice de cómo aprendió, qué falla y cuánto costó, sacado de los CSV. Deja `ficha.json`.
- `desde-cero.sh`: el entrenamiento entero, con una sola orden (ver [Entrenarla desde cero](#entrenarla-desde-cero)).
- `registros/`: los entrenamientos; qué se lanzó, a qué hora y con qué programa, en `registros/ORDENES.md`. `pesos/`: las redes de cada paso. `final.bin`: la red de la obra; `final-pagina.bin`, la misma con los números redondeados, que es la examinada.

Cada fichero empieza diciendo cómo se lanza, con sus opciones y sus variables de entorno.

## Órdenes
Todas desde esta carpeta. Las fuentes necesitan los `.h` de la carpeta de arriba.

Compilar, el examen y el motor del navegador (este, con clang):

    g++ -O3 -march=native -ffast-math -fopenmp -std=c++20 medirg.cpp -o medirg
    bash compilag.sh

Con la misma orden de `g++` se compilan `entrenag.cpp`, `gradg.cpp`, `injerta.cpp` y `exv.cpp`.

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
12. **La regla, afinada de verdad** (`afina.sh`). Un jurado de IA vio que no la habíamos afinado como a la red, y que comparando más jugadas cazaba más. Se buscó dos veces, con 14 ajustes cada vez y sorteos que no son del examen. En el 660001, de 64 salidas, el mejor es `regla:.6:8:256`, con 51 (el siguiente, 46). En el 801, de 32, el mismo, con 26 (el siguiente, 22). Comparar aún más no ayuda: en los dos sorteos juntos, con 512 jugadas caza 66 de 96 y con 1.024, 67, y con 256, 77 (`medidas/tope-*.csv`; antes de medirlo se escribió que solo pasaría por el examen si cazaba más de 77). En el examen caza 173 de 240 (`medidas/x-afinada-*.csv`). Contra una red anterior caza 208 (la red, 235), y contra un programa que busca sin red, 240 las dos. En los otros tamaños, de 32 partidas, caza 29 en los mundos de 26 por 16, 15 en los de 34 por 20 y 9 en los de 42 por 26; la red, 32, 17 y 1. Con el criterio del examen, los dos primeros son empates y en el último gana la regla. Pensar más le cuesta: a un núcleo, 71 milésimas de segundo por jugada; la red, 29, y la regla sin afinar, 5 (`medidas/tiempos-afinada.txt`).

    Las dos búsquedas no fueron ajenas al examen. La del 660001 la hizo el jurado, en otra máquina, y a medio camino pasó por el examen otros dos ajustes, `regla:.1:8:16` y `regla:1:8:64`, que cazan 141 y 165 (`medidas/x-otras-*.csv`). La del 801 empezó después, sabiendo ya que comparar más jugadas ayudaba. Y el elegido pasó por el examen dos veces, una en cada máquina, con los mismos turnos (`medidas/repetido-afinada-*.csv`). Todo eso favorece a la regla, no a la red.

En total, unas cuatro horas de cuatro núcleos y unas 83.000 partidas.

## Lo que no se ha medido
- Si seis cazadoras perfectas la cogerían siempre a este tamaño: no hay solución con la que comparar.
- Cuánto varía el resultado al entrenar otra vez desde cero: esta red se ha entrenado una sola vez.
- Una presa que no salga de estas redes y sepa huir igual de bien. Contra un programa que busca sin red (`mano:400:.15:0`), las dos cazan las 240 de 240.
