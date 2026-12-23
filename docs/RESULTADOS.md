# Resultados

<!-- Lo escribe herramientas/resultados.mjs. No editar a mano. -->

Todas las cifras salen de los ficheros `datos.js` de cada carpeta, que son también los que enseña la página. Cada una lleva cuántos casos hay detrás y en qué condiciones se midió.

## La que escribe

**¿Se parece lo que crece a la letra que le toca?** 31 formas, 8 veces cada una, desde una sola célula. A los 200 pasos se le borra un círculo de 8 células de radio y se la deja seguir. «Parecido» es la parte de la letra que coincide: 1 es calcada. «La reconoce»: veces que se parece más a su forma que a cualquiera de las otras 30. Programa: `entrenamiento/examen.cpp`, que tiene la red escrita otra vez, aparte del entrenador.

| Pasos | Parecido | En una de cada diez, menos de | La reconoce |
|---|---|---|---|
| 24 | 0,41 | 0,26 | 137 de 248 |
| 48 | 0,86 | 0,76 | 248 de 248 |
| 96 | 0,89 | 0,82 | 248 de 248 |
| 200 | 0,89 | 0,82 | 247 de 248 |
| 201, recién borrado | 0,6 | 0,32 | 229 de 248 |
| 224 | 0,74 | 0,56 | 233 de 248 |
| 248 | 0,78 | 0,6 | 233 de 248 |
| 296 | 0,78 | 0,6 | 231 de 248 |
| 400 | 0,78 | 0,62 | 230 de 248 |
| 1.000 | 0,74 | 0,54 | 228 de 248 |
| 3.000 | 0,67 | 0,33 | 224 de 248 |

## La que anda

![Un punto por cuerpo](figuras/anda.svg)

**¿A qué velocidad va si se le pide 1 metro por segundo?** 192 cuerpos por caso, sorteados con semillas que no se usaron al practicar: tamaño (de 0,85 a 1,15 veces), largo de cada tramo (de 0,82 a 1,2), sitio de cada pata, fuerza (de 0,85 a 1,2) y roce con el suelo (de 0,5 a 1,2); el peso sale de las medidas. Están dentro de los márgenes con los que practicó. Es una sola red, de un solo entrenamiento que se paró a mano: son 192 cuerpos distintos, no 192 redes. Suelo llano salvo donde se dice; colinas y escalones son un solo terreno cada uno, el de la pieza. Sin azar en los gestos, menos en «rodillas cruzadas y 13,5 minutos más». Se les deja arrancar 6 segundos y se mide durante 10; con patas recién perdidas, de los 2 a los 10 segundos después. «Casi parados»: menos de 0,2 m/s. Cada punto es un cuerpo.

| Caso | Media (m/s) | Mediana | Percentil 10 | Percentil 90 | Casi parados |
|---|---|---|---|---|---|
| 5 patas | 0,9 | 0,91 | 0,75 | 1,07 | 3 de 192 |
| Recién perdida una | 0,64 | 0,72 | 0,06 | 1,02 | 26 de 192 |
| Recién perdidas dos | 0,37 | 0,35 | 0,01 | 0,76 | 72 de 192 |
| Recién perdidas tres | 0,09 | 0,02 | 0 | 0,26 | 162 de 192 |
| Sin mensajes entre piezas | 0,11 | 0 | 0 | 0,45 | 158 de 192 |
| Con los mensajes de otro cuerpo | 0,19 | 0,18 | 0,04 | 0,35 | 111 de 192 |
| Rodillas cruzadas, sin practicar | 0,1 | 0,07 | 0,01 | 0,19 | 174 de 192 |
| Rodillas cruzadas y 13,5 minutos más de práctica | 0,89 | 0,88 | 0,78 | 1,01 | 0 de 192 |
| 6 patas | 0,83 | 0,84 | 0,68 | 0,99 | 1 de 192 |
| 4 patas de nacimiento | 0,77 | 0,85 | 0,05 | 1,07 | 20 de 192 |
| 3 patas de nacimiento | 0,28 | 0,23 | 0 | 0,73 | 96 de 192 |
| Hielo | 1,03 | 1,05 | 0,81 | 1,21 | 1 de 192 |
| Gravedad de la Luna | 0,97 | 0,98 | 0,86 | 1,08 | 0 de 192 |
| Empieza volcada | 0,81 | 0,89 | 0 | 1,05 | 20 de 192 |
| Las mismas colinas, con altura al azar entre nada y toda | 0,65 | 0,75 | 0,07 | 0,97 | 27 de 192 |
| Las mismas colinas a altura al azar, sin mensajes | 0,09 | 0 | 0 | 0,34 | 162 de 192 |
| Colinas | 0,23 | 0,22 | 0 | 0,52 | 91 de 192 |
| Escalones | 0,22 | 0,16 | 0 | 0,57 | 106 de 192 |

