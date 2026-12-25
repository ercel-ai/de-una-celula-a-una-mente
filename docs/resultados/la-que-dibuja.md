# La que dibuja, medida entera

<!-- Lo escribe herramientas/resultados.mjs. No editar a mano. -->

A medio dibujo adivina qué es el 55 % de las veces; buscando el más parecido entre un millón, el 29,2 %. Terminando dibujos gana a sketch-rnn, la red de Google, si las dos hacen 48 y eligen uno: unos revisores que solo dicen qué ven aciertan 84,6 de cada 100 de la nuestra y 70,5 de la suya. Con un solo intento empatan, 79,1 y 75,3. Gana por elegir mejor. Los revisores son otras IA, no personas.

- [El examen](#el-examen)
- [Contra buscar el dibujo más parecido](#contra-buscar-el-dibujo-más-parecido)
- [Los dibujos que Google descartó](#los-dibujos-que-google-descartó)
- [Contra nuestras redes de antes](#contra-nuestras-redes-de-antes)
  - [Las tres últimas, en la misma prueba](#las-tres-últimas-en-la-misma-prueba)
  - [De dónde viene](#de-dónde-viene)
- [Contra sketch-rnn, la red de Google](#contra-sketch-rnn-la-red-de-google)
  - [Que se reconozca lo que terminan](#que-se-reconozca-lo-que-terminan)
  - [Cuál prefieren](#cuál-prefieren)
  - [Con nuestras redes de antes](#con-nuestras-redes-de-antes)
- [Cuántos hace y con cuál se queda](#cuántos-hace-y-con-cuál-se-queda)
- [Qué se quita y qué pasa](#qué-se-quita-y-qué-pasa)
- [Dónde falla](#dónde-falla)

Las cuatro, en corto, en [Resultados](../RESULTADOS.md).

![Aciertos según lo visto](../figuras/adivina.svg)

## El examen

**¿Adivina qué es antes de que acabes de dibujarlo?** 25.600 dibujos que nunca ha visto, 100 de cada una de las 256 cosas. Mide adivinar qué es, no terminarlo. Son dibujos que el juego de Google ya había dado por buenos. Usa los mismos números de 6 bits y el mismo motor que la página.

| Lo que ha visto | Acierta a la primera (%) | Entre sus tres primeras (%) |
|---|---|---|
| con el 15 % del dibujo | 20,0 | 37,8 |
| con el 25 % del dibujo | 31,7 | 53,0 |
| con el 50 % del dibujo | 55,8 | 77,4 |
| con el 75 % del dibujo | 75,8 | 91,3 |
| con el 100 % del dibujo | 82,1 | 94,7 |

## Contra buscar el dibujo más parecido

El rival: buscar, entre un millón de dibujos guardados, los que más se parecen a lo que lleva dibujado.

- 5.120 dibujos del examen por fila. 4.000 dibujos de cada cosa, de los mismos con los que entrenó la red, como fotos de 28x28 puntos.
- La búsqueda se queda con lo mejor que sale votando entre los 20 o los 50 más parecidos; fiarse solo del más parecido da menos. Es una búsqueda sencilla, no la mejor posible.
- La red no guarda ningún dibujo: ocupa 3,4 MB.

| Lo que ha visto | La red (%) | Buscar el más parecido (%) |
|---|---|---|
| con el 15 % del dibujo | 20,2 | 6,9 |
| con el 25 % del dibujo | 32,6 | 13,2 |
| con el 50 % del dibujo | 55,0 | 29,2 |
| con el 75 % del dibujo | 76,0 | 42,5 |
| con el 100 % del dibujo | 82,0 | 48,8 |

## Los dibujos que Google descartó

El examen solo usa dibujos que el juego de Google reconoció cuando se hicieron. Los que no reconoció (7 de cada 100) se quitaron antes de entrenar. Con esos acierta mucho menos. 5.120 dibujos por fila.

| Lo que ha visto | Acierta a la primera (%) | Entre tres (%) |
|---|---|---|
| con el 15 % del dibujo | 7,7 | 15,6 |
| con el 25 % del dibujo | 11,1 | 22,5 |
| con el 50 % del dibujo | 20,1 | 36,3 |
| con el 75 % del dibujo | 26,2 | 42,9 |
| con el 100 % del dibujo | 27,7 | 44,1 |

## Contra nuestras redes de antes

La de la página es la cuarta red. La primera solo imitaba a las personas. La segunda aprendió además de las notas de los revisores. La tercera practicó con premio, y se entendía mucho mejor, pero dibujaba siempre casi lo mismo. La cuarta practicó otra vez, con premio también por no repetirse.

### Las tres últimas, en la misma prueba

Son 1.024 comienzos que ninguna había visto, cuatro de cada cosa, y cinco condiciones escritas antes para cambiar la tercera por la cuarta. Las pasa. Entre paréntesis, el margen del 95 %:

|  | La segunda | La tercera | La cuarta | La cuarta menos la tercera |
|---|---|---|---|---|
| Variedad de 16 finales, sin elegir | 0,469 | 0,363 | 0,430 | +0,067 (0,059 a 0,074) |
| Variedad de 8 finales, cada uno elegido entre 48 | 0,390 | 0,281 | 0,316 | +0,035 (0,027 a 0,043) |
| Con un intento, se reconocen de cada 100, según revisores que dicen qué ven | 59,4 | 80,3 | 81,7 | +1,5 (-0,9 a 3,9) |
| Eligiendo entre 48, según los mismos |  | 86,7 | 85,4 | -1,4 (-4,9 a 2,1) |
| Con un intento, según el juez de fotos | 63,4 | 85,4 | 87,8 | +2,4 (0,4 a 4,5) |
| Eligiendo entre 48, según el juez de fotos |  | 91,5 | 93,7 | +2,1 (0,4 a 3,9) |

La variedad va de 0, el mismo dibujo, a 1, nada en común. Y a ciegas, según otros revisores:

|  | Votos a la cuarta | A la otra | Parte de la cuarta | Gana |
|---|---|---|---|---|
| Dónde hay dibujos más distintos, contra la tercera | 397 | 114 | 77,7 % (72,7 a 82,5) | la cuarta |
| Cuál está mejor, con un intento, contra la tercera | 203 | 281 | 41,9 % (35,9 a 47,7) | la tercera |
| Lo mismo, eligiendo entre 48 | 239 | 248 | 49,1 % (43,2 a 55,1) | empate |
| Cuál está mejor, con un intento, contra la segunda | 409 | 100 | 80,4 % (75,7 a 84,8) | la cuarta |
| Lo mismo, eligiendo entre 48 | 389 | 121 | 76,3 % (71,3 a 81,0) | la cuarta |

- **Lo que gana.** Con un intento recupera el 63 % de la variedad que se había perdido, y se entiende igual. Eligiendo entre 48, que es lo que se ve en la página, el 32 %: al quedarse con uno, elige lo más típico.
- Sigue variando menos que las personas y, en la mayoría de las cosas, menos que la segunda red.
- **Lo que cuesta.** Con un intento, los revisores prefieren cómo termina la tercera. Eligiendo entre 48, empatan. Y con el dibujo entero, adivina 0,8 puntos menos que ella.
- Los revisores son IA, del mismo tipo que los que la guiaron. Ninguna persona ha votado. Con la primera red no se ha comparado.
- Las condiciones, los votos y los dibujos, en [`resultados/variedad/`](../../resultados/variedad/LEEME.md).

### De dónde viene

- **De la segunda a la tercera.** Con otros 1.024 comienzos y un intento, el juez de fotos pasó de reconocer 64,6 de cada 100 a 86,5, y los revisores votaron a la tercera 437 veces de 508. Está en [`resultados/primer-intento/`](../../resultados/primer-intento/LEEME.md).
- **De la primera a la segunda.** Los revisores la prefieren, pero el juez de fotos las reconoce casi igual, un empate. Está en [`resultados/a-ciegas/`](../../resultados/a-ciegas/RESULTADO.md).

## Contra sketch-rnn, la red de Google

- Es la red pública de referencia para terminar dibujos (Ha y Eck, 2017).
- Google publicó una por cosa: las 94 que hay en común suman 234.492.202 números. 40 son grandes, de 4,3 millones, y 54, pequeñas, de 1,1. La nuestra es una sola para 256 cosas, con 4.427.020.
- A las dos se les dan los mismos 752 comienzos de personas, la primera cuarta parte del trazo, y se les dice qué cosa es. El juez de fotos los mira todos. Los revisores que dicen qué ven, 752 con un intento y 376 entre 48.

**Si las dos eligen entre 48, gana la nuestra, se mida como se mida.** También contra un solo intento de la suya, que es su mejor modo: a la suya no le sirve elegir por su cuenta, 70,5 de cada 100 entre 48 y 74,2 con uno.

**Con un intento cada una, empatan** según los revisores que dicen qué ven.

**Gana por elegir mejor.** En cuánto se reconoce lo que dibujan, según los revisores que dicen qué ven, no se ve diferencia. Si la nuestra elige también entre los 48 de Google, con la misma regla, reconocen 83,9 de cada 100 de los nuestros y 82,4 de los suyos.

El juez de fotos y los revisores que votan entre dos sí ven ventaja dibujando, a favor de la nuestra. Hay razones para no fiarse, y están debajo de cada tabla.

### Que se reconozca lo que terminan

De cada 100, con el margen del 95 % de la diferencia:

|  | La nuestra | sketch-rnn | Diferencia | Gana |
|---|---|---|---|---|
| Un intento, según revisores que dicen qué ven | 79,1 | 75,3 | +3,9 (-0,4 a 8,0) | empate |
| Un intento, según el juez de fotos | 89,1 | 76,1 | +13,0 (9,2 a 17,0) | la nuestra |
| Entre 48 las dos, según los revisores | 84,6 | 70,5 | +14,1 (9,0 a 19,1) | la nuestra |
| Entre 48 las dos, según el juez | 93,6 | 73,8 | +19,8 (15,6 a 24,1) | la nuestra |
| Entre 48 la nuestra, la suya con un intento, según los revisores | 84,6 | 74,2 | +10,4 (4,8 a 16,2) | la nuestra |
| Lo mismo, según el juez | 93,6 | 76,1 | +17,6 (14,0 a 21,4) | la nuestra |
| Entre 48 las dos, y elige siempre la nuestra, según los revisores | 83,9 | 82,4 | +1,5 (-3,1 a 5,9) | empate |
| Lo mismo, según el juez | 94,9 | 89,5 | +5,5 (2,7 a 8,4) | la nuestra |

El juez de fotos aprendió de la misma colección de dibujos que el que daba parte del premio. A la nuestra le reconoce 10,0 de cada 100 más que los revisores con un intento, y a la de Google, 0,8. En las dos últimas filas, 11,0 y 7,0: son 4,0 a favor de la nuestra (-0,5 a 8,6), y la ventaja que ve es de 5,5.

### Cuál prefieren

A ciegas, con los dos finales lado a lado: 6 revisores de IA y 3 votos por pareja.

|  | Parejas | Votos a la nuestra | A sketch-rnn | Parte de la nuestra | Gana |
|---|---|---|---|---|---|
| Un intento | 94 | 185 | 97 | 65,6 % (56,4 a 74,8) | la nuestra |
| Eligiendo entre 48, las dos | 188 | 476 | 87 | 84,5 % (79,2 a 89,4) | la nuestra |
| La nuestra entre 48, la suya con un intento | 94 | 225 | 57 | 79,8 % (72,0 a 87,2) | la nuestra |

Con nota de 0 a 3, a ciegas:

|  | Con un intento | Eligiendo entre 48 |
|---|---|---|
| La nuestra | 1,97 | 2,30 |
| La suya | 1,46 | 1,38 |
| La persona que lo empezó | 1,39 |  |

Estos revisores son del mismo tipo que los que pusieron las notas con las que practicó: puede que premien lo que ella aprendió a hacer.

### Con nuestras redes de antes

- La tercera ya empataba con un intento, 77,0 a 75,1, y ganaba entre 48, 81,6 a 70,7. Está en [`nombres-a-ciegas/`](../../resultados/primer-intento/nombres-a-ciegas/LEEME.md). Si elegía ella en las dos, también empataban, 84,4 a 83,5: [`mismo-elector/`](../../resultados/primer-intento/mismo-elector/LEEME.md).
- La segunda perdía con un intento, 55,3 a 77,3 según el juez de fotos. Entre 48 ganaba, 80,3 a 74,5, por saber elegir. Son otros 752 comienzos, y están en [`resultados/sketch-rnn/`](../../resultados/sketch-rnn/LEEME.md).
- En esos mismos, la tercera eligiendo entre los 48 de Google llegaba a 89,9, y la página entera con ella, a 89,1: un empate. Está en [`con-la-tercera-red/`](../../resultados/sketch-rnn/con-la-tercera-red/LEEME.md).

## Cuántos hace y con cuál se queda

| Intentos | Se reconocen, de cada 100 |
|---|---|
| 1 | 87,8 |
| 4 | 93,1 |
| 16 | 92,4 |
| 32 | 92,8 |
| 48 | 93,7 |
| 64 | 93,1 |
| 48, eligiendo solo por la nota | 90,9 |
| los de las personas | 79,1 |

- El juez es otra red, de 1.618.016 números, entrenada aparte. Solo ve la foto del dibujo acabado, y acierta el 79,8 % de 25.600 dibujos de personas.
- De cuatro intentos en adelante, este juez ya no ve ninguna mejora. La página sigue haciendo 32 o 48.
- El juez encontró un fallo nuestro en una red de antes: eligiendo solo por la nota que se pone ella, algunos dibujos quedaban bonitos y no se entendían. Desde entonces los vuelve a mirar. Con la red de ahora, eso sube de 90,9 a 93,7 de cada 100.

## Qué se quita y qué pasa

| Decisión | Qué se mide | Con | Sin | Unidad | Casos |
|---|---|---|---|---|---|
| Memoria | dibujos terminados por segundo en un solo hilo | 165,0 | 6,1 | dibujos por segundo | mediana de cinco tandas alternadas |
| Que haga varios, se ponga nota y enseñe uno | dibujos que reconoce un juez distinto: otra red, entrenada aparte, que solo ve la foto del dibujo acabado | 93,7 | 87,8 | % de dibujos que reconoce otra IA | 1.024 |
| La segunda red, entera, contra la primera | dibujos con al menos 1,5 de 3 en una prueba a ciegas: la segunda red, entera, contra la primera, entera, con los mismos comienzos, mezcladas y sin decir cuál es cuál | 93 | 40 | % de dibujos que no salen flojos | 128 |
| Practicar con premio | al primer intento, con los mismos comienzos: la red que salió de esta práctica contra la misma red antes de practicar | 86,5 | 64,6 | % de dibujos que reconoce otra IA | 1.024 |
| Premiar también que no se repita | diferencia media entre las fotos de 16 primeros intentos del mismo comienzo, con la red de ahora y con la que se repetía | 0,43 | 0,36 | de diferencia entre sus intentos (0, el mismo dibujo; 1, nada en común) | 256 |
| Un programa de entrenamiento propio en C++, con las derivadas escritas a mano para esta red y este procesador | la misma red (la primera, de 2,6 millones de números), con los mismos lotes de dibujos y en la misma máquina, contra la versión más rápida que conseguimos en PyTorch | 2.046 | 813 | dibujos leídos por segundo |  |

*Memoria.* Tu trazo se lee una sola vez y todos los dibujos salen de esa lectura; cada uno recuerda lo suyo y solo calcula el punto nuevo.

- El procesador hace en los dos casos parecidas multiplicaciones por segundo; sin la memoria, cada dibujo necesita muchas más. Los dibujos salen idénticos, bit a bit: la memoria no cambia lo que dibuja, solo lo que cuesta.
- Medido con la red de ahora, en un núcleo de servidor y con el mismo motor que usa la página, 24 dibujos a la vez.

*Que haga varios, se ponga nota y enseñe uno.* Empieza varios dibujos a la vez, a medias abandona los que prometen menos y sigue por varios caminos los que prometen más. A los ocho con mejor nota los vuelve a mirar enteros, sin decirse qué quería dibujar, y baja la nota a los que ni ella reconoce.

- Se le da el primer cuarto de cada uno de 1.024 dibujos que no ha visto, cuatro de cada cosa, y se le dice qué tiene que ser. «Sin» es enseñar el primer intento.
- Son comienzos nuevos, que no se habían usado en ninguna prueba: se apartaron, con las reglas, antes de la última práctica.
- Con cuatro intentos ya se entienden tantos como con 48.
- Los mismos dibujos, terminados por las personas que los empezaron, los reconoce 79,1 de cada 100 veces. Que la red saque más no quiere decir que dibuje mejor: elige los más típicos.
- El juez no ha entrenado la red.
- Con la red anterior, la que más se repetía, estos mismos comienzos daban 85,4 al primer intento y 91,5 con 48.
- La página empieza 48 dibujos de su idea favorita en un ordenador con seis núcleos o más, y 32 en los demás y en los móviles.
- El juez le pone de más a esta red. Revisores de IA que solo dicen qué ven, a ciegas y en los mismos 512 comienzos, reconocen 83,2 de cada 100 con un intento y 85,4 con 48: la diferencia cabe en el margen.

*La segunda red, entera, contra la primera.* Enseñarle qué es un buen dibujo. Revisores de IA, no personas, pusieron nota a 39.552 dibujos, en cuatro tandas. Otra red aprendió a puntuar como ellos: con las dos primeras tandas puntuó los 20,2 millones de aprender, y con las demás, 1.252.361 finales de la propia red, que practicó con los mejores.

- Aquí no se ha quitado una sola cosa: «con» es la segunda red, la de antes de practicar con premio, y «sin», la primera. Cambian a la vez las notas y la práctica, el tamaño (4,4 millones de números, antes 2,6), el tiempo (207 minutos, antes 78), los intentos y la forma de elegir, y no sabemos cuánto pone cada cosa.
- Son 32 comienzos de cosas muy corrientes, 16 de personas y 16 hechos para la prueba, que eligió y cifró quien no la entrenó (uno de ellos había salido también, al azar, en una prueba de quien sí la entrenó). Se terminan cuatro veces cada uno.
- Tres revisores de IA ponen la nota: de 1,23 a 2,46 de media. Con los dos finales lado a lado, eligen el de la segunda 359 veces de 384.
- En otra prueba a ciegas, de quien la entrenó, con 256 comienzos de personas y 161 cosas distintas, la mejora es menor: 443 de 512, y los que salen flojos bajan del 57 al 16 %.
- Lo que no mejora es que se reconozcan: el juez que solo ve la foto pasa de 90,6 a 92,2 de cada 100, que con 128 dibujos es un empate.
- Son revisores de IA, como los que la guiaron: no hemos medido si a las personas les gusta más.

*Practicar con premio.* Termina 16 veces cada comienzo, sin elegir, y otras redes premian los 16: una que aprendió qué gusta a los revisores, otra que mira la foto y dice qué es, y una copia de ella misma que lo adivina a ciegas. Aprende a repetir lo que supera la media de los 16 y a evitar lo que no llega. Un freno impide que cambie demasiado de golpe. En las tres últimas tandas de aquella práctica, si quien empezó el dibujo lo acabó mejor que esa media, aprende también de su final.

- El juez que examina no es la red que da el premio, aunque las dos aprendieron de la misma colección de dibujos.
- A ciegas, revisores de IA eligen la que practicó 437 veces de 508 al primer intento y 385 de 505 entre 48. Con 48, el juez pasa de 84,6 a 92,7.
- Por el camino encontró dos trucos: una caja vacía en medio de la bicicleta le daba buena nota y, después, tres manillares. Se arregló puntuando 1.024 bicicletas con esos trucos dentro. En total, para esta práctica pusieron nota a 5.696 dibujos más: 45.248 con los de antes.
- Lo que empeoró: dibujaba menos variado, y de eso va la decisión siguiente. La diferencia media entre 16 intentos del mismo comienzo bajó de 0,47 a 0,36, y entre 16 dibujos de personas, que no parten del mismo comienzo, es 0,61. Y 13 de las 256 cosas perdieron un dibujo de cuatro.
- Son revisores de IA, como los que la guiaron: no hemos medido si a las personas les gusta más.

*Premiar también que no se repita.* De los 16 finales de cada comienzo, cada uno cobra además por lo distinto que es de los otros 15, según la foto y según lo que ve en ella la red que da el premio, pero solo en la medida en que se entiende. Y para que tuviera de dónde variar, antes de practicar se mezclaron sus números con los de la red que aún no había practicado con premio.

- Las cinco condiciones para cambiar de red se escribieron antes de entrenar, con comienzos que nadie había usado, y la red se cerró antes de abrirlos.
- Con un intento recupera el 63 % de la variedad perdida: antes de practicar con premio era 0,47. 225 cosas quedan más variadas y 31, menos.
- Practicó 119 minutos más, en tres tandas: 132.000 comienzos y 2,0 millones de finales suyos.
- Otra tanda anterior, con este mismo premio y la mano más suelta pero sin mezclar los números, variaba más y se entendía menos, y se tiró.
- Sigue variando menos que las personas (0,61, sin partir del mismo comienzo), y hay cosas que le siguen saliendo casi iguales: el ojo, el cuchillo o el micrófono.

*Un programa de entrenamiento propio en C++, con las derivadas escritas a mano para esta red y este procesador.*

- Mediana de tres vueltas alternas, de uno en uno, en una máquina virtual compartida y con los mismos 19.707 dibujos: el programa propio, entre 1.765 y 2.283; PyTorch, entre 709 y 915.
- A PyTorch le dimos todo lo que encontramos: cuatro procesos, torch.compile, bf16 y páginas grandes. Con su atención de serie, scaled_dot_product_attention, iba más despacio (506).
- El primer entrenador que escribimos en PyTorch, el que abandonamos, daba 482. Al principio el nuestro salía 5,5 veces más rápido: a PyTorch le faltaba ajuste.
- Las derivadas de los dos programas no son idénticas: se separan un 2 % de mediana.

## Dónde falla

- Con el dibujo entero falla 18 de cada 100.
- Lo que peor reconoce, con el dibujo entero: violín (29 de 100), patata (38 de 100), oso (39 de 100). Lo confunde con cosas que se dibujan casi igual.
