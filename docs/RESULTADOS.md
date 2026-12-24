# Resultados

<!-- Lo escribe herramientas/resultados.mjs. No editar a mano. -->

Todas las cifras salen de los ficheros `datos.js` de cada carpeta, que son también los que enseña la página. Cada una lleva cuántos casos hay detrás y en qué condiciones se midió.

[La que escribe](#la-que-escribe), [la que anda](#la-que-anda), [la que dibuja](#la-que-dibuja), [la que caza](#la-que-caza), [la segunda medida](#segunda-medida) y [lo entrenado otra vez desde cero](#entrenadas-otra-vez-desde-cero).

## La que escribe

![Lo que pasa al arrancarle un trozo](figuras/repara.svg)

**Le arrancas un trozo y la dejas sola. ¿Sigue ahí la letra?** 36 formas y 64 heridas distintas en cada una: 2.304 casos por fila. Crece 100 pasos desde una célula, se le borra un disco de radio 4 a 12 células con el centro al azar sobre la forma y se la deja sola hasta el paso 2.000. Parecido: células que se ven donde deben, entre todas las que se ven o deberían verse. El 0,90 se fijó antes de medir ninguna red: correr la forma entera una célula ya la deja en 0,80. Todas reciben las mismas heridas y el mismo azar. Dormirse es una regla escrita a mano, igual para todas las células: al nacer o al tocar una herida le quedan 120 pasos despierta, y cada paso gasta uno. Sus dos números se eligieron con otras heridas, y lo que se le pedía se escribió antes de pasar este examen.

| Caso | Parecido | En una de cada diez, menos de | 0,90 o más | Aún se reconoce |
|---|---|---|---|---|
| Recién crecida, paso 100 | 0,91 | 0,86 | 1.503 de 2.304 |  |
| Recién herida: lo que quedaría si la red no hiciera nada | 0,6 | 0,3 | 3 de 2.304 | 2.090 de 2.304 |
| Crece, se cura y se duerme (la de la página): 100 pasos después de la herida | 0,8 | 0,65 | 761 de 2.304 | 2.161 de 2.304 |
| Crece, se cura y se duerme (la de la página): 1.900 pasos después | 0,8 | 0,65 | 746 de 2.304 | 2.161 de 2.304 |
| Crece, se cura y se duerme (la de la página): paso 2.000 sin haberla tocado | 0,91 | 0,86 | 1.519 de 2.304 |  |
| Crece y se cura, sin dormirse: 100 pasos después de la herida | 0,8 | 0,65 | 733 de 2.304 | 2.163 de 2.304 |
| Crece y se cura, sin dormirse: 1.900 pasos después | 0,65 | 0,38 | 56 de 2.304 | 2.032 de 2.304 |
| Crece y se cura, sin dormirse: paso 2.000 sin haberla tocado | 0,73 | 0,55 | 105 de 2.304 |  |
| Solo practicó crecer, y se duerme: 100 pasos después de la herida | 0,55 | 0 | 45 de 2.304 | 1.721 de 2.304 |
| Solo practicó crecer, y se duerme: 1.900 pasos después | 0,54 | 0 | 32 de 2.304 | 1.674 de 2.304 |
| Solo practicó crecer, y se duerme: paso 2.000 sin haberla tocado | 0,89 | 0,84 | 1.069 de 2.304 |  |
| Solo practicó crecer, sin dormirse: 100 pasos después de la herida | 0,55 | 0 | 46 de 2.304 | 1.722 de 2.304 |
| Solo practicó crecer, sin dormirse: 1.900 pasos después | 0,3 | 0 | 0 de 2.304 | 908 de 2.304 |
| Solo practicó crecer, sin dormirse: paso 2.000 sin haberla tocado | 0,45 | 0 | 1 de 2.304 |  |

«Aún se reconoce»: se parece más a su forma que a cualquiera de las otras 35. Es una medida más blanda, añadida después de ver la primera red. Las dos redes tienen 51.000 vueltas y comparten las 5.000 primeras. La que «solo practicó crecer» empieza siempre de una célula y nadie la rompe. Lo que se pedía para dar por buena la regla de dormirse se escribió antes de medirla. Programas y casos, en [`entrenamiento/sueno/`](../entrenamiento/sueno/LEEME.md).

### El ensayo que decidió cómo entrenarla

Hasta la vuelta 30.000, antes de las letras de la marca y sin dormirse, hubo tres redes. Con las mismas 2.304 heridas:

| Practicó | 100 pasos después de la herida | 1.900 pasos después | Aún se reconoce | Paso 2.000, sin tocarla |
|---|---|---|---|---|
| solo crecer | 0,53 | 0,25 | 29 % | 0,34 |
| crecer y durar | 0,69 | 0,57 | 76,2 % | 0,8 |
| crecer, durar y rehacerse | 0,79 | 0,63 | 81,2 % | 0,73 |

«Durar» es seguir viviendo de una vuelta a la siguiente, sin empezar siempre de una célula. De la que hace las tres cosas sale la de ahora. Casos, en [`entrenamiento/examen/`](../entrenamiento/examen/LEEME.md).

### Qué se quita y qué pasa

| Decisión | Con | Sin | Unidad | Casos |
|---|---|---|---|---|
| Memoria larga: en vez de empezar siempre de una célula, sigue viviendo donde se quedó. | 0,8 | 0,34 | parecido (1 es idéntica) | 2.304 |
| Averías: en tres de cada diez prácticas, como mucho, se le borra un disco antes de seguir. | 0,79 | 0,69 | parecido (1 es idéntica) | 2.304 |
| Primero solo crecer, 5.000 vueltas. Después, las averías. | 0,82 | 0,12 | parecido (1 es idéntica) | 288 |

*Memoria larga: en vez de empezar siempre de una célula, sigue viviendo donde se quedó.* La de la memoria larga aquí no ha visto averías: solo cambia una cosa. La que se enseña, que además las vio, se queda en 0,73.

*Averías: en tres de cada diez prácticas, como mucho, se le borra un disco antes de seguir.* Las dos con memoria larga: solo cambian las averías. Vuelven a su sitio 78 de cada 100 células arrancadas, frente a 46. Sin tocarla, en el paso 2.000 la de la página se conserva peor, 0,73 frente a 0,80. Pero no se puede achacar a las averías: las dos repetidas desde cero, que también las vieron, se quedan en 0,80 y 0,84.

*Primero solo crecer, 5.000 vueltas. Después, las averías.* La que empezó con averías se paró en la vuelta 2.800 y se tiró; se compara con la otra en la 3.000. Es una sola tirada de cada una. La red anterior, con menos formas y sin el logotipo, sí arrancó con averías desde el principio, aunque más despacio.

**Otro examen, escrito aparte.** `entrenamiento/comprueba.cpp` tiene la red y la regla de dormirse programadas otra vez, sin instrucciones especiales, y otras heridas: un círculo de 8 células de radio en el paso 200, en 288 letras por red. Doscientos pasos después, el parecido es 0,81 en la red de la página, 0,8 si no se duerme y 0,5 en la que solo practicó crecer y no se duerme. En el paso 3.000, 0,81, 0,6 y 0,3. Las salidas enteras, en `resultados/letras*.txt`.

### El símbolo, en nueve placas

Cada placa nace de su célula y tiene sus 128 números y su parcela, que se le da hecha. 64 veces, con las reglas del examen: 100 pasos, una herida de 4 a 12 células de radio y 1.900 pasos más.

| Red | Recién crecido | Recién herido | 100 pasos después | 1.900 después | Acaban en 0,90 o más | Sin dormirse |
|---|---|---|---|---|---|---|
| La de la página | 0,93 | 0,8 | 0,9 | 0,9 | 41 de 64 | 53 de 64 |
| Solo practicó crecer | 0,96 | 0,83 | 0,78 | 0,77 | 0 de 64 | 0 de 64 |

Aquí dormirse resta: 41 en vez de 53. Sin el borde de fuera de las parcelas, el logotipo no sale ([`entrenamiento/placas/`](../entrenamiento/placas/LEEME.md)).

### Dónde falla

- No se cura del todo. Tras la herida el parecido medio vuelve a 0,80, no al 0,91 de recién crecida, y solo 746 de 2.304 llegan a 0,90. Lo que no repone en los 120 pasos que pasa despierta se queda así.
- Que dure no lo ha aprendido ella: es la regla de dormirse, escrita a mano. Sin la regla, a los 1.900 pasos de la herida baja a 0,65; sin tocarla, a 0,73. Se intentó cuatro veces que aprendiera a durar tanto, y no salió.
- 119 heridas de 2.304 no dejaron ninguna célula a la vista y ninguna volvió. Todas en el acento, el punto y la tilde, que son más pequeños que la herida.
- El logotipo de una pieza nunca le sale perfecto: 0,76 recién crecido, y ninguna de las 64 veces llega a 0,90. Por eso en la obra el símbolo son nueve placas, cada una con su célula: 0,93 y 64 de 64.
- Las peores letras al final: logotipo 0,75, ¿ 0,79, r 0,79, C 0,79, c 0,80, e 0,81.
- Una herida grande puede llevarse una pieza entera, y entonces a veces cierra el borde sin rehacerla. Con radio de 10 a 12 células el parecido vuelve a 0,73; con radio de 4 a 6, a 0,86.

## La que anda

![Un punto por cuerpo](figuras/anda.svg)

**¿A qué velocidad va hacia donde se le pide, si se le pide 1 metro por segundo?** 192 cuerpos por caso, sorteados con semillas que no se usaron al practicar: tamaño (de 0,85 a 1,15 veces), largo de cada tramo (de 0,82 a 1,2), sitio de cada pata, fuerza (de 0,85 a 1,2) y roce con el suelo (de 0,5 a 1,2); el peso sale de las medidas. Están dentro de los márgenes con los que practicó. Es una sola red, de un solo entrenamiento: son 192 cuerpos distintos, no 192 redes. Suelo llano salvo donde se dice; colinas y escalones son un solo terreno cada uno, el de la pieza. Con el mismo azar en los gestos con el que acabó de practicar (0,15), que es el que lleva la página. Se les deja arrancar 6 segundos y se mide durante 10; con patas recién perdidas, de los 2 a los 10 segundos después. «Casi parados»: menos de 0,2 m/s hacia donde se les pide.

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

### Contra una marcha escrita a mano

Una onda por pata y 18 números buscados en la misma física, sin red ni memoria. «Dos que se turnan» son la erguida y otra que practicó levantarse, y manda esta mientras el cuerpo esté vencido más de 60 grados. «Practicó de todo» es una sola que practicó llano, cuestas, perder una pata y empezar volcada. La última usa solo 13 números y también practicó volcada. Pasan el mismo examen, con los mismos cuerpos, pero sin azar en los gestos, que a la red le ayuda y a ellas les estorba. En metros por segundo y, entre paréntesis, cuántos de 192 casi se paran.

| Caso | La red | Marcha erguida | Dos que se turnan | Practicó de todo | No se le pide ir erguida | De 13 números |
|---|---|---|---|---|---|---|
| 5 patas | 0,9 (0) | 1,04 (0) | 1,04 (0) | 1,03 (0) | 1,03 (0) | 1,06 (0) |
| Recién perdida una | 0,76 (0) | 1 (0) | 1 (0) | 0,76 (23) | 0,95 (1) | 0,86 (2) |
| Recién perdidas dos | 0,43 (61) | 0,52 (54) | 0,53 (41) | 0,16 (134) | 0,67 (29) | 0,6 (49) |
| 4 patas de nacimiento | 0,78 (0) | 1,04 (0) | 1,04 (0) | 1,26 (2) | 0,97 (0) | 0,89 (0) |
| 3 patas de nacimiento | 0,62 (2) | 0,82 (26) | 0,91 (5) | 0,25 (88) | 0,89 (10) | 0,57 (31) |
| Colinas | 0,29 (64) | 0,42 (56) | 0,42 (56) | 0,06 (167) | 0,54 (26) | 0,31 (78) |
| Escalones | 0,28 (77) | 0,43 (48) | 0,42 (49) | 0,09 (152) | 0,25 (91) | 0,24 (106) |
| Hielo | 1,1 (0) | 0,92 (0) | 0,92 (0) | 1,05 (0) | 0,74 (1) | 0,96 (0) |
| Gravedad de la Luna | 0,85 (0) | 0,86 (51) | 0,89 (38) | 0,66 (49) | 1,32 (0) | 1,29 (0) |
| Rodillas cruzadas, sin practicar | 0,53 (39) | 0,54 (45) | 0,5 (50) | 0,67 (12) | -0,09 (169) | -0,04 (140) |
| Empieza volcada | 0,88 (3) | 0,11 (165) | 1,04 (0) | 0,98 (4) | 0,55 (0) | 0,82 (3) |
| Rato que pasa por el suelo, con 5 patas | 0 % | 0,1 % | 0,1 % | 1,5 % | 75,3 % | 27,4 % |
| Rato que pasa por el suelo, si empieza volcada | 2,5 % | 85,9 % | 0,7 % | 5 % | 97,8 % | 87,6 % |

Con el mismo azar en los gestos que la red, las dos que se turnan van a 0,95 metros por segundo con 5 patas, a 0,87 recién perdida una, a 0,3 en colinas y a 0,29 en escalones.

Para andar no hace falta una red, y para levantarse, tampoco: las dos marchas que se turnan van más deprisa que ella en llano, sin una pata y en cuestas, y se levantan más veces, como se ve aquí debajo. La red va mejor en hielo y con las rodillas cruzadas, y en la Luna se para bastante menos. Con 18 números y una sola marcha no llega: la que practicó de todo se levanta, pero se atasca en las cuestas. Eso sí, a las marchas se les da un reloj común, el rumbo en todas las patas y la lista de las que faltan. A la red, el rumbo solo se le da al centro, y con él, cuántas patas le quedan. Los programas y los 192 cuerpos de cada caso, en [`cuerpo/entrenamiento/controles/marcha-18/`](../cuerpo/entrenamiento/controles/marcha-18/LEEME.md).

### Quién se levanta si empieza volcada

Los mismos 192 cuerpos, de lado o boca abajo. Hay 6 segundos para levantarse y arrancar, y se miden los 10 siguientes. Andar es ir a medio metro por segundo o más hacia donde se le pide. Estar de pie es tener el centro a 25 centímetros o más del suelo y la espalda hacia arriba, nueve de cada diez instantes. 28 de los cuerpos empiezan inclinados solo 69 grados, y eso ya cuenta como estar de pie. Los otros 164 no: a esos hay que levantarlos, y van también aparte. Las repetidas 1 a 3 son las de [Entrenadas otra vez desde cero](#entrenadas-otra-vez-desde-cero).

| Quién manda | De pie y andando, de 192 | De los 164 que hay que levantar | Solo mirando la velocidad, de 192 |
|---|---|---|---|
| La red | 184 | 156 | 187 |
| La red, sin mensajes | 0 | 0 | 0 |
| La red, repetida 1 | 177 | 150 | 182 |
| La red, repetida 2 | 160 | 132 | 168 |
| La red, repetida 3 | 159 | 131 | 162 |
| Dos marchas que se turnan | 189 | 161 | 191 |
| Las dos, con el mismo azar en los gestos que la red | 187 | 159 | 191 |
| Una marcha que practicó de todo | 171 | 143 | 183 |
| Marcha erguida, que no practicó volcada | 27 | 0 | 27 |
| Marcha de 13 números, que sí | 8 | 2 | 186 |
| Marcha que solo practicó en llano | 6 | 4 | 39 |
| Marcha a la que no se le pide ir erguida | 1 | 1 | 102 |

La última columna engaña: la marcha de 13 números llega a esa velocidad casi tantas veces como la red, pero va de espaldas. Las dos que se turnan no: van de pie. El programa y los 192 cuerpos, en [`cuerpo/entrenamiento/controles/volcada/`](../cuerpo/entrenamiento/controles/volcada/LEEME.md).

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
| Desmontada entera, con las ayudas de la pieza | 100 de 100 | 7,1 | 11,3 | Con las ayudas. En la obra, con el motor de ahora: 6,7 segundos de mediana, y la peor, 10,6. |
| Con las ayudas y los mensajes cortados | 0 de 100 |  |  |  |
| Con las ayudas y la red de las patas apagada | 12 de 100 | 28,2 | 29,9 |  |
| Le arrancan una pata, con las ayudas de la pieza | 100 de 100 | 5,2 | 8 | Con las ayudas. En la obra, con el motor de ahora: 5,6 segundos de mediana, y la peor, 8,7. |
| Una pata, con las ayudas y los mensajes cortados | 44 de 100 | 25 | 37,7 |  |
| Una pata, con las ayudas y su red apagada | 100 de 100 | 9,1 | 13 |  |

Y sin red, con las dos marchas que se turnan y una fórmula de 14 números para cada pata suelta. El mismo examen y sin ayudas:

| Con la fórmula | Lo consigue | Mediana (s) | Peor (s) |
|---|---|---|---|
| Desmontada entera, se vuelve a montar | 100 de 100 | 9,6 | 17,5 |
| Le arrancan una pata y la pata vuelve | 100 de 100 | 5,9 | 11,5 |

A la red y a la fórmula se les suma el azar en los gestos que lleva la página, y la fórmula no practicó con él. Sin ese azar, desmontada entera, la fórmula tarda 8,3 segundos de mediana, y la red, 5,8.

Así que para volver a montarse tampoco hace falta una red. La nuestra tarda menos, y no usa el reloj común que la fórmula necesita. La idea de probarlo es de un juez de IA. El programa y las medidas, en [`cuerpo/entrenamiento/controles/montarse/`](../cuerpo/entrenamiento/controles/montarse/LEEME.md).

### En otros cuerpos

Practicó con un centro, de tres a seis patas iguales; con dos, tres y cuatro centros, hasta diez patas iguales, todas del derecho. Aquí se le ponen otros. Con un solo centro anda la red de siempre, sin un minuto más de práctica. Con varios, la misma red después de practicar otro rato con cuerpos de dos, tres y cuatro centros; con seis, nunca. 192 cuerpos por fila, con medidas y roce del suelo sorteados. La red lleva algo de azar en los gestos, como en la página; la fórmula no, porque le estorba. Se les pide un metro por segundo hacia un lado; se miden diez segundos después de seis de arranque. Andan si van a 0,5 metros por segundo o más y están de pie nueve de cada diez instantes: el primer centro a 20 centímetros del suelo o más, por el tamaño del cuerpo, y la espalda hacia arriba. En la fila «Todo al azar» se sortea la forma de cada uno: de uno a cuatro centros y de cuatro a doce patas. 43 de los 192 son como los que practicó, con otras medidas; los demás, no. Con varios centros, a uno solo, sorteado, se le dice hacia dónde está la luz. A los otros se les dice que no la ven y cuántos centros tocan. Los centros se oyen entre sí a volumen entero; a sus patas, como siempre, a un tercio. La fórmula es la misma de siempre, dos marchas de 18 números, sin volver a ajustarla; con varios centros, cada uno va medio paso detrás del anterior. Juega con ventaja: se le dan un reloj común, el rumbo en cada pata, cuántas hay, en qué ángulo está cada una y cuáles faltan. Y con varios centros se le añade una regla: cada centro repite el rumbo que oye del vecino más cercano al que la ve. Donde hay varios centros, van unidos en una sola criatura. Una pata del revés está girada media vuelta, con la rodilla hacia abajo.

| Cuerpo | La red anda | A (m/s) | Sin mensajes | La fórmula anda | A (m/s) |
|---|---|---|---|---|---|
| Cinco patas, como practicó | 192 de 192 | 0,89 | 0 de 192 | 192 de 192 | 1,05 |
| Ocho patas | 192 de 192 | 0,86 | 0 de 192 | 192 de 192 | 1,04 |
| Diez patas | 192 de 192 | 0,79 | 0 de 192 | 192 de 192 | 1,03 |
| Doce patas | 192 de 192 | 0,78 | 0 de 192 | 192 de 192 | 1,03 |
| Cada pata de un tamaño | 190 de 192 | 0,83 | 0 de 192 | 190 de 192 | 0,96 |
| Dos centros unidos, ocho patas | 192 de 192 | 0,91 | 0 de 192 | 192 de 192 | 1,11 |
| Tres centros unidos, nueve patas | 192 de 192 | 0,91 | 0 de 192 | 192 de 192 | 1,1 |
| Cuatro centros en fila, ocho patas | 190 de 192 | 0,77 | 0 de 192 | 192 de 192 | 1,02 |
| Seis centros en fila, doce patas | 190 de 192 | 0,77 | 0 de 192 | 192 de 192 | 1,07 |
| Todo al azar | 167 de 192 | 0,75 | 0 de 192 | 179 de 192 | 0,95 |
| Seis patas, dos del revés | 156 de 192 | 0,64 | 0 de 192 | 189 de 192 | 0,87 |
| Una pata colgada de otra | 141 de 192 | 0,71 | 0 de 192 | 169 de 192 | 0,83 |
| Cinco patas, una del revés | 128 de 192 | 0,56 | 0 de 192 | 161 de 192 | 0,76 |
| Las cinco patas al mismo lado | 1 de 192 | 0,18 | 0 de 192 | 30 de 192 | 0,23 |

De los 43 sorteados que se parecen a los que practicó andan 42; de los otros 149, 125. Según lo raros que son:

| Sorteados al azar | Cuerpos | La red anda | La fórmula anda |
|---|---|---|---|
| Solo cambia cuántas patas y centros tiene | 73 | 72 | 73 |
| Además, cada pata de un tamaño | 59 | 53 | 57 |
| Con una pata del revés, colgada de otra o las dos cosas | 60 | 42 | 49 |

Con otro sorteo, la red anda en 167 de 192, y la fórmula, en 178. La fórmula va de media más deprisa en todas las clases. Es sin azar en los gestos: con el mismo que la red anda en 183 de los sorteados, pero solo en 110 con una pata del revés y en 2 con todas al mismo lado. A la red le pasa lo contrario: sin nada de azar anda en 119, y con doce patas en un solo centro, en ninguno. Donde más falla la red es con patas del revés o colgadas de otra. Y con todas al mismo lado del cuerpo no anda casi ninguno.

**Quién ve la luz, con varios centros.** Cuántos andan, de 192:

|  | Al azar | Tres centros | Seis en fila |
|---|---|---|---|
| La red, uno solo | 167 | 192 | 190 |
| Sin mensajes | 0 | 0 | 0 |
| La red, todos | 167 | 192 | 192 |
| La red de antes, uno solo | 30 | 5 | 1 |
| La red de antes, todos | 169 | 192 | 189 |
| La fórmula, uno solo | 90 | 58 | 5 |
| Y con la regla que lo repite | 179 | 192 | 192 |
| La fórmula, todos | 179 | 192 | 192 |

La red de antes no sabía hacerlo: de los 159 sorteados con varios centros, con uno solo viendo la luz andaban 5, y ahora andan 142. Practicó 29 minutos más imitando a la de antes, que los movía con todos los centros viendo la luz. Con cuerpos de hasta tres centros no bastaba: el de seis andaba en 130 de 192. Practicando lo mismo que esta, pero sin los de cuatro, en 152. Con tres, ningún centro practica oír el aviso de uno que tampoco la ve y pasárselo a otro. Con cuatro, sí. Es un entrenamiento de cada tipo. A una fórmula le basta una regla de una línea que repita el rumbo. La red de varios centros va aparte y no sustituye a la de la página: volcada se levanta 342 veces de 384, y la de siempre, 361. Antes de entrenarla habíamos escrito que para cambiarla tenía que llegar a 350.

El mismo examen, con un centro y patas iguales. De tres a seis es lo que sí practicó, y aun así con tres falla mucho:

| Cuerpo | La red anda | A (m/s) | La fórmula anda | A (m/s) |
|---|---|---|---|---|
| Dos patas | 0 de 192 | 0,13 | 0 de 192 | -0,02 |
| Tres patas | 52 de 192 | 0,62 | 170 de 192 | 0,91 |
| Cuatro patas | 180 de 192 | 0,8 | 192 de 192 | 1,03 |
| Cinco patas | 192 de 192 | 0,89 | 192 de 192 | 1,05 |
| Seis patas | 192 de 192 | 0,89 | 192 de 192 | 1,05 |

**Un ciempiés de seis centros unidos, con sus doce patas sueltas.** Se vuelve a montar 100 de 100 veces, en 8,3 segundos de mediana (la peor, 12,9). Vuelven a quedar dos en cada centro, como antes. Solo un centro ve la luz. A cada pata suelta se le dice hacia dónde queda el centro más cercano al que le falten. Los centros no se separan. Eso sí: 40 de las 100 veces acaba panza arriba y le cuesta levantarse: al minuto, 16 siguen así. En la página, el programa le da la vuelta. Con los mensajes cortados no se rehace ninguna. Una fórmula también lo rehace las 100, en 9,6 segundos de mediana, con todos los centros viendo la luz. La fórmula es la de antes, sin volver a ajustarla, con el mismo azar en los gestos, y la peor vez tarda 14,1. Sin ese azar, 9 de mediana y 16,7 la peor. Los programas y cada cuerpo, en [`cuerpo/entrenamiento/libre/`](../cuerpo/entrenamiento/libre/LEEME.md).

### Dónde falla

- Con dos patas menos, 61 de 192 casi se paran.
- En colinas va a 0,29 m/s y 64 de 192 casi se paran. En escalones, a 0,28 y 77.
- Si pierde tres patas de golpe, 161 de 192 casi se paran.
- Sin nada de azar en los gestos va más despacio: 0,70 m/s en vez de 0,90. Con las rodillas cruzadas y tras practicar, 0,39 en vez de 0,77, y 79 de 192 casi se paran.
- La de la página es la que mejor salió de cuatro. Entrenada otras tres veces desde cero, con las mismas órdenes, va a 0,68, 0,75 y 0,69 m/s, y recién perdida una pata casi se paran 6, 31 y 21 de 192; en esta, ninguna. Lo que sale siempre: sin mensajes se paran, y volcadas se levantan 177, 160 y 159 de 192 (esta, 184).
- Andar, levantarse y volver a montarse no piden una red. Dos marchas escritas a mano que se turnan, una de pie y otra mientras está volcada, van a 1,04 m/s (esta, 0,90) y se levantan 189 de 192 (esta, 184). Es sin azar en los gestos, que les estorba; con el mismo que esta, 0,95 m/s y 187. Con otra fórmula para las patas sueltas se vuelven a montar 100 de 100 veces, en 9,6 segundos de mediana (esta, 6,7). Eso sí, necesitan un reloj común y que todas las patas sepan el rumbo y cuáles faltan.
- Con las cinco patas al mismo lado no anda: 1 de 192. Con una del revés, 128. Y con tres patas, aunque las practicó, solo 52 van de pie y a medio metro por segundo o más; con cuatro, 180.
- Si el cuerpo se va y no espera a su pata, 6 de 100 no lo alcanzan en 40 segundos.
- No es un robot: vive en una física simulada y al centro se le da hecha la dirección de la luz. La pata suelta sabe dónde está su cuerpo y se engancha con un imán que, pasados 9 segundos, alcanza más. Si una pata o un cuerpo se atascan, el programa los empuja. Sus sentidos son perfectos: sabe su velocidad y su altura exactas, sin error ni retraso.

## La que dibuja

![Aciertos según lo visto](figuras/adivina.svg)

**¿Adivina qué es antes de que acabes de dibujarlo?** 25.600 dibujos que nunca ha visto, 100 de cada una de las 256 cosas. Mide adivinar qué es, no terminarlo. Son dibujos que el juego de Google ya había dado por buenos. Usa los mismos números de 6 bits y el mismo motor que la página.

| Lo que ha visto | Acierta a la primera (%) | Entre sus tres primeras (%) |
|---|---|---|
| con el 15 % del dibujo | 20 | 37,8 |
| con el 25 % del dibujo | 31,2 | 53 |
| con el 50 % del dibujo | 55,7 | 77,5 |
| con el 75 % del dibujo | 75,8 | 91,3 |
| con el 100 % del dibujo | 82,2 | 94,7 |

**Buscar, entre un millón de dibujos guardados, los que más se parecen a lo que lleva dibujado.** 5.120 dibujos del examen por fila. 4.000 dibujos de cada cosa, de los mismos con los que entrenó la red, como fotos de 28x28 puntos. La búsqueda se queda con lo mejor que sale votando entre los 20 o los 50 más parecidos; fiarse solo del más parecido da menos. Es una búsqueda sencilla, no la mejor posible. La red no guarda ningún dibujo: ocupa 3,4 MB.

| Lo que ha visto | La red (%) | Buscar el más parecido (%) |
|---|---|---|
| con el 15 % del dibujo | 19,9 | 6,9 |
| con el 25 % del dibujo | 31,7 | 13,2 |
| con el 50 % del dibujo | 54,9 | 29,2 |
| con el 75 % del dibujo | 75,8 | 42,5 |
| con el 100 % del dibujo | 81,9 | 48,8 |

**Los dibujos que Google descartó.** El examen solo usa dibujos que el juego de Google reconoció cuando se hicieron. Los que no reconoció (7 de cada 100) se quitaron antes de entrenar. Con esos acierta mucho menos. 5.120 dibujos por fila.

| Lo que ha visto | Acierta a la primera (%) | Entre tres (%) |
|---|---|---|
| con el 15 % del dibujo | 7,5 | 15,3 |
| con el 25 % del dibujo | 11,2 | 22,5 |
| con el 50 % del dibujo | 20 | 36,3 |
| con el 75 % del dibujo | 26,4 | 43,5 |
| con el 100 % del dibujo | 27,8 | 44,2 |

### Qué se quita y qué pasa

| Decisión | Con | Sin | Unidad | Casos |
|---|---|---|---|---|
| Memoria. Tu trazo se lee una sola vez y todos los dibujos salen de esa lectura; cada uno recuerda lo suyo y solo calcula el punto nuevo. | 144 | 3,9 | dibujos por segundo | mediana de cinco tandas alternadas |
| Que haga varios, se ponga nota y enseñe uno. Empieza varios dibujos a la vez, a medias abandona los que prometen menos y sigue por varios caminos los que prometen más. A los ocho con mejor nota los vuelve a mirar enteros, sin decirse qué quería dibujar, y baja la nota a los que ni ella reconoce. | 82,1 | 64,7 | % de dibujos que reconoce otra IA | 1.024 |
| La red de ahora, entera, contra la primera. Enseñarle qué es un buen dibujo. Revisores de IA, no personas, pusieron nota a 39.552 dibujos, en cuatro tandas. Otra red aprendió a puntuar como ellos: con las dos primeras tandas puntuó los 20,2 millones de aprender, y con las demás, 1.252.361 finales de la propia red, que practicó con los mejores. | 93 | 40 | % de dibujos que no salen flojos | 128 |
| Un programa de entrenamiento propio en C++, con las derivadas escritas a mano para esta red y este procesador. | 2.046 | 813 | dibujos leídos por segundo |  |

*Memoria. Tu trazo se lee una sola vez y todos los dibujos salen de esa lectura; cada uno recuerda lo suyo y solo calcula el punto nuevo.* El procesador trabaja lo mismo en los dos casos. Los dibujos salen idénticos, bit a bit: la memoria no cambia lo que dibuja, solo lo que cuesta. Medido en un núcleo de servidor a 2,1 GHz con el mismo motor que usa la página, 24 dibujos a la vez.

*Que haga varios, se ponga nota y enseñe uno. Empieza varios dibujos a la vez, a medias abandona los que prometen menos y sigue por varios caminos los que prometen más. A los ocho con mejor nota los vuelve a mirar enteros, sin decirse qué quería dibujar, y baja la nota a los que ni ella reconoce.* Se le da la primera cuarta parte de 1.024 dibujos que no ha visto, cuatro de cada cosa, y se le dice qué tiene que ser. «Sin» es enseñar el primer intento. Lo que sube es hacer varios y elegir uno. Eligiendo solo por la nota ya pasa de 64,7 a 75,1, pero la regla sencilla de la primera sube más: con esta misma red, haciendo 32 y quedándose con el que mejor reconoce, el juez reconoce 89,6 de cada 100. Se midió después de cerrar la regla. Lo que mejora con la regla nueva es lo que dicen los revisores, y eso se midió con otros dibujos, los de los 32 comienzos de la prueba a ciegas: la prefieren 309 veces de 380. Ahí el juez reconoce casi lo mismo con las dos reglas, 90,6 y 92,2. Los 1.024 dibujos, terminados por las personas que los empezaron, el juez los reconoce 80,1 de cada 100 veces. Que la red saque más no quiere decir que dibuje mejor: elige los más típicos. El juez no ha entrenado la red, pero por él se cambió la regla, que antes elegía solo por la nota. Se vio en estos mismos 1.024 dibujos, así que el 82,1 no es independiente. La página empieza 48 dibujos de su idea favorita en un ordenador con seis núcleos o más, y 32 en los demás y en los móviles.

*Enseñarle qué es un buen dibujo. Revisores de IA, no personas, pusieron nota a 39.552 dibujos, en cuatro tandas. Otra red aprendió a puntuar como ellos: con las dos primeras tandas puntuó los 20,2 millones de aprender, y con las demás, 1.252.361 finales de la propia red, que practicó con los mejores.* Aquí no se ha quitado una sola cosa: «con» es la red de ahora y «sin», la primera. Cambian a la vez las notas y la práctica, el tamaño (4,4 millones de números, antes 2,6), el tiempo (207 minutos, antes 78), los intentos y la forma de elegir, y no sabemos cuánto pone cada cosa. Son 32 comienzos de cosas muy corrientes, 16 de personas y 16 hechos para la prueba, que eligió y cifró quien no la entrenó (uno le había tocado también, al azar, en una prueba suya). Se terminan cuatro veces cada uno. Las condiciones para darla por mejor se escribieron antes de que la red existiera. Tres revisores de IA ponen la nota: de 1,23 a 2,46 de media. Con los dos finales lado a lado, eligen el de ahora 359 veces de 384. En otra prueba a ciegas, de quien la entrenó, con 256 comienzos de personas y 161 cosas distintas, la mejora es menor: 443 de 512, y los que salen flojos bajan del 57 al 16 %. Lo que no mejora es que se reconozcan: el juez que solo ve la foto pasa de 90,6 a 92,2 de cada 100, que con 128 dibujos es un empate. Lo que peor le sale son las bicicletas. Son revisores de IA, como los que la guiaron: no hemos medido si a las personas les gusta más.

*Un programa de entrenamiento propio en C++, con las derivadas escritas a mano para esta red y este procesador.* Medido con la primera red, la de 2,6 millones de números. Mediana de tres vueltas alternas, de uno en uno, en una máquina virtual compartida y con los mismos 19.707 dibujos: el programa propio, entre 1.765 y 2.283; PyTorch, entre 709 y 915. A PyTorch le dimos todo lo que encontramos: cuatro procesos, torch.compile, bf16 y páginas grandes. Con su atención de serie, scaled_dot_product_attention, iba más despacio (506). El primer entrenador que escribimos en PyTorch, el que abandonamos, daba 482. Al principio nos salía 5,5 veces: a PyTorch le faltaba ajuste. Las derivadas de los dos programas no son idénticas: se separan un 2 % de mediana.

| Intentos | Eligiendo como la página: con su nota (%) | Quedándose con el que mejor reconoce al releer (%) |
|---|---|---|
| 1 | 64,7 | 61,1 |
| 4 | 79,5 | 79 |
| 16 | 79,7 | 87,2 |
| 32 | 82 | 89,6 |
| 48 | 82,1 |  |
| 64 | 84,1 | 90,7 |
| los de las personas | 80,1 |  |

El juez es otra red, de 1.618.016 números, entrenada aparte. Solo ve la foto del dibujo acabado, y acierta el 79,8 % de 25.600 dibujos de personas. El juez encontró un fallo nuestro: eligiendo solo por la nota que se pone ella, algunos dibujos quedaban bonitos y no se entendían. Ahora también los vuelve a mirar: de 75,1 a 82,1 de cada 100. Con un solo intento no hay nada que elegir: ahí las dos columnas solo se diferencian en el azar.

### ¿Dibuja mejor que la primera?

Según revisores de IA, sí. Son dos pruebas a ciegas con comienzos distintos.

|  | 32 comienzos cifrados, de cosas muy corrientes | 256 comienzos de personas, de 161 cosas |
|---|---|---|
| Quién la preparó | otra sesión, que no la entrenó | quien la entrenó, con la red ya cerrada |
| Eligen la de ahora, lado a lado | 359 de 384 | 443 de 512 |
| Dibujos flojos (nota media por debajo de 1,5) | del 60 al 7 % | del 57 al 16 % |
| Nota media, de 0 a 3 | de 1,23 a 2,46 | de 1,34 a 2,15 |

Los revisores son IA, como los que la guiaron. Las condiciones, los votos y lo que esta prueba no demuestra, en [`resultados/a-ciegas/`](../resultados/a-ciegas/RESULTADO.md).

### Contra sketch-rnn, la red de Google

Es la red pública de referencia para terminar dibujos (Ha y Eck, 2017). Google publicó una por cosa: las 94 que hay en común suman 234.492.202 números. La nuestra es una sola para 256 cosas, con 4.427.020. A las dos se les dan los mismos 752 comienzos de personas, la primera cuarta parte del trazo, y se les dice qué cosa es. Cuántos dibujos acabados reconoce el juez de fotos, de cada 100, con el margen del 95 % de la diferencia:

|  | La nuestra | sketch-rnn | Diferencia | Gana |
|---|---|---|---|---|
| Un intento | 55,3 | 77,3 | -21,9 (-27,4 a -16,5) | sketch-rnn |
| Eligiendo entre 48, las dos | 80,3 | 74,5 | 5,9 (1,3 a 10,5) | la nuestra |
| La nuestra entre 48, la suya en su mejor modo: un intento | 80,3 | 77,3 | 3,1 (-1,6 a 7,7) | empate |

Y lo que prefieren ocho revisores de IA, a ciegas:

|  | Votos a la nuestra | A sketch-rnn | Parte de la nuestra | Gana |
|---|---|---|---|---|
| Un intento | 93 | 189 | 33 % (23,8 a 42,2) | sketch-rnn |
| Eligiendo entre 48, las dos | 369 | 195 | 65,4 % (58,7 a 72,2) | la nuestra |
| La nuestra entre 48, la suya en su mejor modo | 163 | 119 | 57,8 % (48,2 a 66,7) | empate |

Con nota de 0 a 3, a ciegas, la nuestra saca 1,40 con un intento y 1,98 eligiendo entre 48; la suya, 1,64 y 1,52; la persona que lo empezó, 1,53. Un 32 % de las notas de los que enseña la nuestra son flojas, un 0 o un 1.

De las 94 redes suyas, 40 son grandes, de 4,3 millones de números, y 54 pequeñas, de 1,1. Donde es de las grandes, eligiendo las dos entre 48 se reconocen 82,8 de la nuestra y 79,7 de la suya: 3,1 más, de -3,8 a 9,7, que ya es un empate.

Trazo a trazo dibujan mejor las suyas: cada una aprendió una sola cosa. La nuestra gana al elegir, porque aprendió a ponerse nota. Las reglas se escribieron antes de medir, y los ajustes de sketch-rnn se buscaron a su favor, con el mismo juez que decide. Todo lo que puede inclinar la balanza a un lado o a otro, y los dibujos, en [`resultados/sketch-rnn/`](../resultados/sketch-rnn/LEEME.md).

### Dónde falla

- Con el dibujo entero falla 18 de cada 100.
- Lo que peor reconoce, con el dibujo entero: oso (32 de 100), jersey (33 de 100), violín (36 de 100). Lo confunde con cosas que se dibujan casi igual.

## La que caza

![Partidas ganadas según los futuros](figuras/futuros.svg)

**¿Caza a quien huye jugando perfecto?** 480 partidas en 30 mundos que no había visto. La presa corre el doble y juega con la solución exacta. Límite de un minuto. Quedan fuera los mundos de más de 158 sitios, uno de cada seis de los que salen del generador. Las semillas se eligieron antes de mirarlas. Con los mismos mundos se hicieron después las demás comparaciones, y ninguna sirvió para cambiar la red. Los segundos son la media de las partidas que gana.

| Quién juega | Gana | Segundos de media |
|---|---|---|
| La red, imaginando 1.200 futuros antes de moverse | 479 de 480 | 14,4 |
| Sin red ni imaginación: una buena regla escrita a mano | 464 de 480 | 17,9 |
| La misma red sola, sin imaginar: cada cuerpo elige por su cuenta | 38 de 480 | 29,7 |
| Sin red: los tres van directos a por ella | 0 de 480 | no la caza |

Unas cazadoras perfectas tardarían 8,1 segundos de media. Al calcular cuánto falta para cazarla se equivoca en 0,78 segundos de media (1.440 situaciones). Contestando siempre «8 segundos» se equivocaría en 1,22.

Un futuro es una simulación de la búsqueda, como en AlphaZero: avanza unas jugadas, llega a una posición nueva y la red dice qué espera de ella. No se juega hasta el final. Un turno son 0,2 segundos.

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
| Imaginar 1.200 futuros con una regla parecida | 1.200 | 440 de 480 | 22,7 |
| La red mirando un solo paso: el mismo trato que la regla | 0 | 447 de 480 | 22,3 |
| La red sola: cada cuerpo elige por su cuenta | 0 | 38 de 480 | 29,7 |
| Imaginar con la red sin entrenar | 1.200 | 0 de 480 |  |
| Imaginar a ciegas: sin red ni regla para valorar | 1.200 | 0 de 480 |  |
| Directas a por ella | 0 | 0 de 480 |  |

La regla a mano: en cada turno, la jugada de las tres que menos sitios le deja a la presa y más cerca las pone, sin repetir situación. Gana más sin imaginar que imaginando. El peso de la que no imagina se eligió en otros mundos. La que imagina pesa distinto las distancias: es la mejor de tres versiones probadas en estos mismos. Está en `decide/entrenamiento/mano.h`, y sus partidas, una a una, en `decide/entrenamiento/medidas/` (`unpaso/` y `mano/`).

### Qué pone cada parte de la que caza

La búsqueda necesita dos cosas: qué jugadas mirar primero (las preferencias) y cuánto falta para cazar (el valor). Las dos las puede poner la red o la regla a mano. Las mismas 480 partidas:

| Preferencias | Valor | Futuros | Gana | Segundos de media, si gana |
|---|---|---|---|---|
| todas iguales | la regla, 1 y 1 | 1.200 | 440 de 480 | 22,7 |
| todas iguales | la regla, 1 y 0,6 | 1.200 | 426 de 480 | 22,5 |
| todas iguales | la red | 1.200 | 446 de 480 | 23,1 |
| la regla, 1 y 1 | la regla, 1 y 1 | 1.200 | 465 de 480 | 17,5 |
| la regla, 1 y 0,6 | la regla, 1 y 0,6 | 1.200 | 462 de 480 | 18 |
| la red | la regla, 1 y 1 | 1.200 | 470 de 480 | 15,8 |
| la red | la regla, 1 y 0,6 | 1.200 | 474 de 480 | 15,9 |
| la regla, 1 y 1 | la red | 1.200 | 476 de 480 | 15,4 |
| la regla, 1 y 0,6 | la red | 1.200 | 478 de 480 | 16,3 |
| la red | la red | 1.200 | 479 de 480 | 14,4 |
| ninguna: compara todas las jugadas de golpe | la regla, 1 y 0,6 | 0 | 464 de 480 | 17,9 |
| ninguna: compara todas las jugadas de golpe | la red | 0 | 447 de 480 | 22,3 |

Los dos números de la regla son lo que pesa cada cosa que suma: a cuántos sitios llega la presa antes que nadie y lo lejos que están las tres. Los de la que se guía a sí misma se eligieron en otros mundos, 1 y 0,6: por eso citamos la de 462.

Sin preferencias no llega ninguna de las dos. Con ellas, basta con que la red ponga una de las dos partes para quedarse muy cerca de la red entera, y la diferencia es de pocas partidas: no se puede decir cuál pone más. A la regla, imaginar no le ayuda ni guiando ella la búsqueda. Las partidas, una a una, en [`resultados/rivales/`](../resultados/rivales/LEEME.md).

| Sin imaginar, mirando qué contestará la presa | En el examen | Segundos | En otros 30 mundos |
|---|---|---|---|
| no lo mira | 464 de 480 | 17,9 | 433 de 480 |
| lo mira, peso 0,3 | 465 de 480 | 15,5 | 451 de 480 |
| lo mira, peso 0,6 | 474 de 480 | 15,4 | 448 de 480 |
| lo mira, peso 1 | 476 de 480 | 15,4 | 464 de 480 |

Es una regla que se escribió después, para el mundo grande. El peso es lo que cuenta estar cerca frente al terreno. El 0,3 ya lo llevaba; los otros dos se probaron en el propio examen, así que 476 es la mejor de tres. En esos otros 30 mundos la red gana 477.

Para saber si juega bien se ha resuelto el juego entero en cada mundo del examen: 138 millones de situaciones de media. Con tres cuerpos bien llevados la presa cae siempre. Con dos, en 29 de los 30 mundos se escapa desde más del 91 % de las posiciones, si mueve ella primero. En 1, dos bastan.

### Qué se quita y qué pasa

| Decisión | Con | Sin | Unidad | Casos |
|---|---|---|---|---|
| Antes de cada movimiento imagina 1.200 futuros con su propia red y elige con lo que ve. | 479 | 38 | partidas ganadas de 480 | 480 |
| Darle calculado el terreno que le queda a la presa antes de que la corten. | 479 | 409 | partidas ganadas de 480 | 480 |
| Una regla dada a mano: repetir una situación cuenta como no cazarla nunca. | 479 | 396 | partidas ganadas de 480 | 480 |

*Antes de cada movimiento imagina 1.200 futuros con su propia red y elige con lo que ve.* Sin imaginar, cada cuerpo elige por su cuenta. Mirando un solo paso, con las tres a la vez, la misma red gana 447.

*Darle calculado el terreno que le queda a la presa antes de que la corten.* Son siete redes entrenadas desde cero. Con el dato, 479, 473, 480 y 480; sin él, 409, 415 y 398. Hubo otra antes, sin él, que ganó 266: se había entrenado menos y no cuenta.

### Dónde falla

- 1 de 480 partidas se le escapó: un minuto rondándola sin cerrar.
- Caza, pero no por el camino más corto: tarda 14,4 segundos de media y bastaban 8,1.
- Cree que juega mejor de lo que juega: antes de empezar calcula 8,7 segundos y tarda 14,4. En el 92 % de las partidas dice de menos.
- Al calcular cuánto quedaría si los dos jugaran perfecto falla 0,8 segundos de media. Respondiendo siempre 8 se fallaría 1,2: acierta, pero no por mucho.
- Seguir entrenando la red entera la empeoró: de 471 partidas ganadas de 480 a 344 y 426, los dos intentos que se midieron en el examen entero. Salió de ahí congelando lo que ya sabía ver y afinando solo cómo elige y cómo calcula el tiempo: en las 470 partidas que ganan las dos, tarda 14,2 segundos en vez de 17,7.
- En el mundo grande de la película, la salida está elegida para que la caza quepa en la escena.
- No se ha medido contra personas.
- Las cifras son del programa de medir. Tal como corre en la página, con los números redondeados a 16 bits, gana 476 de 480.
- El resultado se mueve unas pocas partidas según cómo redondee el procesador: 479 aquí, 474 compilado de otra forma.
- En la animación, la salida se elige para que la caza dure poco, y empieza a imaginar cuando calcula que le falta poco. En el examen no: las tres salen al azar y la presa, donde más aguanta.
- La presa que huye sola en la animación la mueve la misma red, imaginando. La presa perfecta solo está en el examen.
- Solo conoce este juego, en mundos de este tamaño.
- Las partidas del entrenamiento no se pueden repetir iguales: se usó la hora como semilla.

### En un mundo que no podemos resolver

Es otra red, entrenada desde cero para esto: seis cazadoras contra una presa el triple de rápida, en mundos de 30 por 18 casillas. Guardar la respuesta de todas las posiciones, como en el examen de arriba, serían miles de billones. Aquí no hay presa perfecta: la mueve la misma red, imaginando 400 futuros. Son 240 partidas en 60 mundos nuevos, con las mismas salidas para todas y dos minutos de límite. El criterio se escribió antes y el examen se pasó una vez. Repetido después en otra máquina, las 480 partidas de la red y de la mejor regla duran los mismos turnos.

| Quién caza | En dos minutos | En uno | Segundos de media, si la caza |
|---|---|---|---|
| La red, imaginando 1.200 futuros | 211 de 240 | 174 | 44 |
| Nuestra mejor regla a mano: mira qué contestará la presa | 143 de 240 | 89 | 55 |
| La regla de antes, que no lo mira | 99 de 240 | 53 | 59 |
| La regla de antes, imaginando 1.200 futuros | 41 de 240 | 20 | 61 |
| La red, mirando un solo paso | 36 de 240 | 10 | 78 |
| La red, sin imaginar | 1 de 240 | 1 | 42 |

Salida a salida, en 78 solo caza la red y en 10, solo la regla; en 133, las dos, y en 19, ninguna. Si a la presa la mueve una red anterior, la red caza 235 y la regla, 174. Si la mueve un programa que busca sin red, 240 y 240.

| Casillas del mundo | La red | La mejor regla |
|---|---|---|
| 26 por 16 | 32 de 32 | 28 de 32 |
| 30 por 18 | 211 de 240 | 143 de 240 |
| 34 por 20 | 17 de 32 | 8 de 32 |
| 42 por 26 | 1 de 32 | 5 de 32 |

Cuanto mayor es el mundo, más se le escapa, y en el mayor la red ya no le gana a la regla. Sin imaginar no caza casi ninguna. La red se ha entrenado una sola vez, y no sabemos cuántas de las que se escapan se podían cazar. Los programas, las partidas una a una y lo que se probó antes, en [`decide/entrenamiento/grande/`](../decide/entrenamiento/grande/LEEME.md).

## Segunda medida

Hecha aparte de las anteriores, en otra máquina y con los motores recompilados desde el código. No las sustituye: dice si se sostienen.

Hecha el 23 de diciembre de 2026, de 18:25 a 20:40 (hora universal), en cuatro núcleos Xeon a 2,8 GHz, sin tarjeta gráfica. Los datos, en [`resultados/segunda-medida.json`](../resultados/segunda-medida.json).

- Tres de los cinco motores de la página (el de la manada que anda, el de la que dibuja y el del mundo pequeño de la que caza), recompilados desde el código fuente, salen iguales byte a byte.
- La que caza, 30 mundos nuevos (semilla 2026, no usada antes), 1.200 futuros: gana 477 de 480, en 15,9 s de media (mínimo posible, 8,4). Yendo directas, sin red, ganan 1. Cada partida, en `resultados/semilla-2026/`.
- La que caza, cuántos futuros imagina antes de moverse. 10 mundos nuevos (semilla 2026), 16 partidas en cada uno: con 1, 10, 40, 200, 600 futuros gana 9, 60, 116, 149, 158 de 160.
- La que caza, sin la regla de no repetir situación: 125 de 160 en vez de 149. 200 futuros, mismos 10 mundos y misma presa perfecta con y sin la regla.
- La que anda, 192 cuerpos por caso, con el motor recompilado desde el código: el fichero del examen entero sale igual byte a byte.
- La que dibuja. Con la red de ahora y desde este repositorio, el 24 de diciembre: el examen de 25.600 dibujos da los cuatro ficheros iguales byte a byte, y las dos redes de la prueba a ciegas dibujan otra vez los mismos 256 finales, punto por punto. Con memoria hace aquí 118,5 dibujos por segundo, y sin ella, 3,2. De la primera red se repitieron el examen de 5.120, desde los datos de Google descargados de nuevo, y el de 25.600: también iguales.

## Entrenadas otra vez desde cero

Con las recetas de este repositorio. Salen otras redes, con otros números, y se examinan con los mismos casos que las de la página.

### La que caza, con el dato del terreno y sin él

La receta de la página, entera, dándole o no calculado el terreno que le queda a la presa. A las que no, se les sigue dando quién llega antes a cada sitio. Imaginan 1.200 futuros, en las mismas 480 partidas.

| Red | ¿Recibe el terreno? | Partidas de práctica | Gana | Segundos | Gana sin imaginar |
|---|---|---|---|---|---|
| La de la página | sí | 41.422 | 479 | 14,4 | 38 |
| Repetida | sí | 28.552 | 473 | 12,9 | 38 |
| Repetida | sí | 40.643 | 480 | 12,7 | 67 |
| Repetida | sí | 51.795 | 480 | 11,9 | 106 |
| Repetida | no | 37.274 | 409 | 22,5 | 14 |
| Repetida | no | 38.951 | 415 | 21,4 | 14 |
| Repetida | no | 50.569 | 398 | 23 | 15 |

Con el dato ganan entre 473 y 480; sin él, entre 398 y 415. La de 37.274 partidas dio casi los mismos pasos por fase que la de la página. Las otras cinco repetidas se cortan por tiempo, y por eso unas practican más partidas que otras. No es eso lo que separa a los dos grupos: 50.569 partidas de práctica sin el dato dan menos que 28.552 con él. La primera vez medimos 266 y no valía, porque aquella red había entrenado menos (ver [Lo que salió mal](LO-QUE-SALIO-MAL.md#el-reloj-engañó-a-una-comparación)). Las partidas y los pesos, en `resultados/desde-cero/` y `decide/entrenamiento/medidas/sinterreno-igual/`.

### La que anda

Tres veces más, desde cero, con las mismas órdenes y, desde la segunda, otra semilla. Las semillas, en [`resultados/desde-cero/`](../resultados/desde-cero/LEEME.md). En metros por segundo y, entre paréntesis, cuántos de 192 casi se paran.

| Caso | La de la página | Repetida 1 | Repetida 2 | Repetida 3 |
|---|---|---|---|---|
| 5 patas | 0,9 (0) | 0,68 (0) | 0,75 (0) | 0,69 (0) |
| Recién perdida una | 0,76 (0) | 0,61 (6) | 0,39 (31) | 0,46 (21) |
| Recién perdidas dos | 0,43 (61) | 0,45 (60) | 0,25 (82) | 0,22 (99) |
| 4 patas de nacimiento | 0,78 (0) | 0,62 (0) | 0,51 (4) | 0,57 (3) |
| 3 patas de nacimiento | 0,62 (2) | 0,49 (30) | 0,37 (21) | 0,26 (80) |
| Colinas | 0,29 (64) | 0,19 (98) | 0,21 (96) | 0,23 (95) |
| Escalones | 0,28 (77) | 0,18 (125) | 0,23 (92) | 0,22 (106) |
| Hielo | 1,1 (0) | 0,72 (0) | 0,87 (0) | 0,87 (0) |
| Gravedad de la Luna | 0,85 (0) | 0,87 (0) | 1,03 (1) | 0,85 (0) |
| Empieza volcada | 0,88 (3) | 0,67 (1) | 0,67 (18) | 0,62 (16) |
| Sin mensajes entre piezas | -0,01 (192) | 0 (192) | 0 (192) | 0 (192) |
| 5 patas, sin nada de azar en los gestos | 0,7 (1) | 0,27 (71) | 0,59 (24) | 0,31 (87) |
| 5 patas, al acabar la primera fase | 0,97 (0) | 0,74 (0) | 0,84 (0) | 0,72 (0) |

Con el azar con el que acabaron de practicar, todas andan, y todas se paran si se les cortan los mensajes. Pero no todas van igual de deprisa: la de la página, a 0,9, y las repetidas, a 0,68, 0,75 y 0,69. La diferencia ya estaba al acabar la primera fase. Sin nada de azar en los gestos, las repetidas aguantan mucho peor: casi se paran 71, 24 y 87 cuerpos de 192, y en la de la página, 1. Lo que sí sale siempre es levantarse: está en [Quién se levanta si empieza volcada](#quién-se-levanta-si-empieza-volcada). Con las rodillas cruzadas y 41 millones de decisiones más, la de la página va a 0,77 y la repetida que también practicó, a 0,72. Los pesos y los 192 cuerpos de cada caso, en `resultados/desde-cero/`.

### La que escribe

Dos veces más, desde cero, con las mismas órdenes y otras semillas. El examen es el mismo: 2.304 heridas. En tanto por ciento de parecido con la forma que toca.

| Momento | La de la página | Repetida 1 | Repetida 2 |
|---|---|---|---|
| Recién crecida | 91,4 | 89,7 | 89,3 |
| Recién herida | 60 | 58,7 | 58,7 |
| 100 pasos después | 78,6 | 77 | 76,6 |
| 1.900 pasos después | 62,5 | 70,2 | 71,3 |
| Paso 2.000, sin haberla tocado | 72,7 | 80,1 | 83,5 |
| Se reconocen, 1.900 pasos después |  de 2.304 | 2.038 de 2.304 | 2.028 de 2.304 |
| Llegan a 0,90, recién crecidas | 1.601 | 1.196 | 1.148 |
| Llegan a 0,90, 100 pasos después | 714 | 432 | 406 |
| Llegan a 0,90, 1.900 pasos después | 67 | 88 | 128 |

A los 100 pasos las repetidas se curan parecido de media, pero llegan a 0,90 bastantes menos. Al final es al revés: aguantan mejor que la de la página. Los pesos y las heridas, una a una, en `resultados/desde-cero/`.