### Qué se quita y qué pasa

| Decisión | Con | Sin | Unidad | Casos |
|---|---|---|---|---|
| Cada pieza lee la memoria de las que toca. Las patas no se hablan entre sí: todo pasa por el centro, que lleva la misma red. | 0,9 | 0,11 | m/s | 192 |
| Se le deja el mismo punto de azar con el que practicó: 0,165 en cada gesto. | 0,89 | 0,42 | m/s | 192 |

*Cada pieza lee la memoria de las que toca. Las patas no se hablan entre sí: todo pasa por el centro, que lleva la misma red.* Es la misma red, ya entrenada, con el cable cortado: no otra entrenada sin mensajes. Sin ellos, 158 de 192 casi se paran. Y no basta con que llegue algo: con los mensajes de otro cuerpo va a 0,19.

*Se le deja el mismo punto de azar con el que practicó: 0,165 en cada gesto.* Con seis patas y sin azar es peor: 160 de 192 casi se paran. Y al aprender esto olvida lo anterior: con las rodillas bien, esta red va a 0,10 m/s. Al descruzarlas, la pieza vuelve a poner la red de antes.

**Un control que matiza lo anterior.** Otras dos redes entrenadas desde cero con la misma receta y las mismas decisiones que vivió la de la página, 64,9 millones: una con mensajes entre piezas y otra sin ellos desde el primer día. En llano la que se habla va algo más deprisa. La que nunca se habló aguanta mejor perder una pata, y las dos se vuelven a montar 100 de 100 veces. Así que, tal como está hecha, los mensajes no hacen falta: a cada pieza se le dice hacia dónde ir y siente lo bastante para apañarse. La red de la página los necesita porque aprendió con ellos. Es una sola red de cada tipo: con otra semilla las cifras cambiarían.

| Redes entrenadas desde cero (m/s) | Con mensajes | Sin mensajes | Cuerpos |
|---|---|---|---|
| 5 patas | 0,93 | 0,82 | 192 |
| Recién perdida una | 0,58 | 0,82 | 192 |
| Recién perdidas dos | 0,3 | 0,51 | 192 |
| 3 patas de nacimiento | 0,12 | 0,63 | 192 |
| Colinas | 0,26 | 0,4 | 192 |
| Empieza volcada | 0,9 | 0,77 | 192 |

### Volver a montarse

