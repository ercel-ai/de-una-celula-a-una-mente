# Resultados

<!-- Lo escribe herramientas/resultados.mjs. No editar a mano. -->

Todas las cifras salen de los ficheros `datos.js` de cada carpeta, que son también los que enseña la página. Cada una lleva cuántos casos hay detrás y en qué condiciones se midió.

## La que escribe

![Lo que pasa al arrancarle un trozo](figuras/repara.svg)

**Le arrancas un trozo y la dejas sola. ¿Sigue ahí la letra?** 36 formas y 64 heridas distintas en cada una: 2.304 casos por fila. Crece 100 pasos desde una célula, se le borra un disco de radio 4 a 12 células con el centro al azar sobre la forma y se la deja sola hasta el paso 2.000. Parecido: células que se ven donde deben, entre todas las que se ven o deberían verse. «Bien» es 0,90 o más. Se fijó antes de medir ninguna red: correr la forma entera una célula ya la deja en 0,80. Las tres redes reciben las mismas heridas y el mismo azar. Es una red de cada tipo, de un solo entrenamiento: son heridas distintas, no redes distintas.

| Caso | Parecido | En una de cada diez, menos de | 0,90 o más | Aún se reconoce |
|---|---|---|---|---|
| Recién crecida, paso 100 | 0,91 | 0,86 | 1.601 de 2.304 |  |
| Recién herida: lo que quedaría si la red no hiciera nada | 0,6 | 0,3 | 2 de 2.304 |  |
| 100 pasos después de la herida | 0,79 | 0,59 | 714 de 2.304 | 2.131 de 2.304 |
| 1.900 pasos después de la herida | 0,63 | 0,33 | 67 de 2.304 | 1.870 de 2.304 |
| Paso 2.000 sin haberla tocado | 0,73 | 0,52 | 143 de 2.304 |  |
| Sin averías ni memoria larga: recién crecida | 0,89 | 0,83 | 970 de 2.304 |  |
| Sin averías ni memoria larga: 100 pasos después de la herida | 0,53 | 0,01 | 35 de 2.304 | 1.788 de 2.304 |
| Sin averías ni memoria larga: 1.900 pasos después | 0,25 | 0 | 0 de 2.304 | 669 de 2.304 |
| Sin averías ni memoria larga: paso 2.000 sin haberla tocado | 0,34 | 0 | 0 de 2.304 |  |
| Con memoria larga, sin averías: recién crecida | 0,93 | 0,87 | 1.884 de 2.304 |  |
| Con memoria larga, sin averías: 100 pasos después de la herida | 0,69 | 0,32 | 395 de 2.304 | 2.058 de 2.304 |
| Con memoria larga, sin averías: 1.900 pasos después | 0,57 | 0,01 | 141 de 2.304 | 1.756 de 2.304 |
| Con memoria larga, sin averías: paso 2.000 sin haberla tocado | 0,8 | 0,59 | 560 de 2.304 |  |

«Aún se reconoce»: se parece más a su forma que a cualquiera de las otras 35. Es una medida más blanda, añadida después de ver la red anterior y antes de medir estas. Las tres redes comparten las 5.000 primeras vueltas y tienen 30.000 en total. Programa y casos, en [`entrenamiento/examen/`](../entrenamiento/examen/LEEME.md).

### Qué se quita y qué pasa

| Decisión | Con | Sin | Unidad | Casos |
|---|---|---|---|---|
| Memoria larga: en vez de empezar siempre de una célula, sigue viviendo donde se quedó. | 0,8 | 0,34 | parecido (1 es idéntica) | 2.304 |
| Averías: en tres de cada diez prácticas, como mucho, se le borra un disco antes de seguir. | 0,79 | 0,69 | parecido (1 es idéntica) | 2.304 |
| Primero solo crecer, 5.000 vueltas. Después, las averías. | 0,82 | 0,12 | parecido (1 es idéntica) | 288 |

*Memoria larga: en vez de empezar siempre de una célula, sigue viviendo donde se quedó.* La que lleva memoria larga aquí no ha visto averías: solo cambia una cosa.

*Averías: en tres de cada diez prácticas, como mucho, se le borra un disco antes de seguir.* Las dos con memoria larga: solo cambian las averías. Vuelven a su sitio 78 de cada 100 células arrancadas, frente a 46. No sale gratis: sin tocarla, en el paso 2.000 la que vio averías se conserva peor, 0,73 frente a 0,80.

