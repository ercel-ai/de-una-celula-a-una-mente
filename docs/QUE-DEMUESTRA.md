# Qué demuestra y qué no

Cada una de las cuatro se compara con lo mejor que supimos hacer sin ella, o sin la decisión que la hace distinta. Las cifras salen de los mismos datos que [RESULTADOS.md](RESULTADOS.md).

## La que caza: ¿es solo fuerza bruta?

Juega contra una presa que corre el doble y que usa la solución exacta del juego, también calculada aquí. Son las mismas 480 partidas en todas las filas:

<!--cuadro-->
| Quién decide | Gana, de 480 | Tarda de media, si gana |
| --- | --- | --- |
| Nadie: van derechas a por ella | 0 |  |
| La red, sin imaginar y cada cuerpo por su cuenta | 38 | 29,7 s |
| 1.200 futuros a ciegas, sin red ni regla | 0 |  |
| 1.200 futuros con una regla parecida, escrita a mano | 440 | 22,7 s |
| Lo mismo, con la regla afinada y diciendo también qué jugadas mirar primero | 462 | 18 s |
| La red mirando un solo paso, las tres a la vez | 447 | 22,3 s |
| Una regla escrita a mano, mirando también un solo paso | 464 | 17,9 s |
| **1.200 futuros con la red entrenada** | 479 | 14,4 s |
<!--/cuadro-->

Un futuro es una simulación de la búsqueda, como en AlphaZero: avanza unas jugadas, llega a una posición nueva y la red dice qué espera de ella. No se juega hasta el final.

**Buscar a ciegas no gana ninguna.** Con 1.200 futuros y nada que los valore, 0. Valorándolos con una regla escrita a mano, 440, y 462 si la regla dice también qué jugadas mirar primero.

**La red sin búsqueda se queda corta.** Gana 38 si cada cuerpo elige por su cuenta, y 447 si se le deja comparar todas las jugadas de las tres a la vez, mirando un solo paso.

**El rival serio es una buena regla escrita a mano.** La primera mira un solo paso, quitarle terreno a la presa y acercarse, y gana 464. Otra, escrita después para un mundo más grande, mira además qué contestará la presa: gana entre 465 y 476, según cómo se ajuste. El 476 es el mejor de los cuatro ajustes que han pasado por este examen, y uno de los dos mejores de los 21 que se probaron en otros mundos. A 3 partidas de la red, es un empate. En otros 30 mundos esa versión gana 464 y la red, 477, y ahí ya no lo es. Lo que la red y la búsqueda ponen encima es ese final. También cazan antes que la primera: en 14,4 segundos, contra 17,9. La otra tarda 15,4, y esa diferencia puede ser azar.

**La red no conoce esa regla, pero se le da el dato en que se apoya:** el terreno que le queda a la presa. Para saber cuánto pesa se entrenaron otras desde cero con la misma receta, con el dato y sin él. <!--terreno-->Las que reciben el dato ganan 479, 473, 480 y 480 partidas de 480; las que no, 409, 415 y 398.<!--/terreno--> O sea que ayuda. Sin él la red sigue cazando, pero gana menos que la regla escrita a mano, que sí lo usa.

**El juego es pequeño y se puede resolver entero** a fuerza de cálculo, unos 140 millones de situaciones por mundo. Esa solución está aquí, mueve a la presa y sirve para poner nota. La red no se entrenó con ella, aunque fue una prueba con ella la que nos llevó a darle el terreno.

Lo que corre en la página, WebAssembly con los números redondeados para que se descargue antes, gana 476 en el mismo examen.