| Prueba | Lo consigue | Mediana (s) | Peor (s) | Nota |
|---|---|---|---|---|
| Desmontada entera, se vuelve a montar | 83 de 100 | 7,3 | 22,5 | Sin ayudas. Los primeros 2,4 segundos las patas no se pueden enganchar. |
| Lo mismo, con los mensajes cortados | 0 de 100 |  |  | Sin ayudas. La misma red, sin mensajes entre piezas desde que se desmonta. |
| Lo mismo, con la red de las patas apagada | 0 de 100 |  |  | Sin ayudas. Las patas no mueven sus músculos: el imán solo no basta. |
| Le arrancan una pata y la pata vuelve | 98 de 100 | 5,2 | 9,3 | Sin ayudas. Los primeros 5 segundos no se puede enganchar. A los 4,4 segundos el cuerpo también va a su encuentro. |
| Lo mismo, con los mensajes cortados | 43 de 100 | 6,6 | 38,9 | Sin ayudas. La misma red, sin mensajes entre piezas desde que se le arranca. |
| Lo mismo, con la red de esa pata apagada | 48 de 100 | 7,8 | 29,7 | Sin ayudas. La pata no se mueve: es el cuerpo el que va a buscarla. |
| Si el cuerpo se va y no la espera, la pata lo alcanza | 58 de 100 | 10,2 | 37 | Con las ayudas de la pieza. La luz está tan lejos que el cuerpo no para de andar. Con seis patas corre más y la pata casi nunca lo alcanza: 2 de 33. |
| Desmontada entera, con las ayudas de la pieza | 100 de 100 | 7,8 | 11,8 | Lo que se ve en la obra. |
| Con las ayudas y los mensajes cortados | 94 de 100 | 20,8 | 29,9 | Ninguna antes de los 9 segundos. |
| Con las ayudas y la red de las patas apagada | 17 de 100 | 26,9 | 29,8 | Ninguna antes de los 9 segundos. |
| Le arrancan una pata, con las ayudas de la pieza | 100 de 100 | 5,3 | 13,3 | Lo que se ve en la obra. |
| Una pata, con las ayudas y los mensajes cortados | 100 de 100 | 6,3 | 17,6 |  |
| Una pata, con las ayudas y su red apagada | 98 de 100 | 8,8 | 33,5 |  |

### Dónde falla

- Con dos patas menos, 72 de 192 casi se paran.
- En colinas va a 0,23 m/s y 91 de 192 casi se paran.
- Recién perdida una pata la mayoría sigue, pero 26 de 192 casi se paran.
- En escalones va a 0,22 m/s y 106 de 192 casi se paran.
- Con tres patas de nacimiento va a 0,28 m/s y 96 de 192 casi se paran, aunque también practicó así.
- Si el cuerpo se va y no espera a su pata, 42 de 100 no lo alcanzan en 40 segundos.
- Desmontada entera y sin ninguna ayuda, 17 de 100 no se rehacen en 30 segundos.
- No es un robot: vive en una física simulada y se le da hecha la dirección de la luz. La pata suelta sabe dónde está su cuerpo y se engancha con un imán que, pasados 9 segundos, alcanza más. Si una pata o un cuerpo se atascan, el programa los empuja. Sus sentidos son perfectos: sabe su velocidad y su altura exactas, sin error ni retraso.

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

*Memoria. Tu trazo se lee una sola vez y todos los dibujos salen de esa lectura; cada uno recuerda lo suyo y solo calcula el punto nuevo.* El procesador trabaja lo mismo en los dos casos. Los dibujos salen idénticos, bit a bit: la memoria no cambia lo que dibuja, solo lo que cuesta. Medido en un núcleo de servidor a 2,1 GHz con el mismo motor que usa esta página, 24 dibujos a la vez.

*Que se corrija sola: hace varios, los relee sin saber qué quería dibujar y enseña el que mejor reconoce.* Se le da la primera cuarta parte de 1.024 dibujos que no ha visto, cuatro de cada cosa, y se le dice qué tiene que ser. Los mismos dibujos, terminados por las personas que los empezaron, el juez los reconoce 80,1 de cada 100 veces. Que la red saque lo mismo o más no quiere decir que dibuje mejor: elige los más típicos. La página hace 32 intentos de su idea favorita si el aparato tiene seis núcleos o más, y entre 16 y 24 si tiene menos.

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

**¿Caza a quien huye jugando perfecto?** 480 partidas en 30 mundos que no había visto. La presa corre el doble y juega con la solución exacta. Límite de un minuto. Las semillas se eligieron antes de mirarlas. Con los mismos mundos se hicieron después las demás comparaciones, y ninguna sirvió para cambiar la red.

| Quién juega | Gana | Segundos de media |
|---|---|---|
| La red, imaginando 1.200 futuros antes de moverse | 479 de 480 | 14,4 |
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

### ¿Qué pone la red y qué pone imaginar?

|  | Futuros | Gana | Segundos |
|---|---|---|---|
| La red e imaginar | 1.200 | 479 de 480 | 14,4 |
| Imaginar lo mismo con una buena regla escrita a mano | 1.200 | 440 de 480 | 22,7 |
| La red sola | 0 | 38 de 480 | 29,7 |
| Imaginar con la red sin entrenar | 1.200 | 0 de 480 |  |
| Directas a por ella | 0 | 0 de 480 |  |