*Primero solo crecer, 5.000 vueltas. Después, las averías.* La que empezó con averías se paró en la vuelta 2.800 y se tiró; se compara con la otra en la 3.000. Es una sola tirada de cada una. La red anterior, con menos formas y sin el logotipo, sí arrancó con averías desde el principio, aunque más despacio.

**Otro examen, escrito aparte.** `entrenamiento/comprueba.cpp` tiene la red programada otra vez, sin instrucciones especiales, y otras heridas: un círculo de 8 células de radio en el paso 200, en 288 letras por red. Doscientos pasos después, el parecido es 0,79 en la red de la página, 0,68 en la de memoria larga sin averías y 0,43 en la que no tiene ninguna de las dos. Las salidas enteras, en `resultados/letras*.txt`.

### Dónde falla

- Se va deformando con el tiempo. En el paso 2.000 el parecido medio baja a 0,63, casi lo que dejó la herida, y solo 67 de 2.304 llegan a 0,90. Sin tocarla, 0,73 y 143. Al entrenar casi nunca vivió tanto: como mucho 2 de cada 100 correcciones le llegaron con más de 1.000 pasos vividos, según el sorteo repetido aparte.
- 119 heridas de 2.304 no dejaron ninguna célula a la vista y ninguna volvió. Todas en el acento, el punto y la tilde, que son más pequeños que la herida.
- El logotipo nunca le sale perfecto: 0,83 recién crecido, y ninguna de las 64 veces llega a 0,90. Curado, 0,76. En el paso 2.000, 0,70.
- Aprender a curarse le cuesta dibujo. En el paso 60, dentro de lo que las dos practicaron, saca 0,90; la que solo aprendió a crecer, 0,94.
- Las averías le quitan aguante. Con memoria larga y sin averías se conserva mejor: sin tocarla, 0,80 en el paso 2.000 frente a 0,73. Y tras la herida son más las que acaban en 0,90 o más: 141 de 2.304 frente a 67, aunque de media queda peor, 0,57 frente a 0,63.
- Las peores letras al final: L 0,34, C 0,50, N 0,51, ¿ 0,52, D 0,53, Y 0,55.
- Una herida grande puede llevarse una pieza entera, y entonces a veces cierra el borde sin rehacerla. Con radio de 10 a 12 células el parecido vuelve a 0,70; con radio de 4 a 6, a 0,86.

## La que anda

![Un punto por cuerpo](figuras/anda.svg)

**¿A qué velocidad va hacia donde se le pide, si se le pide 1 metro por segundo?** 192 cuerpos por caso, sorteados con semillas que no se usaron al practicar: tamaño (de 0,85 a 1,15 veces), largo de cada tramo (de 0,82 a 1,2), sitio de cada pata, fuerza (de 0,85 a 1,2) y roce con el suelo (de 0,5 a 1,2); el peso sale de las medidas. Están dentro de los márgenes con los que practicó. Es una sola red, de un solo entrenamiento: son 192 cuerpos distintos, no 192 redes. Suelo llano salvo donde se dice; colinas y escalones son un solo terreno cada uno, el de la pieza. Con el mismo azar en los gestos con el que acabó de practicar (0,15), que es el que lleva la página. Se les deja arrancar 6 segundos y se mide durante 10; con patas recién perdidas, de los 2 a los 10 segundos después. «Casi parados»: menos de 0,2 m/s hacia donde se les pide. Cada punto es un cuerpo.

