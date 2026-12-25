# La que escribe, medida entera

<!-- Lo escribe herramientas/resultados.mjs. No editar a mano. -->

Se cura en parte. Una herida deja la letra en un 60 % y a los 100 pasos está en un 80 %; si solo practicó crecer, en un 55 %. Que siga igual 1.900 pasos después no lo ha aprendido ella: es una regla escrita a mano, y sin ella baja a un 65 %.

- [El examen](#el-examen)
- [Varias heridas seguidas](#varias-heridas-seguidas)
- [El ensayo que decidió cómo entrenarla](#el-ensayo-que-decidió-cómo-entrenarla)
- [Qué se quita y qué pasa](#qué-se-quita-y-qué-pasa)
- [Otro examen, escrito aparte](#otro-examen-escrito-aparte)
- [Lo que pasa al quitarle números](#lo-que-pasa-al-quitarle-números)
- [Lo que pasa al mover ese número](#lo-que-pasa-al-mover-ese-número)
- [El símbolo, en nueve placas](#el-símbolo-en-nueve-placas)
- [Dónde falla](#dónde-falla)

Las cuatro, en corto, en [Resultados](../RESULTADOS.md).

![Lo que pasa al arrancarle un trozo](../figuras/repara.svg)

## El examen

**Le arrancas un trozo y la dejas sola. ¿Sigue ahí la letra?**

- 36 formas y 64 heridas distintas en cada una: 2.304 casos por fila.
- Crece 100 pasos desde una célula, se le borra un disco de radio 4 a 12 células con el centro al azar sobre la forma y se la deja sola hasta el paso 2.000.
- Parecido: células que se ven donde deben, entre todas las que se ven o deberían verse. El 0,90 se fijó antes de medir ninguna red: correr la forma entera una célula ya la deja en 0,79.
- Todas reciben las mismas heridas y el mismo azar.
- Dormirse es una regla escrita a mano, igual para todas las células: al nacer, o cuando su luz da un salto, le quedan 90 pasos despierta, y cada paso gasta uno. De la herida no le avisa nadie. Sus números se eligieron con otras heridas, y lo que se le pedía se escribió antes de pasar este examen.

| Caso | Parecido | En una de cada diez, menos de | 0,90 o más | Aún se reconoce |
|---|---|---|---|---|
| Recién crecida, paso 100 | 0,91 | 0,86 | 1.502 de 2.304 |  |
| Recién herida: lo que quedaría si la red no hiciera nada | 0,60 | 0,30 | 3 de 2.304 | 2.091 de 2.304 |
| Crece, se cura y se duerme (la de la página): 100 pasos después de la herida | 0,80 | 0,64 | 732 de 2.304 | 2.158 de 2.304 |
| Crece, se cura y se duerme (la de la página): 1.900 pasos después | 0,80 | 0,64 | 725 de 2.304 | 2.159 de 2.304 |
| Crece, se cura y se duerme (la de la página): paso 2.000 sin haberla tocado | 0,91 | 0,86 | 1.531 de 2.304 |  |
| Crece y se cura, sin dormirse: 100 pasos después de la herida | 0,80 | 0,65 | 733 de 2.304 | 2.163 de 2.304 |
| Crece y se cura, sin dormirse: 1.900 pasos después | 0,65 | 0,38 | 56 de 2.304 | 2.032 de 2.304 |
| Crece y se cura, sin dormirse: paso 2.000 sin haberla tocado | 0,73 | 0,55 | 105 de 2.304 |  |
| Solo practicó crecer, con la regla de dormirse: 100 pasos después de la herida | 0,55 | 0,00 | 53 de 2.304 | 1.724 de 2.304 |
| Solo practicó crecer, con la regla de dormirse: 1.900 pasos después | 0,45 | 0,00 | 29 de 2.304 | 1.384 de 2.304 |
| Solo practicó crecer, con la regla de dormirse: paso 2.000 sin haberla tocado | 0,71 | 0,33 | 429 de 2.304 |  |
| Solo practicó crecer, sin dormirse: 100 pasos después de la herida | 0,55 | 0,00 | 46 de 2.304 | 1.722 de 2.304 |
| Solo practicó crecer, sin dormirse: 1.900 pasos después | 0,30 | 0,00 | 0 de 2.304 | 908 de 2.304 |
| Solo practicó crecer, sin dormirse: paso 2.000 sin haberla tocado | 0,45 | 0,00 | 1 de 2.304 |  |

- «Aún se reconoce»: se parece más a su forma que a cualquiera de las otras 35. Es una medida más blanda, añadida después de ver la primera red.
- Las dos redes tienen 51.000 vueltas y comparten las 5.000 primeras. La que «solo practicó crecer» empieza siempre de una célula y nadie la rompe.
- Lo que se pedía para dar por buena la regla de dormirse se escribió antes de medirla.

Programas y casos, en [`entrenamiento/sueno/`](../../entrenamiento/sueno/LEEME.md).

## Varias heridas seguidas

El examen es de una sola herida. Aquí son doce, una cada 200 pasos, a la red de la página, en 2.304 letras. Se mide cada vez que ha tenido sus 200 pasos para curarse:

| Heridas | Como las del examen | Se reconocen | Como un toque en la página | Se reconocen | Las del examen, sin dormirse | Las del examen, una cada 800 pasos |
|---|---|---|---|---|---|---|
| 0 | 0,91 | 2.303 | 0,91 | 2.303 | 0,91 | 0,91 |
| 1 | 0,80 | 2.156 | 0,87 | 2.282 | 0,79 | 0,80 |
| 2 | 0,73 | 2.070 | 0,84 | 2.243 | 0,71 | 0,73 |
| 3 | 0,67 | 1.987 | 0,81 | 2.200 | 0,64 | 0,67 |
| 5 | 0,56 | 1.728 | 0,76 | 2.159 | 0,51 | 0,56 |
| 8 | 0,42 | 1.245 | 0,70 | 2.082 | 0,37 | 0,42 |
| 12 | 0,29 | 715 | 0,62 | 1.968 | 0,26 | 0,29 |

- **Se acumulan.** Antes de medir escribimos que aguantar era no bajar de 0,60 de parecido y reconocerse 9 de cada 10. Con dos ya no se cumple: 2.070 de 2.304, y hacían falta 2.074. Con cinco, el parecido es 0,56: peor que una letra entera recién herida. Sin los tres signos más pequeños, que una herida así se lleva enteros, deja de cumplirse con cuatro.
- Un toque en la página borra un disco de unas cinco células de radio, más pequeño que la mayoría de los del examen, y así aguanta ocho. Arrastrando el dedo se borra más, y eso no se ha medido.
- No es por dormirse, porque sin la regla va peor. Tampoco le falta tiempo: con cuatro veces más entre una y otra sale lo mismo.
- Cada vez cura un poco peor. De lo que se lleva la primera vuelve un 82 %; de la duodécima, un 68 %. Y si no queda ninguna célula viva, no vuelve nada: tras la primera hay 117 en blanco, todas tildes o puntos, y tras la duodécima, 390.
- Las letras de «ercel» van peor que la media: tras cinco, 0,48, y con el toque de la página, 0,78.
- La página dice 87 y 32 de cada 100 tras tres y tras doce, donde aquí salen 86 y 31: son de otra pasada, con otro azar.

Programa y casos, en [`entrenamiento/sueno/seguidas/`](../../entrenamiento/sueno/seguidas/LEEME.md).

## El ensayo que decidió cómo entrenarla

Hasta la vuelta 30.000, antes de las letras de la marca y sin dormirse, hubo tres redes. Con las mismas 2.304 heridas:

| Practicó | 100 pasos después de la herida | 1.900 pasos después | Aún se reconoce | Paso 2.000, sin tocarla |
|---|---|---|---|---|
| solo crecer | 0,53 | 0,25 | 29,0 % | 0,34 |
| crecer y durar | 0,69 | 0,57 | 76,2 % | 0,80 |
| crecer, durar y rehacerse | 0,79 | 0,63 | 81,2 % | 0,73 |

«Durar» es seguir viviendo de una vuelta a la siguiente, sin empezar siempre de una célula. De la que hace las tres cosas sale la de ahora. Casos, en [`entrenamiento/examen/`](../../entrenamiento/examen/LEEME.md).

## Qué se quita y qué pasa

| Decisión | Qué se mide | Con | Sin | Unidad | Casos |
|---|---|---|---|---|---|
| Memoria larga: en vez de empezar siempre de una célula, sigue viviendo donde se quedó | parecido en el paso 2.000, sin tocarla | 0,80 | 0,34 | parecido (1 es idéntica) | 2.304 |
| Averías: en tres de cada diez prácticas, como mucho, se le borra un disco antes de seguir | parecido 100 pasos después de la herida. La herida lo deja en 0,60 | 0,79 | 0,69 | parecido (1 es idéntica) | 2.304 |
| Primero solo crecer, 5.000 vueltas. Después, las averías | parecido en el paso 60, sin herida | 0,82 | 0,12 | parecido (1 es idéntica) | 288 |

*Memoria larga: en vez de empezar siempre de una célula, sigue viviendo donde se quedó.* Medido en el ensayo de arriba, sin dormirse. La de la memoria larga no ha visto averías: solo cambia una cosa. La que además las vio se queda en 0,73.

*Averías: en tres de cada diez prácticas, como mucho, se le borra un disco antes de seguir.*

- Las dos con memoria larga: solo cambian las averías. Vuelven a su sitio 78 de cada 100 células arrancadas, frente a 46. La que solo practicó crecer repone 61, pero luego se deshace.
- Sin tocarla, en el paso 2.000 la que las vio se conserva peor, 0,73 frente a 0,80. Pero no se puede achacar a las averías: las dos repetidas desde cero, que también las vieron, se quedan en 0,80 y 0,84.

*Primero solo crecer, 5.000 vueltas. Después, las averías.* La que empezó con averías se paró en la vuelta 2.800 y se tiró; se compara con la otra en la 3.000. Es una sola tirada de cada una. La red anterior, con menos formas y sin el logotipo, sí arrancó con averías desde el principio, aunque más despacio.

## Otro examen, escrito aparte

`entrenamiento/comprueba.cpp` tiene la red y la regla de dormirse programadas otra vez, en C++ corriente, sin instrucciones vectoriales, y otras heridas: un círculo de 8 células de radio en el paso 200, en 288 letras por red. El parecido:

| Red | Doscientos pasos después | En el paso 3.000 |
|---|---|---|
| La de la página | 0,81 | 0,81 |
| La de la página, si no se duerme | 0,80 | 0,60 |
| La que solo practicó crecer y no se duerme | 0,50 | 0,30 |

Las salidas enteras, en `resultados/letras*.txt`.

## Lo que pasa al quitarle números

De sus 14.080 números, en «ercel» intervienen 8.832. Buscamos cuáles puede perder: se apagan unos cuantos, que es ponerlos a cero, y se mira si las cuatro letras siguen saliendo a los 100 pasos, 64 veces cada una, con un azar distinto del que se usó para buscarlos.

|  | Parecido | La peor letra | Se reconocen | En blanco |
|---|---|---|---|---|
| Con todos | 0,92 | 0,87 | 256 de 256 | 0 de 256 |
| Con 3.095 apagados a la vez, los que encontró la búsqueda | 0,81 | 0,68 | 256 de 256 | 0 de 256 |
| Con uno solo apagado, el 6.204 | 0,00 | 0,00 | 0 de 256 | 256 de 256 |

Es a los 100 pasos. Después baja un poco más antes de dormirse: a los 2.000, con los 3.095 apagados el parecido es 0,77 y la peor letra, 0,55; se siguen reconociendo todas. La red entera se queda en 0,92.

Si los 3.095 se eligen al azar, tantos en cada parte de la red como en la lista (lo que escucha, los sesgos, lo que cambia y los números propios de las cuatro letras), no escribe con ninguna de 64 listas, probadas con 16 veces cada letra: el parecido medio es 0,13. Y si se quitan los más pequeños, que es lo que se suele hacer, es 0,26 y se reconocen 38 de 256.

El número 6.204 es el sesgo de la neurona 60, que hace de umbral. Esa neurona escucha sobre todo la luz de su propia célula y se la quita: es un freno. El sesgo se suma a lo que le llega, y la calla hasta que la célula está casi encendida del todo. Sin él frena en cuanto la célula tiene un poco de luz: casi ninguna llega a verse, y las que se ven se apagan.

No es que ahí esté lo que la red sabe. Quitando la neurona entera ninguna letra queda en blanco, aunque salen peores. Con la e, la r, la c y la l el parecido es 0,63, por debajo del 0,74 que nos pusimos para decir que aún escribe. Con E, R, C y L sí llega: 0,79. Las dos redes entrenadas otra vez desde cero acabaron con uno parecido, en otra neurona, y sin la suya también llegan, pero no aprendieron las minúsculas y solo se han medido con las mayúsculas. Todo esto se midió después del examen, para entenderlo:

| Red | Letras | Neurona | Cuánto escucha la luz | Cuánto le cambia la luz | Sesgo | Sin el sesgo, en blanco | Sin la neurona, en blanco | Sin la neurona, se reconocen |
|---|---|---|---|---|---|---|---|---|
| La de la página | e, r, c y l | 60 | 1,12 | −0,88 | −0,89 | 256 de 256 | 0 de 256 | 206 de 256 |
| La de la página | E, R, C y L | 60 | 1,12 | −0,88 | −0,89 | 243 de 256 | 0 de 256 | 255 de 256 |
| Otra, desde cero | E, R, C y L | 93 | 1,04 | −0,85 | −0,94 | 245 de 256 | 0 de 256 | 253 de 256 |
| Otra más, desde cero | E, R, C y L | 49 | 0,68 | −0,23 | −0,98 | 256 de 256 | 0 de 256 | 248 de 256 |

Antes de medir escribimos que diríamos «sin este número no escribe nada» si, con las 36 formas, se quedaba en blanco 99 de cada 100 veces. No se cumplió: fueron 2.240 de 2.304, un 97 %. Por eso solo lo decimos de «ercel», y eso lo decidimos después de ver el resultado. Programas y medidas, en [`entrenamiento/poda/`](../../entrenamiento/poda/LEEME.md).

## Lo que pasa al mover ese número

El 6.204 vale −0,89. Aquí se le ponen otros valores y crecen las 36 formas, 32 veces cada una. El ancho del trazo se saca de lo lejos que quedan del borde sus células. A los 100 pasos:

| Vale | Células encendidas, por cada 100 de su forma | Ancho del trazo | Parecido | En blanco |
|---|---|---|---|---|
| −3,00 | 130 | 6,17 células | 0,73 | 0 de 1.152 |
| −2,00 | 123 | 5,99 células | 0,77 | 0 de 1.152 |
| −1,25 | 109 | 5,63 células | 0,87 | 0 de 1.152 |
| −0,89 | 100 | 5,37 células | 0,91 | 0 de 1.152 |
| −0,60 | 89 | 5,01 células | 0,84 | 0 de 1.152 |
| −0,50 | 82 | 4,74 células | 0,78 | 0 de 1.152 |
| −0,40 | 69 | 4,18 células | 0,65 | 0 de 1.152 |
| −0,30 | 12 |  | 0,12 | 116 de 1.152 |
| −0,20 | 0 |  | 0,00 | 846 de 1.152 |
| 0,00 | 0 |  | 0,00 | 1.110 de 1.152 |

- **Enciende más o menos células, en las 36.** Donde más se parecen, de media, es en su propio valor. Y el corte es brusco: de −0,36 a −0,29 pasan de más de la mitad a menos de la décima parte.
- **El trazo cambia de ancho, pero no solo eso.** Con −2 hay un 23 % más de células: el trazo es un 12 % más ancho y un 13 % más largo. Con −0,5, un 18 % menos, y es un 12 % más delgado. Antes de medir pedimos que pasara en las 36, y no se cumple: con −2 pasa en 34 y con −0,5, en 35. Además se deforma: ni engordando ni adelgazando su molde se parece tanto.
- **No es el único que lo hace.** De los otros 127 sesgos, 11 cambian el ancho al menos la mitad que él, y tres, los de las neuronas 100, 61 y 22, casi lo mismo o más. Lo que solo hace este es apagar la letra: subiéndolo se quedan en blanco 288 de 288, y con el peor de los otros, 46.
- En las dos redes entrenadas otra vez desde cero, su freno ensancha y adelgaza el trazo en 32 de 32 formas en una y en 15 en la otra.
- **La página cuenta otros 40, y no es lo mismo.** Cuenta los que encienden un 25 % más de células en la media de la e, la r, la c y la l. En 37 de ellos, con esa cantidad, alguna de las cuatro letras ya no se parece a la suya. Repetida la cuenta con otro motor y 32 veces por letra, salen 37 ([por qué no coinciden](../../entrenamiento/poda/freno/LEEME.md)).
- **La luz no cae de golpe.** Lo que cae es la cuenta de células encendidas, que son las que pasan de media luz. De −0,45 a −0,30 la luz media dentro de la e, la r, la c y la l baja de 0,49 a 0,34.
- La curva de la página es de los 100 pasos, y lo que llama grosor son células encendidas. Con −2 la letra sigue creciendo: a los 700, donde se para, son 139 por cada 100 y el parecido baja a 0,68.

Programas y medidas, en [`entrenamiento/poda/freno/`](../../entrenamiento/poda/freno/LEEME.md).

## El símbolo, en nueve placas

Cada placa nace de su célula y tiene sus 128 números y su parcela, que se le da hecha. 64 veces, con las reglas del examen: 100 pasos, una herida de 4 a 12 células de radio y 1.900 pasos más.

| Red | Recién crecido | Recién herido | 100 pasos después | 1.900 después | Acaban en 0,90 o más | Sin dormirse |
|---|---|---|---|---|---|---|
| La de la página | 0,93 | 0,80 | 0,90 | 0,90 | 42 de 64 | 53 de 64 |
| Solo practicó crecer | 0,96 | 0,83 | 0,79 | 0,79 | 2 de 64 | 0 de 64 |

Aquí dormirse resta: 42 en vez de 53. Sin el borde de fuera de las parcelas, el logotipo no sale ([`entrenamiento/placas/`](../../entrenamiento/placas/LEEME.md)).

## Dónde falla

- No se cura del todo. Tras la herida el parecido medio vuelve a 0,80, no al 0,91 de recién crecida, y solo 725 de 2.304 llegan a 0,90. Lo que no repone antes de dormirse se queda así.
- Cada herida deja cicatriz, y las cicatrices se suman.
  - Con heridas seguidas como la del examen, el parecido medio va de 0,91 a 0,80 tras una, 0,67 tras tres, 0,56 tras cinco y 0,29 tras doce.
  - Se reconocen 94, 87, 75 y 32 de cada 100.
  - En la obra, cuando la palabra ya no se parece a la recién escrita, se dice y se vuelve a sembrar.
- Que dure no lo ha aprendido ella: hace falta la regla de dormirse, escrita a mano. Sin la regla, a los 1.900 pasos de la herida baja a 0,65; sin tocarla, a 0,73. Y la regla sola no basta: con ella, la que solo practicó crecer acaba en 0,45: casi siempre se duerme, pero ya estropeada, y 313 de 2.304 veces aún se movía al final. Se intentó cuatro veces que aprendiera a durar sin la regla, y no salió.
- 119 heridas de 2.304 no dejaron ninguna célula a la vista y ninguna volvió a estar bien: como mucho, rebrotó un trozo. Todas en el acento, el punto y la tilde, que son más pequeños que la herida.
- El logotipo de una pieza nunca le sale perfecto: 0,76 recién crecido, y ninguna de las 64 veces llega a 0,90.
  - Por eso en la obra el símbolo son nueve placas, cada una con su célula: 0,93 y 64 de 64.
  - Al símbolo, dormirse le resta: tras una herida acaban casi idénticos 42 de 64; sin dormirse, 53.
- Lo que peor acaba es lo que cabe casi entero en una herida: acento 0,07, punto 0,08 y tilde 0,34.
  - Después, logotipo 0,75, c 0,78, r 0,79, ¿ 0,79, C 0,80, e 0,81.
- Una herida grande puede llevarse una pieza entera, y entonces a veces cierra el borde sin rehacerla. Con radio de 10 a 12 células el parecido vuelve a 0,73; con radio de 4 a 6, a 0,86.