La regla a mano dice que falta más cuantos más sitios alcanza la presa antes que nadie y cuanto más lejos están las tres. Usa la misma búsqueda y los mismos futuros, y sus dos pesos se eligieron en otros mundos. Está en `decide/entrenamiento/mano.h`, y sus partidas, una a una, en `decide/entrenamiento/medidas/mano/`.

Para saber si juega bien se ha resuelto el juego entero en cada mundo del examen: 138 millones de situaciones de media. Con tres cuerpos bien llevados la presa cae siempre. Con dos, en 29 de los 30 mundos se escapa desde más del 91 % de los sitios. En 1, dos bastan.

### Qué se quita y qué pasa

| Decisión | Con | Sin | Unidad | Casos |
|---|---|---|---|---|
| Antes de cada movimiento imagina 1.200 futuros con su propia red y elige con lo que ve. | 479 | 38 | partidas ganadas de 480 | 480 |
| Que aprenda a juzgarlos sola, jugando contra sí misma. | 479 | 440 | partidas ganadas de 480 | 480 |
| Una regla dada a mano: repetir una situación cuenta como no cazarla nunca. | 479 | 396 | partidas ganadas de 480 | 480 |

### Dónde falla

- 1 de 480 partidas se le escapó: un minuto rondándola sin cerrar.
- Caza, pero no por el camino más corto: tarda 14,4 segundos de media y bastaban 8,1.
- Al calcular cuánto queda falla 0,8 segundos de media, casi siempre por decir de más. Respondiendo siempre 8 se fallaría 1,2: acierta, pero no por mucho.
- No se ha medido contra personas.
- En la animación, la salida se elige para que la caza dure poco, y la imaginación le vuelve cuando ya la tiene cerca. En el examen no: las tres salen al azar y la presa, donde más aguanta.
- La presa que huye sola en la animación la mueve la misma red, imaginando. La presa perfecta solo está en el examen.
- Solo conoce este juego, en mundos de este tamaño.
- Las partidas del entrenamiento no se pueden repetir iguales: se usó la hora como semilla.

## Segunda medida

Hecha aparte de las anteriores, en otra máquina y con los motores recompilados desde el código. No las sustituye: dice si se sostienen.

Hecha el 23 de diciembre de 2026, de 18:25 a 19:40 (hora universal), en cuatro núcleos Xeon a 2,8 GHz, sin tarjeta gráfica. Los datos, en [`resultados/segunda-medida.json`](../resultados/segunda-medida.json).

- Los tres motores de la página, recompilados desde el código fuente, salen iguales byte a byte.
- La que caza, 30 mundos nuevos (semilla 2026, no usada antes), 1.200 futuros: gana 477 de 480, en 15,9 s de media (mínimo posible, 8,4). Yendo directas, sin red, ganan 1.
- La que caza, cuántos futuros imagina antes de moverse. 10 mundos nuevos (semilla 2026), 16 partidas en cada uno: con 1, 10, 40, 200, 600 futuros gana 9, 60, 116, 149, 158 de 160.
- La que caza, sin la regla de no repetir situación: 125 de 160 en vez de 149. 200 futuros, mismos 10 mundos y misma presa perfecta con y sin la regla.
- La que anda, 48 cuerpos por caso, repetido con el motor recompilado: salen las mismas cifras que en el registro original.
- La que dibuja. El examen de 5.120 dibujos, repetido desde los datos de Google descargados de nuevo: los tres ficheros de resultados salen iguales byte a byte. El de 25.600, repetido con el código y los pesos de este repositorio: los cuatro ficheros, también iguales.

## Entrenadas otra vez desde cero

Con las recetas `desde-cero.sh`, en otra máquina. Salen otras redes, con otros números, y se examinan con los mismos casos que las de la página.

|  | La de la página | La nueva |
|---|---|---|
| La que caza, imaginando 1.200 futuros | 479 de 480, en 14,4 s de media | 473 de 480, en 12,9 s de media |
| La que caza, sin imaginar | 38 de 480 | 38 de 480 |

Es una repetición de cada una, no un promedio.