| Caso | Media (m/s) | Mediana | Percentil 10 | Percentil 90 | Casi parados |
|---|---|---|---|---|---|
| 5 patas | 0,9 | 0,9 | 0,78 | 1,03 | 0 de 192 |
| Recién perdida una | 0,76 | 0,75 | 0,53 | 0,99 | 0 de 192 |
| Recién perdidas dos | 0,43 | 0,48 | 0,02 | 0,86 | 61 de 192 |
| Recién perdidas tres | 0,12 | 0,08 | 0,01 | 0,31 | 161 de 192 |
| Sin mensajes entre piezas | -0,01 | -0,01 | -0,03 | 0,02 | 192 de 192 |
| Con los mensajes de otro cuerpo | 0,02 | -0,01 | -0,33 | 0,42 | 142 de 192 |
| Rodillas cruzadas, sin practicar | 0,53 | 0,59 | -0,01 | 0,87 | 39 de 192 |
| Rodillas cruzadas y 16 minutos más de práctica | 0,77 | 0,78 | 0,65 | 0,88 | 0 de 192 |
| 5 patas, sin nada de azar en los gestos | 0,7 | 0,71 | 0,46 | 0,9 | 1 de 192 |
| 6 patas | 0,89 | 0,88 | 0,77 | 1,01 | 0 de 192 |
| 4 patas de nacimiento | 0,78 | 0,8 | 0,6 | 0,96 | 0 de 192 |
| 3 patas de nacimiento | 0,62 | 0,6 | 0,41 | 0,85 | 2 de 192 |
| Hielo | 1,1 | 1,11 | 0,97 | 1,25 | 0 de 192 |
| Gravedad de la Luna | 0,85 | 0,86 | 0,75 | 0,97 | 0 de 192 |
| Empieza volcada | 0,88 | 0,9 | 0,74 | 1,01 | 3 de 192 |
| Colinas | 0,29 | 0,31 | 0,01 | 0,56 | 64 de 192 |
| Escalones | 0,28 | 0,26 | 0,04 | 0,53 | 77 de 192 |
| Las mismas colinas, con altura al azar entre nada y toda | 0,7 | 0,76 | 0,34 | 0,94 | 9 de 192 |
| Las mismas colinas a altura al azar, sin mensajes | -0,01 | 0 | -0,08 | 0,07 | 192 de 192 |

### Qué se quita y qué pasa

| Decisión | Con | Sin | Unidad | Casos |
|---|---|---|---|---|
| Cada pieza lee la memoria de las que toca, 24 números, 30 veces por segundo. El rumbo llega a los pies de tramo en tramo. | 0,9 | -0,01 | m/s | 192 |
| Durante un rato la red imita a la que era antes, cuando a cada pieza se le decía hacia dónde ir. Los movimientos ya los sabía: solo le faltaba contárselos. | 0,95 | 0 | m/s | 192 |
| No se programa nada nuevo: se la pone a practicar otra vez, 16 minutos, con las rodillas ya cruzadas. | 0,77 | 0,53 | m/s | 192 |

*Cada pieza lee la memoria de las que toca, 24 números, 30 veces por segundo. El rumbo llega a los pies de tramo en tramo.* Es la misma red, ya entrenada, con el cable cortado. Sin mensajes, 192 de 192 no avanzan. Y no basta con que llegue algo: con los mensajes de otro cuerpo va a 0,02 m/s.

*Durante un rato la red imita a la que era antes, cuando a cada pieza se le decía hacia dónde ir. Los movimientos ya los sabía: solo le faltaba contárselos.* Misma red de partida y mismas decisiones. Sin imitarse, 192 de 192 casi se paran. Las patas sueltas sí aprendieron: a su primer tramo se le sigue dando el rumbo. Es un entrenamiento de cada tipo.

*No se programa nada nuevo: se la pone a practicar otra vez, 16 minutos, con las rodillas ya cruzadas.* Sin practicar, 39 de 192 casi se paran; después, 0. Primero empeora, porque se le sube el azar para que pruebe cosas nuevas. Y al aprender esto olvida buena parte de lo anterior: con las rodillas bien, esta red va a 0,44 m/s. Al descruzarlas, la pieza vuelve a poner la red de antes.

**Bajando el volumen de los mensajes, con el cuerpo ya andando.** Aquí se bajan los mensajes en marcha, tras 6 segundos andando, y se mide de los 2 a los 12 segundos después.

| Volumen | Velocidad (m/s) | Casi parados |
|---|---|---|
| 100 % | 0,9 | 0 de 192 |
| 80 % | 0,53 | 0 de 192 |
| 60 % | 0,23 | 44 de 192 |
| 40 % | 0,09 | 192 de 192 |
| 20 % | 0,02 | 192 de 192 |
| 0 % | 0 | 192 de 192 |

**Entrenadas sin poder hablarse.** Otra red que nunca pudo hablarse: la misma primera parte y los mismos 8 millones de decisiones después de quitarles el rumbo a las patas. No llega a ninguna parte, porque sin mensajes sus patas no tienen cómo saber adónde ir. La que sí puede hablarse, con esas mismas decisiones, ya iba a 0,95 m/s.

