# La que anda, medida entera

<!-- Lo escribe herramientas/resultados.mjs. No editar a mano. -->

Anda, se levanta y se vuelve a montar; si se le cortan los mensajes entre piezas, se para. Pero para eso no hace falta una red: dos marchas escritas a mano que se turnan, con el mismo azar en los gestos, van a 0,95 metros por segundo, y ella, a 0,90. Ellas tienen un reloj común y más pistas. De 192 cuerpos sorteados, la red anda en 167, y ellas, en 183. Donde sí se nota es en suelo roto con tres patas: en la carrera de la película llega 349 de 384 veces, y una fórmula con reflejos, 95.

- [El examen](#el-examen)
- [Qué se quita y qué pasa](#qué-se-quita-y-qué-pasa)
  - [Bajando el volumen de los mensajes, con el cuerpo ya andando](#bajando-el-volumen-de-los-mensajes-con-el-cuerpo-ya-andando)
  - [Entrenadas sin poder hablarse](#entrenadas-sin-poder-hablarse)
  - [La primera versión](#la-primera-versión)
- [Contra una marcha escrita a mano](#contra-una-marcha-escrita-a-mano)
- [Quién se levanta si empieza volcada](#quién-se-levanta-si-empieza-volcada)
- [Volver a montarse](#volver-a-montarse)
- [En otros cuerpos](#en-otros-cuerpos)
  - [Cómo se mide](#cómo-se-mide)
  - [Cuántos andan](#cuántos-andan)
  - [Quién ve la luz, con varios centros](#quién-ve-la-luz-con-varios-centros)
  - [Con un centro y patas iguales](#con-un-centro-y-patas-iguales)
  - [Un ciempiés de seis centros unidos, con sus doce patas sueltas](#un-ciempiés-de-seis-centros-unidos-con-sus-doce-patas-sueltas)
- [Por suelo roto](#por-suelo-roto)
  - [Cómo se mide](#cómo-se-mide)
  - [Qué sale](#qué-sale)
  - [Lo que no demuestra](#lo-que-no-demuestra)
- [Dónde falla](#dónde-falla)

Las cuatro, en corto, en [Resultados](../RESULTADOS.md).

![Un punto por cuerpo](../figuras/anda.svg)

## El examen

**¿A qué velocidad va hacia donde se le pide, si se le pide 1 metro por segundo?**

- 192 cuerpos por caso, sorteados con semillas que no se usaron al practicar:
  - tamaño (de 0,85 a 1,15 veces)
  - largo de cada tramo (de 0,82 a 1,2)
  - sitio de cada pata
  - fuerza (de 0,85 a 1,2)
  - roce con el suelo (de 0,5 a 1,2)
- El peso sale de las medidas.
- Están dentro de los márgenes con los que practicó. Es una sola red, de un solo entrenamiento: son 192 cuerpos distintos, no 192 redes.
- Suelo llano salvo donde se dice; colinas y escalones son un solo terreno cada uno, el de la pieza.
- Con el mismo azar en los gestos con el que acabó de practicar (0,15), que es el que lleva la página.
- Se les deja arrancar 6 segundos y se mide durante 10; con patas recién perdidas, de los 2 a los 10 segundos después.
- «Casi parados»: menos de 0,2 m/s hacia donde se les pide.
- «Rodillas cruzadas»: todas doblan al revés de lo que se les pide.

| Caso | Media (m/s) | Mediana | Percentil 10 | Percentil 90 | Casi parados |
|---|---|---|---|---|---|
| 5 patas | 0,90 | 0,90 | 0,78 | 1,03 | 0 de 192 |
| Recién perdida una | 0,76 | 0,75 | 0,53 | 0,99 | 0 de 192 |
| Recién perdidas dos | 0,43 | 0,48 | 0,02 | 0,86 | 61 de 192 |
| Recién perdidas tres | 0,12 | 0,08 | 0,01 | 0,31 | 161 de 192 |
| Sin mensajes entre piezas | -0,01 | -0,01 | -0,03 | 0,02 | 192 de 192 |
| Con los mensajes de otro cuerpo | 0,02 | -0,01 | -0,33 | 0,42 | 142 de 192 |
| Rodillas cruzadas, sin practicar | 0,53 | 0,59 | -0,01 | 0,87 | 39 de 192 |
| Rodillas cruzadas y 16 minutos más de práctica | 0,77 | 0,78 | 0,65 | 0,88 | 0 de 192 |
| 5 patas, sin nada de azar en los gestos | 0,70 | 0,71 | 0,46 | 0,90 | 1 de 192 |
| 6 patas | 0,89 | 0,88 | 0,77 | 1,01 | 0 de 192 |
| 4 patas de nacimiento | 0,78 | 0,80 | 0,60 | 0,96 | 0 de 192 |
| 3 patas de nacimiento | 0,62 | 0,60 | 0,41 | 0,85 | 2 de 192 |
| Hielo | 1,10 | 1,11 | 0,97 | 1,25 | 0 de 192 |
| Gravedad de la Luna | 0,85 | 0,86 | 0,75 | 0,97 | 0 de 192 |
| Empieza volcada | 0,88 | 0,90 | 0,74 | 1,01 | 3 de 192 |
| Colinas | 0,29 | 0,31 | 0,01 | 0,56 | 64 de 192 |
| Escalones | 0,28 | 0,26 | 0,04 | 0,53 | 77 de 192 |
| Las mismas colinas, con altura al azar entre nada y toda | 0,70 | 0,76 | 0,34 | 0,94 | 9 de 192 |
| Las mismas colinas a altura al azar, sin mensajes | -0,01 | 0,00 | -0,08 | 0,07 | 192 de 192 |

## Qué se quita y qué pasa

| Decisión | Qué se mide | Con | Sin | Unidad | Casos |
|---|---|---|---|---|---|
| Cada pieza lee la memoria de las que toca, 24 números, 30 veces por segundo | velocidad media hacia donde se le pide, si se le pide 1 m/s | 0,90 | -0,01 | m/s | 192 |
| Durante un rato la red imita a la que era antes, cuando a cada pieza se le decía hacia dónde ir | velocidad media tras 8 millones de decisiones sin decirles el rumbo a las patas | 0,95 | 0,00 | m/s | 192 |
| No se programa nada nuevo: se la pone a practicar otra vez, 16 minutos, con las rodillas ya cruzadas | velocidad media con las rodillas cruzadas, después y antes de volver a practicar | 0,77 | 0,53 | m/s | 192 |

*Cada pieza lee la memoria de las que toca, 24 números, 30 veces por segundo.* El rumbo llega a los pies de tramo en tramo. Es la misma red, ya entrenada, con el cable cortado. Sin mensajes, 192 de 192 no avanzan. Y no basta con que llegue algo: con los mensajes de otro cuerpo va a 0,02 m/s.

*Durante un rato la red imita a la que era antes, cuando a cada pieza se le decía hacia dónde ir.* Los movimientos ya los sabía: solo le faltaba contárselos. Misma red de partida y mismas decisiones. Sin imitarse, 192 de 192 casi se paran. Las patas sueltas sí aprendieron: a su primer tramo se le sigue dando el rumbo. Es un entrenamiento de cada tipo.

*No se programa nada nuevo: se la pone a practicar otra vez, 16 minutos, con las rodillas ya cruzadas.* Sin practicar, 39 de 192 casi se paran; después, 0. Primero empeora, porque se le sube el azar para que pruebe cosas nuevas. Y al aprender esto olvida buena parte de lo anterior: con las rodillas bien, esta red va a 0,44 m/s. Al descruzarlas, la pieza vuelve a poner la red de antes.

### Bajando el volumen de los mensajes, con el cuerpo ya andando

Aquí se bajan los mensajes en marcha, tras 6 segundos andando, y se mide de los 2 a los 12 segundos después.

| Volumen | Velocidad (m/s) | Casi parados |
|---|---|---|
| 100 % | 0,90 | 0 de 192 |
| 80 % | 0,53 | 0 de 192 |
| 60 % | 0,23 | 44 de 192 |
| 40 % | 0,09 | 192 de 192 |
| 20 % | 0,02 | 192 de 192 |
| 0 % | 0,00 | 192 de 192 |

### Entrenadas sin poder hablarse

Otra red que nunca pudo hablarse: la misma primera parte y los mismos 8 millones de decisiones después de quitarles el rumbo a las patas. No llega a ninguna parte, porque sin mensajes sus patas no tienen cómo saber adónde ir. La que sí puede hablarse, con esas mismas decisiones, ya iba a 0,95 m/s.

### La primera versión

- En la primera versión a cada pieza se le decía hacia dónde ir.
- Para comprobar si los mensajes servían, entrenamos desde cero dos redes con la misma receta, una con ellos y otra sin ellos.
- La que nunca se habló andaba parecido, 0,97 frente a 0,95 m/s, y aguantaba mejor perder una pata: 0,83 frente a 0,78. Los mensajes sobraban.
- Por eso cambiamos el diseño: ahora el rumbo solo lo sabe el centro. Es una sola red de cada tipo.

| Primera versión, dos redes desde cero (m/s) | Con mensajes | Sin mensajes | Cuerpos |
|---|---|---|---|
| 5 patas | 0,95 | 0,97 | 192 |
| Recién perdida una | 0,78 | 0,83 | 192 |
| Recién perdidas dos | 0,41 | 0,52 | 192 |
| 3 patas de nacimiento | 0,47 | 0,67 | 192 |
| Colinas | 0,30 | 0,33 | 192 |

## Contra una marcha escrita a mano

Una onda por pata y 18 números buscados en la misma física, sin red ni memoria.

- «Dos que se turnan» son la erguida y otra que practicó levantarse, y manda esta mientras el cuerpo esté vencido más de 60 grados.
- «Practicó de todo» es una sola que practicó llano, cuestas, perder una pata y empezar volcada.
- La última usa solo 13 números y también practicó volcada.

Pasan el mismo examen, con los mismos cuerpos, pero sin azar en los gestos, que a la red le ayuda y a ellas les estorba. En metros por segundo y, entre paréntesis, cuántos de 192 casi se paran.

| Caso | La red | Marcha erguida | Dos que se turnan | Practicó de todo | No se le pide ir erguida | De 13 números |
|---|---|---|---|---|---|---|
| 5 patas | 0,90 (0) | 1,04 (0) | 1,04 (0) | 1,03 (0) | 1,03 (0) | 1,06 (0) |
| Recién perdida una | 0,76 (0) | 1,00 (0) | 1,00 (0) | 0,76 (23) | 0,95 (1) | 0,86 (2) |
| Recién perdidas dos | 0,43 (61) | 0,52 (54) | 0,53 (41) | 0,16 (134) | 0,67 (29) | 0,60 (49) |
| 4 patas de nacimiento | 0,78 (0) | 1,04 (0) | 1,04 (0) | 1,26 (2) | 0,97 (0) | 0,89 (0) |
| 3 patas de nacimiento | 0,62 (2) | 0,82 (26) | 0,91 (5) | 0,25 (88) | 0,89 (10) | 0,57 (31) |
| Colinas | 0,29 (64) | 0,42 (56) | 0,42 (56) | 0,06 (167) | 0,54 (26) | 0,31 (78) |
| Escalones | 0,28 (77) | 0,43 (48) | 0,42 (49) | 0,09 (152) | 0,25 (91) | 0,24 (106) |
| Hielo | 1,10 (0) | 0,92 (0) | 0,92 (0) | 1,05 (0) | 0,74 (1) | 0,96 (0) |
| Gravedad de la Luna | 0,85 (0) | 0,86 (51) | 0,89 (38) | 0,66 (49) | 1,32 (0) | 1,29 (0) |
| Rodillas cruzadas, sin practicar | 0,53 (39) | 0,54 (45) | 0,50 (50) | 0,67 (12) | -0,09 (169) | -0,04 (140) |
| Empieza volcada | 0,88 (3) | 0,11 (165) | 1,04 (0) | 0,98 (4) | 0,55 (0) | 0,82 (3) |
| Rato que pasa por el suelo, con 5 patas | 0 % | 0,1 % | 0,1 % | 1,5 % | 75,3 % | 27,4 % |
| Rato que pasa por el suelo, si empieza volcada | 2,5 % | 85,9 % | 0,7 % | 5 % | 97,8 % | 87,6 % |

Con el mismo azar en los gestos que la red, las dos que se turnan van a 0,95 metros por segundo con 5 patas, a 0,87 recién perdida una, a 0,30 en colinas y a 0,29 en escalones.

- Para andar no hace falta una red, y para levantarse, tampoco: las dos marchas que se turnan van más deprisa que ella en llano y sin una pata, y se levantan casi las mismas veces: 189 de 192, o 187 con el mismo azar que ella, y la red, 184. En cuestas, con ese azar, empatan.
- Con ese mismo azar, van peor que la red en hielo (a 0,81), con las rodillas cruzadas (a -0,08, y casi se paran 122) y en la Luna (a 0,66, y casi se paran 36). Sin él, alguna de las marchas la gana en las rodillas y en la Luna.
- Con 18 números y una sola marcha no llega: la que practicó de todo se levanta, pero se atasca en las cuestas.
- Eso sí, a las marchas se les da un reloj común, el rumbo en todas las patas y la lista de las que faltan. A la red, el rumbo solo se le da al centro, y con él, cuántas patas le quedan.

Los programas y los 192 cuerpos de cada caso, en [`cuerpo/entrenamiento/controles/marcha-18/`](../../cuerpo/entrenamiento/controles/marcha-18/LEEME.md).

## Quién se levanta si empieza volcada

Los mismos 192 cuerpos, de lado o boca abajo. Hay 6 segundos para levantarse y arrancar, y se miden los 10 siguientes.

- Andar es ir a medio metro por segundo o más hacia donde se le pide.
- Estar de pie es tener el centro a 25 centímetros o más del suelo y la espalda hacia arriba, nueve de cada diez instantes.
- 28 de los cuerpos empiezan inclinados solo 69 grados, y eso ya cuenta como estar de pie. Los otros 164 no: a esos hay que levantarlos, y van también aparte.
- Las repetidas 1 a 3 son las de [Entrenadas otra vez desde cero](repetido.md#entrenadas-otra-vez-desde-cero).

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

La última columna engaña: la marcha de 13 números llega a esa velocidad casi tantas veces como la red, pero va de espaldas. Las dos que se turnan no: van de pie. El programa y los 192 cuerpos, en [`cuerpo/entrenamiento/controles/volcada/`](../../cuerpo/entrenamiento/controles/volcada/LEEME.md).

## Volver a montarse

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
| Le arrancan una pata, con las ayudas de la pieza | 100 de 100 | 5,2 | 8,0 | Con las ayudas. En la obra, con el motor de ahora: 5,6 segundos de mediana, y la peor, 8,7. |
| Una pata, con las ayudas y los mensajes cortados | 44 de 100 | 25,0 | 37,7 |  |
| Una pata, con las ayudas y su red apagada | 100 de 100 | 9,1 | 13,0 |  |

Y sin red, con las dos marchas que se turnan y una fórmula de 14 números para cada pata suelta. El mismo examen y sin ayudas:

| Con la fórmula | Lo consigue | Mediana (s) | Peor (s) |
|---|---|---|---|
| Desmontada entera, se vuelve a montar | 100 de 100 | 9,6 | 17,5 |
| Le arrancan una pata y la pata vuelve | 100 de 100 | 5,9 | 11,5 |

A la red y a la fórmula se les suma el azar en los gestos que lleva la página, y la fórmula no practicó con él. Sin ese azar, desmontada entera, la fórmula tarda 8,3 segundos de mediana, y la red, 5,8.

Así que para volver a montarse tampoco hace falta una red. La nuestra tarda menos, y no usa el reloj común que la fórmula necesita. La idea de probarlo es de un juez de IA. El programa y las medidas, en [`cuerpo/entrenamiento/controles/montarse/`](../../cuerpo/entrenamiento/controles/montarse/LEEME.md).

## En otros cuerpos

Practicó con un centro, de tres a seis patas iguales; con dos, tres y cuatro centros, hasta diez patas iguales, todas del derecho. Aquí se le ponen otros.

### Cómo se mide

- Con un solo centro anda la red de siempre, sin un minuto más de práctica. Con varios, otra igual: partió de ella y practicó 28 minutos más, con cuerpos de dos, tres y cuatro centros; con seis, nunca.
- 192 cuerpos por fila, con medidas y roce del suelo sorteados. La red lleva algo de azar en los gestos, como en la página; la fórmula no, porque con él va más despacio.
- Se les pide un metro por segundo hacia un lado; se miden diez segundos después de seis de arranque. Andan si van a 0,5 metros por segundo o más y están de pie nueve de cada diez instantes: el primer centro a 20 centímetros del suelo o más, por el tamaño del cuerpo, y la espalda hacia arriba.
- En la fila «Todo al azar» se sortea la forma de cada uno: de uno a cuatro centros y de cuatro a doce patas. 43 de los 192 son como los que practicó, con otras medidas; los demás, no.
- Con varios centros, a uno solo, sorteado, se le dice hacia dónde está la luz. A los otros se les dice que no la ven y cuántos centros tocan. Los centros se oyen entre sí a volumen entero; a sus patas, como siempre, a un tercio.
- La fórmula es la misma de siempre, dos marchas de 18 números, sin volver a ajustarla; con varios centros, cada uno va medio paso detrás del anterior.
- Juega con ventaja: se le dan un reloj común, el rumbo en cada pata, cuántas hay, en qué ángulo está cada una y cuáles faltan. Y con varios centros se le añade una regla: cada centro repite el rumbo que oye del vecino más cercano al que la ve.
- Donde hay varios centros, van unidos en una sola criatura. Una pata del revés está girada media vuelta, con la rodilla hacia abajo.

### Cuántos andan

| Cuerpo | La red anda | A (m/s) | Sin mensajes | La fórmula anda | A (m/s) |
|---|---|---|---|---|---|
| Cinco patas, como practicó | 192 de 192 | 0,89 | 0 de 192 | 192 de 192 | 1,05 |
| Ocho patas | 192 de 192 | 0,86 | 0 de 192 | 192 de 192 | 1,04 |
| Diez patas | 192 de 192 | 0,79 | 0 de 192 | 192 de 192 | 1,03 |
| Doce patas | 192 de 192 | 0,78 | 0 de 192 | 192 de 192 | 1,03 |
| Cada pata de un tamaño | 190 de 192 | 0,83 | 0 de 192 | 190 de 192 | 0,96 |
| Dos centros unidos, ocho patas | 192 de 192 | 0,91 | 0 de 192 | 192 de 192 | 1,11 |
| Tres centros unidos, nueve patas | 192 de 192 | 0,91 | 0 de 192 | 192 de 192 | 1,10 |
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

- Con otro sorteo, la red anda en 167 de 192, y la fórmula, en 178.
- La fórmula va de media más deprisa en todas las clases. Es sin azar en los gestos: con el mismo que la red va más despacio y anda en 183 de los sorteados, casi igual, pero solo en 110 con una pata del revés y en 2 con todas al mismo lado.
- La red, en cambio, lo necesita: sin nada de azar anda en 119, y con doce patas en un solo centro, en ninguno.
- Donde más falla la red es con patas del revés o colgadas de otra. Y con todas al mismo lado del cuerpo no anda casi ninguno.

### Quién ve la luz, con varios centros

Cuántos andan, de 192:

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

- La red de antes no sabía hacerlo: de los 159 sorteados con varios centros, con uno solo viendo la luz andaban 5, y ahora andan 142.
- Practicó 28 minutos más imitando a la de antes, que los movía con todos los centros viendo la luz.
- Con cuerpos de hasta tres centros no bastaba: el de seis andaba en 130 de 192. Practicando lo mismo que esta, pero sin los de cuatro, en 152. Con tres, ningún centro practica oír el aviso de uno que tampoco la ve y pasárselo a otro. Con cuatro, sí. Es un entrenamiento de cada tipo.
- A una fórmula le basta una regla de una línea que repita el rumbo.
- La red de varios centros va aparte y no sustituye a la de la página: volcada se levanta 342 veces de 384, y la de siempre, 361. Antes de entrenarla habíamos escrito que para cambiarla tenía que llegar a 350.

### Con un centro y patas iguales

El mismo examen, con un centro y patas iguales. De tres a seis es lo que sí practicó, y aun así con tres falla mucho:

| Cuerpo | La red anda | A (m/s) | La fórmula anda | A (m/s) |
|---|---|---|---|---|
| Dos patas | 0 de 192 | 0,13 | 0 de 192 | -0,02 |
| Tres patas | 52 de 192 | 0,62 | 170 de 192 | 0,91 |
| Cuatro patas | 180 de 192 | 0,80 | 192 de 192 | 1,03 |
| Cinco patas | 192 de 192 | 0,89 | 192 de 192 | 1,05 |
| Seis patas | 192 de 192 | 0,89 | 192 de 192 | 1,05 |

### Un ciempiés de seis centros unidos, con sus doce patas sueltas

- Se vuelve a montar 100 de 100 veces, en 8,3 segundos de mediana (la peor, 12,9). Vuelven a quedar dos en cada centro, como antes.
- Solo un centro ve la luz. A cada pata suelta se le dice hacia dónde queda el centro más cercano al que le falten. Los centros no se separan.
- Eso sí: 40 de las 100 veces acaba panza arriba y le cuesta levantarse: al minuto, 16 siguen así. En la página, el programa le da la vuelta.
- Con los mensajes cortados no se rehace ninguna.
- Una fórmula también lo rehace las 100, en 9,6 segundos de mediana, con todos los centros viendo la luz.
- La fórmula es la de antes, sin volver a ajustarla, con el mismo azar en los gestos, y la peor vez tarda 14,1. Sin ese azar, 9 de mediana y 16,7 la peor.

Los programas y cada cuerpo, en [`cuerpo/entrenamiento/libre/`](../../cuerpo/entrenamiento/libre/LEEME.md).

## Por suelo roto

Bloques, grietas y piedras, y las patas que se le van soltando por el camino. Aquí la mueve otra versión de la misma red, que siguió practicando en estos suelos: primero sola, después copió a una fórmula y luego siguió sola otra vez. La rival es esa fórmula, con los números buscados otra vez.

### Cómo se mide

- Cruza quien avanza 6 metros en 15 segundos, de pie cuatro de cada cinco instantes. Si pierde patas, los metros y los segundos se cuentan desde que se suelta la última.
- Son 192 cuerpos por casilla, de cuatro, cinco y seis patas, cada uno en un terreno que nadie ha pisado. Los mismos cuerpos, terrenos y patas para las dos.
- Ninguna ve lo que tiene delante. Las dos notan a qué altura está el suelo bajo cada extremo y si lo tocan.
- La fórmula lleva un reloj común, el rumbo en cada pata y reflejos: levanta más si tropieza, tantea si no encuentra suelo y espera a que el pie apoye. Son tres juegos de 45 números, según las patas que le queden, los mejores de cinco búsquedas en estos mismos suelos.
- Los suelos y lo que cuenta como ganar se escribieron antes, y se fueron precisando sin haber medido con la semilla del examen. La segunda pregunta se añadió tras mirar otros terrenos. Todo, con su hora, en [`ANTES_DE_MEDIR.md`](../../cuerpo/entrenamiento/terreno/ANTES_DE_MEDIR.md). El examen se pasó una vez.

### Qué sale

![Cuántos cruzan según lo rotos que estén los suelos](../figuras/suelo-roto.svg)

| Qué se mide | Casos | La red | La fórmula | Solo la red | Solo la fórmula | Gana |
|---|---|---|---|---|---|---|
| La carrera de la película: las dos en tres patas que rodean el cuerpo, por bloques de hasta 34 cm | 384 | 349 | 95 | 262 | 8 | la red |
| Primera pregunta: todo a la vez, dureza 0,6, con todas las patas | 192 | 11 | 24 | 7 | 20 | empate |
| Segunda: bloques y piedras, dureza 0,6, hasta quedarse en tres patas | 384 | 197 | 131 | 100 | 34 | la red |
| De esos, si las tres rodean el cuerpo | 180 | 158 | 94 | 75 | 11 | la red |
| De esos, si quedan todas a un lado | 204 | 39 | 37 | 25 | 23 | empate |

- La carrera no es un promedio: es en el suelo donde más se separan y en tres patas que rodean el cuerpo. La fórmula corre con las patas donde la red las ha vuelto a poner, y así llega menos veces que recién montada: 10 de 60 y 23 de 60, con otras semillas y antes del examen. De esa prueba solo queda el apunte.
- Las dos salen quietas, una al lado de la otra y ya con tres patas. Hasta la versión 35 de la página echaban a andar mientras las perdían, y la fórmula salía de más atrás: llegaban 169 y 28 de 192.
- Dos fórmulas buscadas solo para esa carrera llegan poco más que la de siempre: 109 y 103 de 384, y la de siempre, 95. Las buscó quien juzga el proyecto, no quien entrenó la red.
- En la primera pregunta, la regla escrita pedía cruzar 20 más. Son 13, y a favor de la fórmula: por esa regla es un empate, y con la prueba de los signos sola ganaría la fórmula.
- En la segunda, contando también a quien llega a los 6 metros a rastras, 214 y 169.
- De las 80 casillas de abajo gana la red en 30 y la fórmula en 1: todo a la vez, dureza 0,4, perdiendo una pata, 30 contra 6. En las otras 49 empatan. Ganar ahí es cruzar 20 más y que no pueda ser azar.

Cuántos cruzan de 192, la red y la fórmula, según la dureza del suelo:

| Suelo | Patas | 0,2 | 0,4 | 0,6 | 0,8 | 1 |
|---|---|---|---|---|---|---|
| Bloques | Con todas | 192 y 185 | 192 y 181 | 192 y 187 | 186 y 169 | 170 y 145 |
| Bloques | Pierde una | 174 y 163 | 167 y 149 | 170 y 146 | 145 y 120 | 114 y 89 |
| Bloques | Pierde dos | 146 y 130 | 131 y 115 | 135 y 102 | 104 y 67 | 63 y 33 |
| Bloques | Se queda en tres | 117 y 97 | 105 y 78 | 104 y 69 | 75 y 28 | 38 y 5 |
| Grietas | Con todas | 185 y 180 | 86 y 85 | 0 y 0 | 0 y 0 | 0 y 0 |
| Grietas | Pierde una | 153 y 122 | 1 y 8 | 0 y 0 | 0 y 0 | 0 y 0 |
| Grietas | Pierde dos | 97 y 61 | 1 y 1 | 0 y 0 | 0 y 0 | 0 y 0 |
| Grietas | Se queda en tres | 69 y 24 | 2 y 0 | 0 y 0 | 0 y 0 | 0 y 0 |
| Piedras | Con todas | 192 y 189 | 192 y 187 | 191 y 177 | 181 y 167 | 146 y 137 |
| Piedras | Pierde una | 177 y 162 | 166 y 156 | 158 y 142 | 148 y 120 | 103 y 76 |
| Piedras | Pierde dos | 147 y 123 | 130 y 110 | 122 y 82 | 97 y 73 | 72 y 35 |
| Piedras | Se queda en tres | 117 y 91 | 104 y 81 | 93 y 62 | 73 y 32 | 49 y 16 |
| Todo a la vez | Con todas | 191 y 183 | 133 y 131 | 11 y 24 | 2 y 3 | 1 y 2 |
| Todo a la vez | Pierde una | 153 y 127 | 6 y 30 | 0 y 0 | 0 y 0 | 0 y 0 |
| Todo a la vez | Pierde dos | 112 y 67 | 2 y 3 | 0 y 0 | 0 y 0 | 0 y 0 |
| Todo a la vez | Se queda en tres | 73 y 29 | 2 y 0 | 0 y 0 | 0 y 0 | 0 y 0 |

### Lo que no demuestra

- Que una fórmula no pueda con el suelo roto. Con todas las patas van casi iguales, y con grietas de 37 centímetros o más no puede ninguna de las dos. La ventaja de la red está en bloques y piedras, y crece cuantas menos patas quedan.
- Que una sola red lo haga todo. En doce entrenamientos que lo intentaron, ninguna llegó: la que mejor cruzaba andaba peor con varios centros y se levantaba menos. Por eso «La que anda» lleva varias versiones de la misma red. La de siempre, en estos suelos, con todas las patas y dureza 0,6, cruza 122 de 192 en bloques y 129 en piedras; la nueva, 192 y 191.
- Que se eligiera siguiendo las reglas al pie de la letra. Había dos candidatas, y la que va en la página incumple una de las tres condiciones que se habían escrito para quedársela: en otros terrenos cruzaba 17 cuerpos menos que la otra en la segunda pregunta, y el tope era 10. Se eligió porque la otra se perdía en las grietas: con dureza 0,4 cruza 12, y la fórmula, 85. El examen midió a las dos. Con la otra, la segunda pregunta saldría igual, 201. La primera, no: la habría ganado la fórmula, 24 a 2, y con la elegida es un empate.

En llano cruzan 192 de 192 la red y 188 la fórmula. Con los mensajes entre piezas cortados, la red cruza en llano 0. Los programas, cada cuerpo y los entrenamientos, en [`cuerpo/entrenamiento/terreno/`](../../cuerpo/entrenamiento/terreno/LEEME.md).

## Dónde falla

- Con dos patas menos, 61 de 192 casi se paran.
- En colinas va a 0,29 m/s y 64 de 192 casi se paran. En escalones, a 0,28 y 77.
- Si pierde tres patas de golpe, 161 de 192 casi se paran.
- Sin nada de azar en los gestos va más despacio: 0,70 m/s en vez de 0,90. Con las rodillas cruzadas y tras practicar, 0,39 en vez de 0,77, y 79 de 192 casi se paran.
- La de la página es la que mejor salió de cuatro.
  - Entrenada otras tres veces desde cero, con las mismas órdenes, va a 0,68, 0,75 y 0,69 m/s, y recién perdida una pata casi se paran 6, 31 y 21 de 192; en esta, ninguna.
  - Lo que sale siempre: sin mensajes se paran, y volcadas se levantan 177, 160 y 159 de 192 (esta, 184).
- Andar, levantarse y volver a montarse no piden una red.
  - Dos marchas escritas a mano que se turnan, una de pie y otra mientras está volcada, van a 1,04 m/s (esta, 0,90) y se levantan 189 de 192 (esta, 184).
  - Es sin azar en los gestos, que les estorba; con el mismo que esta, 0,95 m/s y 187.
  - Con otra fórmula para las patas sueltas se vuelven a montar 100 de 100 veces, en 9,6 segundos de mediana (esta, 6,7).
  - Eso sí, necesitan un reloj común y que todas las patas sepan el rumbo y cuáles faltan.
- Con las cinco patas al mismo lado no anda: 1 de 192. Con una del revés, 128. Y con tres patas, aunque las practicó, solo 52 van de pie y a medio metro por segundo o más; con cuatro, 180.
- Si el cuerpo se va y no espera a su pata, 6 de 100 no lo alcanzan en 40 segundos. Es con las ayudas de la página; sin ellas, 45.
- No es un robot: vive en una física simulada y al centro se le da hecha la dirección de la luz. La pata suelta sabe dónde está su cuerpo y se engancha con un imán que, pasados 9 segundos, alcanza más. Si una pata o un cuerpo se atascan, el programa los empuja. Sus sentidos son perfectos: sabe su velocidad y su altura exactas, sin error ni retraso.
