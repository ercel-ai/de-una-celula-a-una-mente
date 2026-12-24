# La que dibuja, medida entera

<!-- Lo escribe herramientas/resultados.mjs. No editar a mano. -->

A medio dibujo adivina qué es el 54,9 % de las veces; buscando el más parecido entre un millón, el 29,2 %. Terminando dibujos gana a sketch-rnn, la red de Google, si las dos hacen 48 y eligen uno: se reconocen 80,3 de cada 100, y de la otra, 74,5. Con un solo intento gana la de Google, que dibuja mejor; la nuestra gana por saber elegir. Quien dice que dibuja mejor que nuestra primera red son otras IA, no personas.

- [El examen](#el-examen)
- [Contra buscar el dibujo más parecido](#contra-buscar-el-dibujo-más-parecido)
- [Los dibujos que Google descartó](#los-dibujos-que-google-descartó)
- [Qué se quita y qué pasa](#qué-se-quita-y-qué-pasa)
- [Cuántos hace y con cuál se queda](#cuántos-hace-y-con-cuál-se-queda)
- [¿Dibuja mejor que la primera?](#dibuja-mejor-que-la-primera)
- [Contra sketch-rnn, la red de Google](#contra-sketch-rnn-la-red-de-google)
  - [Quién dibuja y quién elige](#quién-dibuja-y-quién-elige)
- [Dónde falla](#dónde-falla)

Las cuatro, en corto, en [Resultados](../RESULTADOS.md).

![Aciertos según lo visto](../figuras/adivina.svg)

## El examen

**¿Adivina qué es antes de que acabes de dibujarlo?** 25.600 dibujos que nunca ha visto, 100 de cada una de las 256 cosas. Mide adivinar qué es, no terminarlo. Son dibujos que el juego de Google ya había dado por buenos. Usa los mismos números de 6 bits y el mismo motor que la página.

| Lo que ha visto | Acierta a la primera (%) | Entre sus tres primeras (%) |
|---|---|---|
| con el 15 % del dibujo | 20,0 | 37,8 |
| con el 25 % del dibujo | 31,2 | 53,0 |
| con el 50 % del dibujo | 55,7 | 77,5 |
| con el 75 % del dibujo | 75,8 | 91,3 |
| con el 100 % del dibujo | 82,2 | 94,7 |

## Contra buscar el dibujo más parecido

El rival: buscar, entre un millón de dibujos guardados, los que más se parecen a lo que lleva dibujado.

- 5.120 dibujos del examen por fila. 4.000 dibujos de cada cosa, de los mismos con los que entrenó la red, como fotos de 28x28 puntos.
- La búsqueda se queda con lo mejor que sale votando entre los 20 o los 50 más parecidos; fiarse solo del más parecido da menos. Es una búsqueda sencilla, no la mejor posible.
- La red no guarda ningún dibujo: ocupa 3,4 MB.

| Lo que ha visto | La red (%) | Buscar el más parecido (%) |
|---|---|---|
| con el 15 % del dibujo | 19,9 | 6,9 |
| con el 25 % del dibujo | 31,7 | 13,2 |
| con el 50 % del dibujo | 54,9 | 29,2 |
| con el 75 % del dibujo | 75,8 | 42,5 |
| con el 100 % del dibujo | 81,9 | 48,8 |

## Los dibujos que Google descartó

El examen solo usa dibujos que el juego de Google reconoció cuando se hicieron. Los que no reconoció (7 de cada 100) se quitaron antes de entrenar. Con esos acierta mucho menos. 5.120 dibujos por fila.

| Lo que ha visto | Acierta a la primera (%) | Entre tres (%) |
|---|---|---|
| con el 15 % del dibujo | 7,5 | 15,3 |
| con el 25 % del dibujo | 11,2 | 22,5 |
| con el 50 % del dibujo | 20,0 | 36,3 |
| con el 75 % del dibujo | 26,4 | 43,5 |
| con el 100 % del dibujo | 27,8 | 44,2 |

## Qué se quita y qué pasa

| Decisión | Qué se mide | Con | Sin | Unidad | Casos |
|---|---|---|---|---|---|
| Memoria | dibujos terminados por segundo en un solo hilo | 144,0 | 3,9 | dibujos por segundo | mediana de cinco tandas alternadas |
| Que haga varios, se ponga nota y enseñe uno | dibujos que reconoce un juez distinto: otra red, entrenada aparte, que solo ve la foto del dibujo acabado | 82,1 | 64,7 | % de dibujos que reconoce otra IA | 1.024 |
| La red de ahora, entera, contra la primera | dibujos con al menos 1,5 de 3 en una prueba a ciegas: la red de ahora, entera, contra la primera, entera, con los mismos comienzos, mezcladas y sin decir cuál es cuál | 93 | 40 | % de dibujos que no salen flojos | 128 |
| Un programa de entrenamiento propio en C++, con las derivadas escritas a mano para esta red y este procesador | la misma red (la primera, de 2,6 millones de números), con los mismos lotes de dibujos y en la misma máquina, contra la versión más rápida que conseguimos en PyTorch | 2.046 | 813 | dibujos leídos por segundo |  |

*Memoria.* Tu trazo se lee una sola vez y todos los dibujos salen de esa lectura; cada uno recuerda lo suyo y solo calcula el punto nuevo.

- El procesador hace en los dos casos parecidas multiplicaciones por segundo; sin la memoria, cada dibujo necesita muchas más. Los dibujos salen idénticos, bit a bit: la memoria no cambia lo que dibuja, solo lo que cuesta.
- Medido en un núcleo de servidor a 2,1 GHz con el mismo motor que usa la página, 24 dibujos a la vez.

*Que haga varios, se ponga nota y enseñe uno.* Empieza varios dibujos a la vez, a medias abandona los que prometen menos y sigue por varios caminos los que prometen más. A los ocho con mejor nota los vuelve a mirar enteros, sin decirse qué quería dibujar, y baja la nota a los que ni ella reconoce.

- Se le da el primer cuarto de cada uno de 1.024 dibujos que no ha visto, cuatro de cada cosa, y se le dice qué tiene que ser. «Sin» es enseñar el primer intento.
- Lo que sube es hacer varios y elegir uno. Eligiendo solo por la nota ya pasa de 64,7 a 75,1, pero la regla sencilla de la primera sube más: con esta misma red, haciendo 32 y quedándose con el que mejor reconoce, el juez reconoce 89,6 de cada 100. Se midió después de cerrar la regla.
- Lo que mejora con la regla nueva es lo que dicen los revisores, y eso se midió con otros dibujos, los de los 32 comienzos de la prueba a ciegas: la prefieren 309 veces de 380. Ahí el juez reconoce casi lo mismo con las dos reglas, 90,6 y 92,2.
- Los 1.024 dibujos, terminados por las personas que los empezaron, el juez los reconoce 80,1 de cada 100 veces. Que la red saque más no quiere decir que dibuje mejor: elige los más típicos.
- El juez no ha entrenado la red, pero por él se cambió la regla, que antes elegía solo por la nota. Se vio en estos mismos 1.024 dibujos, así que el 82,1 no es independiente.
- La página empieza 48 dibujos de su idea favorita en un ordenador con seis núcleos o más, y 32 en los demás y en los móviles.

*La red de ahora, entera, contra la primera.* Enseñarle qué es un buen dibujo. Revisores de IA, no personas, pusieron nota a 39.552 dibujos, en cuatro tandas. Otra red aprendió a puntuar como ellos: con las dos primeras tandas puntuó los 20,2 millones de aprender, y con las demás, 1.252.361 finales de la propia red, que practicó con los mejores.

- Aquí no se ha quitado una sola cosa: «con» es la red de ahora y «sin», la primera. Cambian a la vez las notas y la práctica, el tamaño (4,4 millones de números, antes 2,6), el tiempo (207 minutos, antes 78), los intentos y la forma de elegir, y no sabemos cuánto pone cada cosa.
- Son 32 comienzos de cosas muy corrientes, 16 de personas y 16 hechos para la prueba, que eligió y cifró quien no la entrenó (uno de ellos había salido también, al azar, en una prueba de quien sí la entrenó). Se terminan cuatro veces cada uno.
- Las condiciones para darla por mejor se escribieron antes de que la red existiera.
- Tres revisores de IA ponen la nota: de 1,23 a 2,46 de media. Con los dos finales lado a lado, eligen el de ahora 359 veces de 384.
- En otra prueba a ciegas, de quien la entrenó, con 256 comienzos de personas y 161 cosas distintas, la mejora es menor: 443 de 512, y los que salen flojos bajan del 57 al 16 %.
- Lo que no mejora es que se reconozcan: el juez que solo ve la foto pasa de 90,6 a 92,2 de cada 100, que con 128 dibujos es un empate.
- Lo que peor le sale son las bicicletas.
- Son revisores de IA, como los que la guiaron: no hemos medido si a las personas les gusta más.

*Un programa de entrenamiento propio en C++, con las derivadas escritas a mano para esta red y este procesador.*

- Mediana de tres vueltas alternas, de uno en uno, en una máquina virtual compartida y con los mismos 19.707 dibujos: el programa propio, entre 1.765 y 2.283; PyTorch, entre 709 y 915.
- A PyTorch le dimos todo lo que encontramos: cuatro procesos, torch.compile, bf16 y páginas grandes. Con su atención de serie, scaled_dot_product_attention, iba más despacio (506).
- El primer entrenador que escribimos en PyTorch, el que abandonamos, daba 482. Al principio el nuestro salía 5,5 veces más rápido: a PyTorch le faltaba ajuste.
- Las derivadas de los dos programas no son idénticas: se separan un 2 % de mediana.

## Cuántos hace y con cuál se queda

| Intentos | Eligiendo como la página: con su nota (%) | Quedándose con el que mejor reconoce al releer (%) |
|---|---|---|
| 1 | 64,7 | 61,1 |
| 4 | 79,5 | 79,0 |
| 16 | 79,7 | 87,2 |
| 32 | 82,0 | 89,6 |
| 48 | 82,1 |  |
| 64 | 84,1 | 90,7 |
| los de las personas | 80,1 |  |

- El juez es otra red, de 1.618.016 números, entrenada aparte. Solo ve la foto del dibujo acabado, y acierta el 79,8 % de 25.600 dibujos de personas.
- El juez encontró un fallo nuestro: eligiendo solo por la nota que se pone ella, algunos dibujos quedaban bonitos y no se entendían. Ahora también los vuelve a mirar: de 75,1 a 82,1 de cada 100.
- Con un solo intento no hay nada que elegir: ahí las dos columnas solo se diferencian en el azar.

## ¿Dibuja mejor que la primera?

Según revisores de IA, sí. Son dos pruebas a ciegas con comienzos distintos.

|  | 32 comienzos cifrados, de cosas muy corrientes | 256 comienzos de personas, de 161 cosas |
|---|---|---|
| Quién la preparó | otra sesión, que no la entrenó | quien la entrenó, con la red ya cerrada |
| Eligen la de ahora, lado a lado | 359 de 384 | 443 de 512 |
| Dibujos flojos (nota media por debajo de 1,5) | del 60 al 7 % | del 57 al 16 % |
| Nota media, de 0 a 3 | de 1,23 a 2,46 | de 1,34 a 2,15 |

Los revisores son IA, como los que la guiaron. Las condiciones, los votos y lo que esta prueba no demuestra, en [`resultados/a-ciegas/`](../../resultados/a-ciegas/RESULTADO.md).

## Contra sketch-rnn, la red de Google

- Es la red pública de referencia para terminar dibujos (Ha y Eck, 2017).
- Google publicó una por cosa: las 94 que hay en común suman 234.492.202 números. La nuestra es una sola para 256 cosas, con 4.427.020.
- A las dos se les dan los mismos 752 comienzos de personas, la primera cuarta parte del trazo, y se les dice qué cosa es.

Cuántos dibujos acabados reconoce el juez de fotos, de cada 100, con el margen del 95 % de la diferencia:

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

Con nota de 0 a 3, a ciegas:

|  | Con un intento | Eligiendo entre 48 |
|---|---|---|
| La nuestra | 1,40 | 1,98 |
| La suya | 1,64 | 1,52 |
| La persona que lo empezó | 1,53 |  |

Un 32 % de las notas de los que enseña la nuestra son flojas, un 0 o un 1.

- De las 94 redes suyas, 40 son grandes, de 4,3 millones de números, y 54 pequeñas, de 1,1.
- Donde es de las grandes, eligiendo las dos entre 48 se reconocen 82,8 de la nuestra y 79,7 de la suya: 3,1 más, de -3,8 a 9,7, que ya es un empate.
- Las reglas se escribieron antes de medir, y los ajustes de sketch-rnn se buscaron a su favor, con el mismo juez que decide.

### Quién dibuja y quién elige

Medido después, porque lo pidió quien revisó la prueba. Los 48 finales de cada red, elegidos de varias maneras; cuántos se reconocen, de cada 100:

| Quién elige, entre 48 | Dibuja la nuestra | Dibuja sketch-rnn |
|---|---|---|
| Nadie: uno cualquiera | 55,3 | 73,9 |
| La probabilidad que daba a cada punto, como sketch-rnn | 55,2 | 74,5 |
| La nota que pone la nuestra | 69,0 | 86,4 |
| La nota de la nuestra y si lo reconoce, como la página | 81,0 | 90,2 |
| La nuestra, solo por si lo reconoce | 87,8 | 91,2 |

- Trazo a trazo dibujan mejor las suyas: cada una aprendió una sola cosa. La nuestra gana al elegir. Solo con la nota no le bastaría: 69, y la de Google, 74,5. Lo que la pone por delante es volver a mirar los dibujos y ver si los reconoce.
- Aquí la nuestra acaba sus 48 dibujos; en la página abandona a medias los que prometen menos, y por eso son 81 y no 80,3. Y sketch-rnn dibuja los 48 con más azar que su intento suelto: por eso uno cualquiera da 73,9 y no 77,3.
- Con los dibujos de Google elegidos por la nuestra se reconocen 9,8 más de cada 100 (de 5,1 a 14,8) que en la página, donde son 80,3.
- La cuenta de probabilidad es, en cada red, la que mejor le va de las tres que se probaron.
- Lo dice solo el juez de fotos. Estos dibujos no los han visto los revisores.

Todo lo que puede inclinar la balanza a un lado o a otro, y los dibujos, en [`resultados/sketch-rnn/`](../../resultados/sketch-rnn/LEEME.md).

## Dónde falla

- Con el dibujo entero falla 18 de cada 100.
- Lo que peor reconoce, con el dibujo entero: oso (32 de 100), jersey (33 de 100), violín (36 de 100). Lo confunde con cosas que se dibujan casi igual.