**La primera versión.** En la primera versión a cada pieza se le decía hacia dónde ir. Para comprobar si los mensajes servían, entrenamos desde cero dos redes con la misma receta, una con ellos y otra sin ellos. La que nunca se habló andaba parecido, 0,97 frente a 0,95 m/s, y aguantaba mejor perder una pata: 0,83 frente a 0,78. Los mensajes sobraban. Por eso cambiamos el diseño: ahora el rumbo solo lo sabe el centro. Es una sola red de cada tipo.

| Primera versión, dos redes desde cero (m/s) | Con mensajes | Sin mensajes | Cuerpos |
|---|---|---|---|
| 5 patas | 0,95 | 0,97 | 192 |
| Recién perdida una | 0,78 | 0,83 | 192 |
| Recién perdidas dos | 0,41 | 0,52 | 192 |
| 3 patas de nacimiento | 0,47 | 0,67 | 192 |
| Colinas | 0,3 | 0,33 | 192 |

### Volver a montarse

| Prueba | Lo consigue | Mediana (s) | Peor (s) | Nota |
|---|---|---|---|---|
| Desmontada entera, se vuelve a montar | 100 de 100 | 6,7 | 11,4 | Sin ayudas. Los primeros 2,4 segundos las patas no se pueden enganchar. |
| Lo mismo, con los mensajes cortados | 0 de 100 |  |  | Sin ayudas. La misma red, sin mensajes entre piezas desde que se desmonta. |
| Lo mismo, con la red de las patas apagada | 0 de 100 |  |  | Sin ayudas. Las patas no mueven sus músculos: el imán solo no basta. |
| Le arrancan una pata y la pata vuelve | 100 de 100 | 5,2 | 13,2 | Sin ayudas. Los primeros 5 segundos no se puede enganchar. A los 4,4 segundos el cuerpo también va a su encuentro. |
| Lo mismo, con los mensajes cortados | 33 de 100 | 25,7 | 38,2 | Sin ayudas. La misma red, sin mensajes entre piezas desde que se le arranca. |
| Lo mismo, con la red de esa pata apagada | 72 de 100 | 9,5 | 38,9 | Sin ayudas. La pata no se mueve: es el cuerpo el que va a buscarla. |
| Si el cuerpo se va y no la espera, la pata lo alcanza | 94 de 100 | 10,3 | 34,6 | Con las ayudas de la pieza. La luz está tan lejos que el cuerpo no para de andar. |
| Desmontada entera, con las ayudas de la pieza | 100 de 100 | 7,1 | 11,3 | Lo que se ve en la obra. |
| Con las ayudas y los mensajes cortados | 0 de 100 |  |  |  |
| Con las ayudas y la red de las patas apagada | 12 de 100 | 28,2 | 29,9 |  |
| Le arrancan una pata, con las ayudas de la pieza | 100 de 100 | 5,2 | 8 | Lo que se ve en la obra. |
| Una pata, con las ayudas y los mensajes cortados | 44 de 100 | 25 | 37,7 |  |
| Una pata, con las ayudas y su red apagada | 100 de 100 | 9,1 | 13 |  |

### Dónde falla

- Con dos patas menos, 61 de 192 casi se paran.
- En colinas va a 0,29 m/s y 64 de 192 casi se paran. En escalones, a 0,28 y 77.
- Si pierde tres patas de golpe, 161 de 192 casi se paran.
- Sin nada de azar en los gestos va más despacio: 0,70 m/s en vez de 0,90.
- Si el cuerpo se va y no espera a su pata, 6 de 100 no lo alcanzan en 40 segundos.
- No es un robot: vive en una física simulada y al centro se le da hecha la dirección de la luz. La pata suelta sabe dónde está su cuerpo y se engancha con un imán que, pasados 9 segundos, alcanza más. Si una pata o un cuerpo se atascan, el programa los empuja. Sus sentidos son perfectos: sabe su velocidad y su altura exactas, sin error ni retraso.

## La que dibuja

![Aciertos según lo visto](figuras/adivina.svg)

**¿Adivina qué es antes de que acabes de dibujarlo?** 25.600 dibujos que nunca ha visto, 100 de cada una de las 256 cosas. Mide adivinar qué es, no terminarlo. Son dibujos que el juego de Google ya había dado por buenos. Usa los mismos números de 6 bits y el mismo motor que esta página.

