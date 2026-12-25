# La que dibuja, medida entera

<!-- Lo escribe herramientas/resultados.mjs. No editar a mano. -->

A medio dibujo adivina qué es el 55,1 % de las veces; buscando el más parecido entre un millón, el 29,2 %. Terminando dibujos gana a sketch-rnn, la red de Google, si las dos hacen 48 y eligen uno: unos revisores que solo dicen qué ven aciertan 81,6 de cada 100 de la nuestra y 70,7 de la suya. Con un solo intento empatan, 77 y 75,1. Quien dice que dibuja mejor que nuestras redes de antes son otras IA, no personas.

- [El examen](#el-examen)
- [Contra buscar el dibujo más parecido](#contra-buscar-el-dibujo-más-parecido)
- [Los dibujos que Google descartó](#los-dibujos-que-google-descartó)
- [Qué se quita y qué pasa](#qué-se-quita-y-qué-pasa)
- [Cuántos hace y con cuál se queda](#cuántos-hace-y-con-cuál-se-queda)
- [¿Dibuja mejor que las dos de antes?](#dibuja-mejor-que-las-dos-de-antes)
  - [La de ahora contra la segunda](#la-de-ahora-contra-la-segunda)
  - [La segunda contra la primera](#la-segunda-contra-la-primera)
- [Contra sketch-rnn, la red de Google](#contra-sketch-rnn-la-red-de-google)
  - [Que se reconozca lo que terminan](#que-se-reconozca-lo-que-terminan)
  - [Cuál prefieren](#cuál-prefieren)
  - [Con la red anterior](#con-la-red-anterior)
- [Dónde falla](#dónde-falla)

Las cuatro, en corto, en [Resultados](../RESULTADOS.md).

![Aciertos según lo visto](../figuras/adivina.svg)

## El examen

**¿Adivina qué es antes de que acabes de dibujarlo?** 25.600 dibujos que nunca ha visto, 100 de cada una de las 256 cosas. Mide adivinar qué es, no terminarlo. Son dibujos que el juego de Google ya había dado por buenos. Usa los mismos números de 6 bits y el mismo motor que la página.

| Lo que ha visto | Acierta a la primera (%) | Entre sus tres primeras (%) |
|---|---|---|
| con el 15 % del dibujo | 20,2 | 37,9 |
| con el 25 % del dibujo | 31,5 | 53,0 |
| con el 50 % del dibujo | 55,9 | 77,7 |
| con el 75 % del dibujo | 76,2 | 91,5 |
| con el 100 % del dibujo | 82,9 | 94,9 |

## Contra buscar el dibujo más parecido

El rival: buscar, entre un millón de dibujos guardados, los que más se parecen a lo que lleva dibujado.

- 5.120 dibujos del examen por fila. 4.000 dibujos de cada cosa, de los mismos con los que entrenó la red, como fotos de 28x28 puntos.
- La búsqueda se queda con lo mejor que sale votando entre los 20 o los 50 más parecidos; fiarse solo del más parecido da menos. Es una búsqueda sencilla, no la mejor posible.
- La red no guarda ningún dibujo: ocupa 3,4 MB.

| Lo que ha visto | La red (%) | Buscar el más parecido (%) |
|---|---|---|
| con el 15 % del dibujo | 20,4 | 6,9 |
| con el 25 % del dibujo | 32,2 | 13,2 |
| con el 50 % del dibujo | 55,1 | 29,2 |
| con el 75 % del dibujo | 76,2 | 42,5 |
| con el 100 % del dibujo | 82,1 | 48,8 |

## Los dibujos que Google descartó

El examen solo usa dibujos que el juego de Google reconoció cuando se hicieron. Los que no reconoció (7 de cada 100) se quitaron antes de entrenar. Con esos acierta mucho menos. 5.120 dibujos por fila.

| Lo que ha visto | Acierta a la primera (%) | Entre tres (%) |
|---|---|---|
| con el 15 % del dibujo | 7,4 | 15,3 |
| con el 25 % del dibujo | 11,2 | 22,3 |
| con el 50 % del dibujo | 19,8 | 36,9 |
| con el 75 % del dibujo | 26,6 | 43,3 |
| con el 100 % del dibujo | 28,1 | 44,9 |

## Qué se quita y qué pasa

| Decisión | Qué se mide | Con | Sin | Unidad | Casos |
|---|---|---|---|---|---|
| Memoria | dibujos terminados por segundo en un solo hilo | 144,0 | 3,9 | dibujos por segundo | mediana de cinco tandas alternadas |
| Que haga varios, se ponga nota y enseñe uno | dibujos que reconoce un juez distinto: otra red, entrenada aparte, que solo ve la foto del dibujo acabado | 92,7 | 86,5 | % de dibujos que reconoce otra IA | 1.024 |
| La segunda red, entera, contra la primera | dibujos con al menos 1,5 de 3 en una prueba a ciegas: la segunda red, entera, contra la primera, entera, con los mismos comienzos, mezcladas y sin decir cuál es cuál | 93 | 40 | % de dibujos que no salen flojos | 128 |
| Practicar con premio | al primer intento, con los mismos comienzos: la red de ahora contra la misma red antes de esta práctica | 86,5 | 64,6 | % de dibujos que reconoce otra IA | 1.024 |
| Un programa de entrenamiento propio en C++, con las derivadas escritas a mano para esta red y este procesador | la misma red (la primera, de 2,6 millones de números), con los mismos lotes de dibujos y en la misma máquina, contra la versión más rápida que conseguimos en PyTorch | 2.046 | 813 | dibujos leídos por segundo |  |

*Memoria.* Tu trazo se lee una sola vez y todos los dibujos salen de esa lectura; cada uno recuerda lo suyo y solo calcula el punto nuevo.

- El procesador hace en los dos casos parecidas multiplicaciones por segundo; sin la memoria, cada dibujo necesita muchas más. Los dibujos salen idénticos, bit a bit: la memoria no cambia lo que dibuja, solo lo que cuesta.
- Medido con la segunda red, en un núcleo de servidor a 2,1 GHz y con el mismo motor que usa la página, 24 dibujos a la vez.

*Que haga varios, se ponga nota y enseñe uno.* Empieza varios dibujos a la vez, a medias abandona los que prometen menos y sigue por varios caminos los que prometen más. A los ocho con mejor nota los vuelve a mirar enteros, sin decirse qué quería dibujar, y baja la nota a los que ni ella reconoce.

- Se le da el primer cuarto de cada uno de 1.024 dibujos que no ha visto, cuatro de cada cosa, y se le dice qué tiene que ser. «Sin» es enseñar el primer intento.
- Son comienzos nuevos, que no se habían usado en ninguna prueba: se apartaron, con las reglas, antes de la última práctica.
- Con cuatro intentos ya se entienden tantos como con 48.
- Los mismos dibujos, terminados por las personas que los empezaron, los reconoce 79,8 de cada 100 veces. Que la red saque más no quiere decir que dibuje mejor: elige los más típicos.
- El juez no ha entrenado la red.
- Con la red anterior, estos mismos comienzos daban 64,6 al primer intento y 84,6 con 48.
- La página empieza 48 dibujos de su idea favorita en un ordenador con seis núcleos o más, y 32 en los demás y en los móviles.

*La segunda red, entera, contra la primera.* Enseñarle qué es un buen dibujo. Revisores de IA, no personas, pusieron nota a 39.552 dibujos, en cuatro tandas. Otra red aprendió a puntuar como ellos: con las dos primeras tandas puntuó los 20,2 millones de aprender, y con las demás, 1.252.361 finales de la propia red, que practicó con los mejores.

- Aquí no se ha quitado una sola cosa: «con» es la segunda red, la de antes de practicar con premio, y «sin», la primera. Cambian a la vez las notas y la práctica, el tamaño (4,4 millones de números, antes 2,6), el tiempo (207 minutos, antes 78), los intentos y la forma de elegir, y no sabemos cuánto pone cada cosa.
- Son 32 comienzos de cosas muy corrientes, 16 de personas y 16 hechos para la prueba, que eligió y cifró quien no la entrenó (uno de ellos había salido también, al azar, en una prueba de quien sí la entrenó). Se terminan cuatro veces cada uno.
- Las condiciones para darla por mejor se escribieron antes de que la red existiera.
- Tres revisores de IA ponen la nota: de 1,23 a 2,46 de media. Con los dos finales lado a lado, eligen el de la segunda 359 veces de 384.
- En otra prueba a ciegas, de quien la entrenó, con 256 comienzos de personas y 161 cosas distintas, la mejora es menor: 443 de 512, y los que salen flojos bajan del 57 al 16 %.
- Lo que no mejora es que se reconozcan: el juez que solo ve la foto pasa de 90,6 a 92,2 de cada 100, que con 128 dibujos es un empate.
- Lo que peor le salía eran las bicicletas: lo arregla la práctica con premio.
- Son revisores de IA, como los que la guiaron: no hemos medido si a las personas les gusta más.

*Practicar con premio.* Termina 16 veces cada comienzo, sin elegir, y otras redes premian los 16: una que aprendió qué gusta a los revisores, otra que mira la foto y dice qué es, y una copia de ella misma que lo adivina a ciegas. Aprende a repetir lo que supera la media de los 16 y a evitar lo que no llega. Un freno impide que cambie demasiado de golpe. En las tres últimas tandas, si quien empezó el dibujo lo acabó mejor que esa media, aprende también de su final.

- Las cinco condiciones para cambiar de red se escribieron antes de entrenar, y los comienzos se apartaron a la vez.
- El juez que examina no es la red que da el premio, aunque las dos aprendieron de la misma colección de dibujos.
- A ciegas, revisores de IA eligen la nueva 437 veces de 508 al primer intento y 385 de 505 entre 48. Con 48, el juez pasa de 84,6 a 92,7.
- Ocho revisores que solo dicen qué ven, a ciegas y en 94 cosas, reconocen al primer intento 76 de cada 100 de la nueva y 48 de la anterior.
- Practicó 2 h 29 min más: 180.000 comienzos y 2,8 millones de finales suyos.
- Por el camino encontró dos trucos: una caja vacía en medio de la bicicleta le daba buena nota y, después, tres manillares. Se arregló puntuando 1.024 bicicletas con esos trucos dentro. En total, para esta práctica pusieron nota a 5.696 dibujos más: 45.248 con los de antes.
- De 40 bicicletas, el juez reconoce ahora 36 al primer intento, antes 17; de 40 coches, 39, antes 28; de 40 dragones, 30, antes 3.
- Lo que empeora: dibuja menos variado. La diferencia media entre 16 intentos del mismo comienzo baja de 0,47 a 0,36, y entre 16 dibujos de personas, que no parten del mismo comienzo, es 0,61. Y 13 de las 256 cosas pierden un dibujo de cuatro.
- Son revisores de IA, como los que la guiaron: no hemos medido si a las personas les gusta más.

*Un programa de entrenamiento propio en C++, con las derivadas escritas a mano para esta red y este procesador.*

- Mediana de tres vueltas alternas, de uno en uno, en una máquina virtual compartida y con los mismos 19.707 dibujos: el programa propio, entre 1.765 y 2.283; PyTorch, entre 709 y 915.
- A PyTorch le dimos todo lo que encontramos: cuatro procesos, torch.compile, bf16 y páginas grandes. Con su atención de serie, scaled_dot_product_attention, iba más despacio (506).
- El primer entrenador que escribimos en PyTorch, el que abandonamos, daba 482. Al principio el nuestro salía 5,5 veces más rápido: a PyTorch le faltaba ajuste.
- Las derivadas de los dos programas no son idénticas: se separan un 2 % de mediana.

## Cuántos hace y con cuál se queda

| Intentos | Se reconocen, de cada 100 |
|---|---|
| 1 | 86,5 |
| 4 | 92,7 |
| 16 | 92,4 |
| 32 | 91,8 |
| 48 | 92,7 |
| 64 | 92,2 |
| 48, eligiendo solo por la nota | 89,9 |
| los de las personas | 79,8 |

- El juez es otra red, de 1.618.016 números, entrenada aparte. Solo ve la foto del dibujo acabado, y acierta el 79,8 % de 25.600 dibujos de personas.
- De cuatro intentos en adelante, este juez ya no ve ninguna mejora. La página sigue haciendo 32 o 48.
- El juez encontró un fallo nuestro en la red anterior: eligiendo solo por la nota que se pone ella, algunos dibujos quedaban bonitos y no se entendían. Desde entonces los vuelve a mirar. Con la red de ahora, eso sube de 89,9 a 92,7 de cada 100.

## ¿Dibuja mejor que las dos de antes?

Mejor que la segunda, sí, según el juez de fotos y según revisores de IA. Con la primera no se ha comparado. A la segunda sí se la midió con ella: los revisores la prefieren, pero el juez de fotos las reconoce casi igual, un empate. Los revisores son del mismo tipo que los que la guiaron: ninguna persona ha votado.

### La de ahora contra la segunda

Es la misma red antes y después de practicar con premio, con 1.024 comienzos que ninguna había visto. Los revisores votaron en 256 de ellos, uno por cosa, dos veces en cada caso. Entre paréntesis, el margen del 95 %:

|  | La segunda | La de ahora | Diferencia |
|---|---|---|---|
| Con un intento, se reconocen de cada 100 | 64,6 | 86,5 | +22 (18,7 a 25,3) |
| Con un intento, votos de los revisores | 71 | 437 | 86 % (81,9 a 89,8) para la de ahora |
| Eligiendo entre 48, se reconocen de cada 100 | 84,6 | 92,7 | +8,1 (5,9 a 10,4) |
| Eligiendo entre 48, votos de los revisores | 120 | 385 | 76,2 % (71,1 a 81,1) para la de ahora |

- Dibuja menos variado: la distancia media entre 16 finales del mismo comienzo baja de 0,47 a 0,36. Partiendo de comienzos distintos de la misma cosa, sus dibujos se distinguen 0,52; los de la anterior, 0,59, y los de personas, 0,61.
- Con un intento, 143 de las 256 cosas suben y 13 bajan.
- Las cinco condiciones para cambiar de red, escritas antes, los votos y los dibujos, en [`resultados/primer-intento/`](../../resultados/primer-intento/LEEME.md).

### La segunda contra la primera

La segunda es la que aprendió de las notas de los revisores y practicó sin premio. Son dos pruebas a ciegas con comienzos distintos.

|  | 32 comienzos cifrados, de cosas muy corrientes | 256 comienzos de personas, de 161 cosas |
|---|---|---|
| Quién la preparó | otra sesión, que no la entrenó | quien la entrenó, con la red ya cerrada |
| Eligen la segunda, lado a lado | 359 de 384 | 443 de 512 |
| Dibujos flojos (nota media por debajo de 1,5) | del 60 al 7 % | del 57 al 16 % |
| Nota media, de 0 a 3 | de 1,23 a 2,46 | de 1,34 a 2,15 |

Las condiciones, los votos y lo que esta prueba no demuestra, en [`resultados/a-ciegas/`](../../resultados/a-ciegas/RESULTADO.md).

## Contra sketch-rnn, la red de Google

- Es la red pública de referencia para terminar dibujos (Ha y Eck, 2017).
- Google publicó una por cosa: las 94 que hay en común suman 234.492.202 números. 40 son grandes, de 4,3 millones, y 54, pequeñas, de 1,1. La nuestra es una sola para 256 cosas, con 4.427.020.
- A las dos se les dan los mismos 752 comienzos de personas, la primera cuarta parte del trazo, y se les dice qué cosa es. El juez de fotos los mira todos. Los revisores que dicen qué ven, los 752 con un intento y 376 entre 48.

**Eligiendo entre 48 gana la nuestra, se mida como se mida. Con un intento, empatan:** el juez de fotos y los votos la dan por mejor, pero cuando los revisores tienen que decir qué ven, las reconocen casi igual.

### Que se reconozca lo que terminan

De cada 100, con el margen del 95 % de la diferencia:

|  | La nuestra | sketch-rnn | Diferencia | Gana |
|---|---|---|---|---|
| Un intento, según revisores que dicen qué ven | 77,0 | 75,1 | +1,9 (-2,4 a 6,1) | empate |
| Un intento, según el juez de fotos | 84,2 | 76,5 | +7,7 (2,8 a 12,8) | la nuestra |
| Entre 48 las dos, según revisores que dicen qué ven | 81,6 | 70,7 | +10,9 (4,8 a 17) | la nuestra |
| Entre 48 las dos, según el juez de fotos | 93,0 | 74,5 | +18,5 (14,1 a 23) | la nuestra |
| Entre 48 la nuestra, la suya en su mejor modo, según el juez | 93,0 | 76,5 | +16,5 (11,6 a 21,5) | la nuestra |

El juez de fotos aprendió de la misma colección de dibujos que el que daba parte del premio. A la nuestra le reconoce más dibujos que los revisores: +7,2 (2,4 a 12,2) de cada 100. Pero también a la anterior, que no practicó con él, +9 (3,7 a 14,6), y a las personas, +7,7 (1,3 a 14,1). Por eso, con un intento, vale lo que dicen los revisores. Los encargos y las respuestas, en [`nombres-a-ciegas/`](../../resultados/primer-intento/nombres-a-ciegas/LEEME.md).

### Cuál prefieren

Tres revisores de IA, a ciegas, con los dos finales lado a lado. Son 94 parejas con un intento, 188 entre 48 y 94 en el mejor modo de la suya:

|  | Votos a la nuestra | A sketch-rnn | Parte de la nuestra | Gana |
|---|---|---|---|---|
| Un intento | 179 | 103 | 63,5 % (53,9 a 72,7) | la nuestra |
| Eligiendo entre 48, las dos | 491 | 73 | 87,1 % (81,9 a 91,8) | la nuestra |
| La nuestra entre 48, la suya en su mejor modo | 211 | 71 | 74,8 % (66,3 a 82,6) | la nuestra |

Con nota de 0 a 3, a ciegas:

|  | Con un intento | Eligiendo entre 48 |
|---|---|---|
| La nuestra | 2,05 | 2,42 |
| La suya | 1,50 | 1,30 |
| La persona que lo empezó | 1,35 |  |

Estos revisores son del mismo tipo que los que pusieron las notas con las que practicó: puede que premien lo que ella aprendió a hacer.

### Con la red anterior

- Con un intento ganaba la de Google, 77,3 a 55,3. Con 48 ganaba la nuestra, 80,3 a 74,5, por saber elegir.
- Si nuestra red elegía entre los 48 dibujos de Google, se reconocían 90,2 de cada 100. Con la de ahora no se ha medido.
- Son otros 752 comienzos. Todo, en [`resultados/sketch-rnn/`](../../resultados/sketch-rnn/LEEME.md).

## Dónde falla

- Con el dibujo entero falla 17 de cada 100.
- Lo que peor reconoce, con el dibujo entero: oso (24 de 100), patata (36 de 100), violín (36 de 100). Lo confunde con cosas que se dibujan casi igual.