**¿Y si no se puede resolver?** En un mundo casi el triple de grande, con seis cazadoras y una presa el triple de rápida, serían miles de billones de situaciones. Para eso se entrenó otra red desde cero. Aquí la distancia es mayor: caza <!--grande-red-->211 de 240<!--/grande-red-->, y la mejor regla que hemos sabido escribir, buscada y afinada a propósito para ponérselo difícil, <!--grande-regla-->173<!--/grande-regla-->. Con dos avisos. La presa no es perfecta: la mueve la misma red, con menos futuros. Y tiene un límite: en los mundos de 34 por 20 casillas empatan, 17 a 15 de 32 partidas, y en los de 42 por 26 gana la regla, 9 a 1 ([todas las medidas](resultados/la-que-caza.md#en-un-mundo-que-no-podemos-resolver)).

![Quién caza en un mundo que no podemos resolver](figuras/grande.svg)

## Quitando las decisiones, una a una

![Con la decisión y sin ella](figuras/quitar.svg)

## La que anda: el rumbo viaja por el cuerpo

Es una sola red de 8.690 números copiada en cada pieza del cuerpo. Hacia dónde ir solo se le dice al centro. Las patas se enteran porque cada pieza lee la memoria de las que toca, y así el rumbo baja de tramo en tramo hasta los pies. Si se corta ese cable se paran los 192 cuerpos del examen.

No siempre fue así: en la primera versión los mensajes sobraban, y lo descubrió un control hecho por nosotros. Se cambió el diseño y se entrenó otra vez. Está contado en [Lo que salió mal](LO-QUE-SALIO-MAL.md#los-mensajes-sobraban).

**Andar, levantarse y volver a montarse no piden una red.** Dos marchas escritas a mano que se turnan, una de pie y otra mientras está volcada, van a 1,04 metros por segundo y se levantan 189 de 192 veces. La red va a 0,9 y se levanta 184. Ellas van sin azar en los gestos, que les estorba; con el que lleva la red, a 0,95 y 187. <!--anda-->Y la de la página es una buena tirada, la mejor de cuatro: entrenada tres veces más desde cero, va a 0,68, 0,75 y 0,69.<!--/anda--> Con una fórmula más para las patas sueltas se vuelven a montar siempre, en 9,6 segundos; la red, en 6,7.

**Lo que la red hace y las fórmulas no** es pasarse sin reloj común y sin que cada pata sepa el rumbo y cuáles faltan, con los mismos números en cada pieza. Al centro se le dice también cuántas patas le quedan, pero no cuáles, y al primer tramo de una pata suelta, dónde está su cuerpo.

**Se le puede cambiar el cuerpo.** Con un solo centro y hasta doce patas anda sin practicar más. Con varios centros, la luz solo la ve uno, y se lo tiene que contar a los demás: para eso practicó 28 minutos más, con cuerpos de hasta cuatro. De 192 cuerpos sorteados anda en 167. Antes de esa práctica, en 30, y de los 159 con varios centros, solo en 5; con los mensajes cortados, en ninguno. Con seis centros en fila, que nunca practicó, anda en 190 de 192. La fórmula también puede, si se le añade una línea que repita el rumbo de centro en centro: sin azar en los gestos, 179 de los sorteados y los 192 de seis centros. Con todas las patas al mismo lado no sabe: 1 de 192. Y con solo tres patas, que sí practicó, 52.

## La que dibuja: aprende qué es un buen dibujo

**Rápida y pequeña.** Ocupa 3,4 MB, casi todo a 6 bits por número (4,6 MB en la página, que los lleva como texto), y la segunda red hacía 144 dibujos por segundo en un solo núcleo de servidor, con un motor propio en C. Sin guardar lo que ya había leído, 3,9. La de ahora los hace más cortos y va más deprisa: en otra máquina, 165 y 6,1, donde la segunda hace 97 y 2,8. El entrenador, escrito a medida, fue con la primera red 2,5 veces más rápido que la mejor versión que conseguimos en PyTorch, en la misma máquina.

**Aprende de notas, y luego practica.** La primera que entrenamos adivinaba bien y dibujaba flojo. La segunda aprendió además cuáles son buenos, de las notas que unos revisores de IA, no personas, pusieron a 39.552 dibujos, y practicó con sus propios finales. La de ahora es la segunda después de practicar con premio dos horas y media más: termina 16 veces cada comienzo, aprende a repetir lo que supera la media de los 16 y a evitar lo que no llega.

**¿Sirve el premio?** Sí. Con comienzos nuevos y cinco condiciones escritas antes de entrenar, al primer intento otra red, que solo ve la foto, reconocía el 64,6 % de sus dibujos y ahora reconoce el 86,5 %. Esa red se parece a una de las que daban el premio, así que se preguntó también a revisores de IA que solo dicen qué ven: en 94 cosas acertaban 48 de cada 100 y ahora, 76. Otros, a ciegas, prefieren la de ahora: 437 votos a 71, y 4 empates. Le cuesta variedad: los finales de un mismo comienzo se parecen más que antes. Y buscando el premio [hizo trampas dos veces](LO-QUE-SALIO-MAL.md#buscando-el-premio-hacía-trampas).

**¿Sirve elegir?** Menos que antes. Empieza 48 dibujos, abandona los que prometen menos, vuelve a mirar los ocho mejores y enseña uno. Así esa otra red reconoce el 93 %; si enseñara lo primero que le sale, el 87 %. Con cuatro intentos ya llega a lo mismo. Con la segunda red la diferencia era de 65 a 85 %.

**¿Y contra la de Google?** sketch-rnn, de 2017, es la red pública de referencia para terminar dibujos: una por cosa, 94 en común, 234 millones de números en total. La nuestra es una sola, con 4,4. Eligiendo las dos entre 48, como trabaja la página, gana la nuestra: revisores de IA que solo dicen qué ven, sin saber de quién es cada dibujo, aciertan 82 de cada 100 de los nuestros y 71 de los suyos. Con un solo intento es un empate, 77 a 75.

**El juez de fotos nos daba por ganadores también con un intento, 84 a 76, y no lo contamos.** Se parece a otro juez que daba parte del premio, y a la nuestra le reconoce más dibujos que los revisores. Por eso se preguntó a revisores que no eligen entre dos: solo dicen qué es. Con la segunda red, al primer intento ganaba la de Google, 77 a 55. [Todo lo medido contra Google](resultados/la-que-dibuja.md#contra-sketch-rnn-la-red-de-google).

**¿Y las notas de los revisores?** La segunda red se comparó a ciegas con la primera, con las condiciones escritas antes de que existiera. Otros revisores de IA la prefieren 359 veces de 384, y los dibujos flojos bajan del 60 al 7 %. Son 32 comienzos de cosas muy corrientes; en otra prueba, que hizo quien la entrenó, con 256 de personas y de muchas más cosas, bajan del 57 al 16 %. Cambiaron a la vez el tamaño, las notas, la práctica y la forma de elegir, y no sabemos cuánto pone cada cosa. Ninguna persona ha votado en ninguna de estas pruebas.

## La que escribe: aguanta las heridas

No guarda ninguna imagen: 8.320 números comunes a todas las letras y 128 más por letra. Cada célula solo ve a sus ocho vecinas. Se entrena rompiendo letras y dejándolas vivas de una vuelta a otra.

**Romperlas al entrenar sirve.** En el examen, arrancarle un trozo la deja en un 60 % de la letra que toca; 100 pasos después coincide en un 80 %. La que solo practicó crecer, en un 55 %. Para saber qué pone cada cosa se compararon antes tres redes, en la vuelta 30.000. Practicándolo todo, un 79 %. Dejándolas vivas pero sin romperlas, un 69 %. Sin ninguna de las dos cosas, un 53 %.

![Lo que pasa al arrancarle un trozo a la letra](figuras/repara.svg)

**Que dure no lo ha aprendido ella: es una regla escrita a mano.** Cada célula se duerme a los 90 pasos de nacer, o de que su luz dé un salto, y deja de cambiar. De la herida no la avisa nadie. Así a los 1.900 pasos sigue en un 80 %, y se reconocen 94 de cada 100; recién heridas eran 91. Sin la regla se va deformando y baja a un 65 %. La regla no cura, y sola no basta: con ella, la que solo practicó crecer sigue estropeándose antes de dormirse y baja de un 55 a un 45 %. Se intentó cuatro veces que la red aprendiera a durar tanto, y no salió.

**Un solo número la deja en blanco.** Para poner «ercel» usa 8.832. Sin el 6.204 no sale ninguna de 256 letras. No es que ese número lo sepa todo: sujeta un freno, una neurona que le quita luz a la célula y que debe callarse hasta que la célula está casi encendida. Quitando la neurona entera ninguna queda en blanco, aunque salen peores: se reconocen 206. Las dos redes que entrenamos otra vez desde cero inventaron el suyo. Con otros 3.095 apagados a la vez, que buscamos, las letras también salen peor, pero se reconocen todas. Elegidos al azar, no escribe; y quitando los más pequeños, que es lo corriente, se reconocen 38 ([`entrenamiento/poda/`](../entrenamiento/poda/LEEME.md)).

**Entrenada dos veces más desde cero** hasta la vuelta 30.000, a los 100 pasos sale parecido, un 77 % las dos veces. El final, sin dormirse, cambia más de una vez a otra: un 70 y un 71 %, y la nuestra, en esa vuelta, un 63 %. Lo de después, hasta la 51.000, y las redes de comparar se han entrenado una sola vez.

## Entrenadas otra vez

La que escribe, a los 100 pasos de la herida, y la que caza, imaginando 1.200 futuros, salen parecidas cada vez. Lo que lo iguala en la que caza es imaginar: esas mismas redes, sin hacerlo, ganan entre 38 y 106 de 480. La que anda no sale igual: la de la página es la más rápida de las cuatro. La que dibuja y la red del mundo grande se han entrenado una sola vez.

![Lo que cambia de un entrenamiento a otro](figuras/repetir.svg)

## Cómo aprenden

![Lo que aprenden](figuras/aprender.svg)

El escalón de la que escribe, a las 5.000 vueltas, es cuando se le empiezan a romper las letras. La caída de la que anda, en el minuto 35, cuando se deja de decir a las patas hacia dónde ir.