| Lo que ha visto | Acierta a la primera (%) | Entre sus tres primeras (%) |
|---|---|---|
| con el 15 % del dibujo | 19,4 | 37,1 |
| con el 25 % del dibujo | 30,6 | 51,8 |
| con el 50 % del dibujo | 54,5 | 76,5 |
| con el 75 % del dibujo | 74,2 | 90,5 |
| con el 100 % del dibujo | 80,8 | 94 |

**Buscar, entre un millón de dibujos guardados, los que más se parecen a lo que lleva dibujado.** 4.000 dibujos de cada cosa, de los mismos con los que entrenó la red, como fotos de 28x28 puntos. «vecino» es fiarse del más parecido; «rival», lo mejor que sale votando entre los 20 o los 50 más parecidos. Es una búsqueda sencilla, no la mejor posible. La red no guarda ningún dibujo: ocupa 1,9 MB.

| Lo que ha visto | La red (%) | Buscar el más parecido (%) |
|---|---|---|
| con el 15 % del dibujo | 19,1 | 6,9 |
| con el 25 % del dibujo | 30,9 | 13,2 |
| con el 50 % del dibujo | 53,8 | 29,2 |
| con el 75 % del dibujo | 74,5 | 42,5 |
| con el 100 % del dibujo | 80,9 | 48,8 |

**Los dibujos que Google descartó.** El examen solo usa dibujos que el juego de Google reconoció cuando se hicieron. Los que no reconoció (7 de cada 100) se quitaron antes de entrenar. Con esos acierta mucho menos.

| Lo que ha visto | Acierta a la primera (%) | Entre tres (%) |
|---|---|---|
| con el 15 % del dibujo | 7,1 | 15,1 |
| con el 25 % del dibujo | 10,5 | 21,7 |
| con el 50 % del dibujo | 19,1 | 35,2 |
| con el 75 % del dibujo | 25,2 | 42,4 |
| con el 100 % del dibujo | 26,6 | 43,4 |

### Qué se quita y qué pasa

| Decisión | Con | Sin | Unidad | Casos |
|---|---|---|---|---|
| Memoria. Tu trazo se lee una sola vez y todos los dibujos salen de esa lectura; cada uno recuerda lo suyo y solo calcula el punto nuevo. | 325 | 7,7 | dibujos por segundo | mediana de cinco tandas alternadas |
| Que se corrija sola: hace varios, los relee sin saber qué quería dibujar y enseña el que mejor reconoce. | 82,3 | 43,7 | % de dibujos que reconoce otra IA | 1.024 |
| Un programa de entrenamiento propio en C++, con las derivadas escritas a mano para esta red y este procesador. | 2.533 | 463 | dibujos leídos por segundo |  |

*Memoria. Tu trazo se lee una sola vez y todos los dibujos salen de esa lectura; cada uno recuerda lo suyo y solo calcula el punto nuevo.* El procesador hace las mismas cuentas por segundo en los dos casos. Los dibujos salen idénticos, bit a bit: la memoria no cambia lo que dibuja, solo lo que cuesta. Medido en un núcleo de servidor a 2,1 GHz con el mismo motor que usa esta página, 24 dibujos a la vez.

*Que se corrija sola: hace varios, los relee sin saber qué quería dibujar y enseña el que mejor reconoce.* Se le da la primera cuarta parte de 1.024 dibujos que no ha visto, cuatro de cada cosa, y se le dice qué tiene que ser. Los mismos dibujos, terminados por las personas que los empezaron, el juez los reconoce 80,1 de cada 100 veces. Que la red saque lo mismo o más no quiere decir que dibuje mejor: elige los más típicos. En un ordenador de seis núcleos o más la página hace 32 intentos de su idea favorita; en un móvil, 24 como mucho. En la película, 32.

*Un programa de entrenamiento propio en C++, con las derivadas escritas a mano para esta red y este procesador.* Uno detrás de otro, solos en la máquina. En cuatro minutos el programa propio leyó 607.943 dibujos y PyTorch, unos 107.000. A PyTorch se le cuenta el ritmo ya en marcha, sin el arranque, con torch.compile y precisión bf16. Con los mismos dibujos, los dos calculan el mismo error, con diferencias de 3 por 100.000.

| Intentos | Dibujos que reconoce el juez (%) |
|---|---|
| 1 | 43,7 |
| 4 | 66,7 |
| 16 | 80,5 |
| 32 | 82,3 |
| 64 | 86,4 |
| los de las personas | 80,1 |

El juez encontró un fallo nuestro: al elegir, premiábamos también que el dibujo saliera «natural», y eso lo empeoraba. Quitada esa regla, de 75 a 82 de cada 100.

### Dónde falla

- Con el dibujo entero falla 19 de cada 100. Estos son 12 fallos en los que estaba muy segura: el más seguro de cada cosa, sin repetir ninguna, y de los 24 primeros, 12 elegidos a mano.
- Lo que peor reconoce, con el dibujo entero: oso (23 de 100), patata (31 de 100), perro (32 de 100). Lo confunde con cosas que se dibujan casi igual.

## La que caza

![Partidas ganadas según los futuros](figuras/futuros.svg)

**¿Caza a quien huye jugando perfecto?** 480 partidas en 30 mundos que no había visto. La presa corre el doble y juega con la solución exacta. Límite de un minuto. Quedan fuera los mundos de más de 158 sitios, uno de cada seis de los que salen del generador. Las semillas se eligieron antes de mirarlas. Con los mismos mundos se hicieron después las demás comparaciones, y ninguna sirvió para cambiar la red. Los segundos son la media de las partidas que gana.

| Quién juega | Gana | Segundos de media |
|---|---|---|
| La red, imaginando 1.200 futuros antes de moverse | 479 de 480 | 14,4 |
| Sin red ni imaginación: una buena regla escrita a mano | 464 de 480 | 17,9 |
| La misma red sola, sin imaginar | 38 de 480 | 29,7 |
| Sin red: los tres van directos a por ella | 0 de 480 | no la caza |

Unas cazadoras perfectas tardarían 8,1 segundos de media. Al calcular cuánto falta para cazarla se equivoca en 0,78 segundos de media (1.440 situaciones). Contestando siempre «8 segundos» se equivocaría en 1,22.

| Futuros por movimiento | Gana | Segundos |
|---|---|---|
| 0 | 38 de 480 | 29,7 |
| 10 | 200 de 480 | 27,5 |
| 50 | 384 de 480 | 24,2 |
| 200 | 460 de 480 | 17,8 |
| 1.200 | 479 de 480 | 14,4 |
| 5.000 | 479 de 480 | 13,6 |

### ¿Qué pone la red y qué pone imaginar?

|  | Futuros | Gana | Segundos |
|---|---|---|---|
| La red e imaginar | 1.200 | 479 de 480 | 14,4 |
| Una buena regla escrita a mano, sin imaginar | 0 | 464 de 480 | 17,9 |
| Imaginar lo mismo con esa regla | 1.200 | 440 de 480 | 22,7 |
| La red sola | 0 | 38 de 480 | 29,7 |
| Imaginar con la red sin entrenar | 1.200 | 0 de 480 |  |
| Imaginar a ciegas: sin red y sin regla | 1.200 | 0 de 480 |  |
| Directas a por ella | 0 | 0 de 480 |  |

La regla a mano: en cada turno, la jugada de las tres que menos sitios le deja a la presa y más cerca las pone, sin repetir situación. Gana más sin imaginar que imaginando. Sus pesos se eligieron en otros mundos. Está en `decide/entrenamiento/mano.h`, y sus partidas, una a una, en `decide/entrenamiento/medidas/` (`unpaso/` y `mano/`).

Para saber si juega bien se ha resuelto el juego entero en cada mundo del examen: 138 millones de situaciones de media. Con tres cuerpos bien llevados la presa cae siempre. Con dos, en 29 de los 30 mundos se escapa desde más del 91 % de las posiciones, si mueve ella primero. En 1, dos bastan.

### Qué se quita y qué pasa

| Decisión | Con | Sin | Unidad | Casos |
|---|---|---|---|---|
| Antes de cada movimiento imagina 1.200 futuros con su propia red y elige con lo que ve. | 479 | 38 | partidas ganadas de 480 | 480 |
| Darle calculado el terreno que le queda a la presa antes de que la corten. | 473 | 266 | partidas ganadas de 480 | 480 |
| Una regla dada a mano: repetir una situación cuenta como no cazarla nunca. | 479 | 396 | partidas ganadas de 480 | 480 |

*Darle calculado el terreno que le queda a la presa antes de que la corten.* Dos redes entrenadas desde cero con la misma receta y los mismos minutos. Solo cambia ese dato. Una de cada, no un promedio. Los segundos son los de las 262 partidas que ganan las dos.

### Dónde falla

- 1 de 480 partidas se le escapó: un minuto rondándola sin cerrar.
- Caza, pero no por el camino más corto: tarda 14,4 segundos de media y bastaban 8,1.
- Cree que juega mejor de lo que juega: antes de empezar calcula 8,7 segundos y tarda 14,4. En el 92 % de las partidas dice de menos.
- Al calcular cuánto quedaría si los dos jugaran perfecto falla 0,8 segundos de media. Respondiendo siempre 8 se fallaría 1,2: acierta, pero no por mucho.
- Se estancó en 471 de 480, y seguir entrenando la red entera la empeoró: dos intentos medidos, 344 y 426. Salió de ahí congelando lo que ya sabía ver y afinando solo cómo elige y cómo calcula el tiempo.
- No se ha medido contra personas.
- Las cifras son del programa de medir. Tal como corre en la página, con los números redondeados a 16 bits, gana 476 de 480.
- El resultado se mueve unas pocas partidas según cómo redondee el procesador: 479 aquí, 474 compilado de otra forma.
- En la animación, la salida se elige para que la caza dure poco, y la imaginación le vuelve cuando ya la tiene cerca. En el examen no: las tres salen al azar y la presa, donde más aguanta.
- La presa que huye sola en la animación la mueve la misma red, imaginando. La presa perfecta solo está en el examen.
- Solo conoce este juego, en mundos de este tamaño.
- Las partidas del entrenamiento no se pueden repetir iguales: se usó la hora como semilla.

## Segunda medida

Hecha aparte de las anteriores, en otra máquina y con los motores recompilados desde el código. No las sustituye: dice si se sostienen.

Hecha el 23 de diciembre de 2026, de 18:25 a 20:40 (hora universal), en cuatro núcleos Xeon a 2,8 GHz, sin tarjeta gráfica. Los datos, en [`resultados/segunda-medida.json`](../resultados/segunda-medida.json).

- Los tres motores de la página, recompilados desde el código fuente, salen iguales byte a byte.
- La que caza, 30 mundos nuevos (semilla 2026, no usada antes), 1.200 futuros: gana 477 de 480, en 15,9 s de media (mínimo posible, 8,4). Yendo directas, sin red, ganan 1. Cada partida, en `resultados/semilla-2026/`.
- La que caza, cuántos futuros imagina antes de moverse. 10 mundos nuevos (semilla 2026), 16 partidas en cada uno: con 1, 10, 40, 200, 600 futuros gana 9, 60, 116, 149, 158 de 160.
- La que caza, sin la regla de no repetir situación: 125 de 160 en vez de 149. 200 futuros, mismos 10 mundos y misma presa perfecta con y sin la regla.
- La que anda, 192 cuerpos por caso, con el motor recompilado desde el código: el fichero del examen entero sale igual byte a byte.
- La que dibuja. El examen de 5.120 dibujos, repetido desde los datos de Google descargados de nuevo: los tres ficheros de resultados salen iguales byte a byte. El de 25.600, repetido con el código y los pesos de este repositorio: los cuatro ficheros, también iguales.

## Entrenadas otra vez desde cero

Con las recetas `desde-cero.sh`, en otra máquina. Salen otras redes, con otros números, y se examinan con los mismos casos que las de la página.

|  | La de la página | La nueva |
|---|---|---|
| La que caza, imaginando 1.200 futuros | 479 de 480, en 14,4 s de media | 473 de 480, en 12,9 s de media |
| La que caza, sin imaginar | 38 de 480 | 38 de 480 |

Es una repetición de cada una, no un promedio.

## Sin una pista

La que caza, entrenada desde cero con la misma receta y el mismo tiempo, pero sin darle calculado el terreno que le queda a la presa. Sí se le sigue dando quién llega antes a cada sitio. Imaginando 1.200 futuros gana 266 de 480, en 27,9 segundos de media; sin imaginar, 0. Es un solo entrenamiento. Las partidas, en `decide/entrenamiento/medidas/sinterreno/`.
