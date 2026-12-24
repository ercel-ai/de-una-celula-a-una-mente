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

**El rival serio es una buena regla escrita a mano**, que también mira un solo paso: quitarle terreno a la presa y acercarse. Gana 464. Lo que la red y la búsqueda ponen encima es el final: pierden una de 480 en vez de 16, y cazan en 14,4 segundos en vez de 17,9.

**La red no conoce esa regla, pero se le da el dato en que se apoya:** el terreno que le queda a la presa. Para saber cuánto pesa se entrenaron otras desde cero con la misma receta, con el dato y sin él. <!--terreno-->Las que reciben el dato ganan 479, 473, 480 y 480 partidas de 480; las que no, 409, 415 y 398.<!--/terreno--> O sea que ayuda. Sin él la red sigue cazando, pero gana menos que la regla escrita a mano, que sí lo usa.

**El juego es pequeño y se puede resolver entero** a fuerza de cálculo, unos 140 millones de situaciones por mundo. Esa solución está aquí, mueve a la presa y sirve para poner nota. La red no se entrenó con ella, aunque fue una prueba con ella la que nos llevó a darle el terreno.

Lo que corre en la página, WebAssembly con los números redondeados para que se descargue antes, gana 476 en el mismo examen.

## Quitando las decisiones, una a una

![Con la decisión y sin ella](figuras/quitar.svg)

## La que anda: el rumbo viaja por el cuerpo

Es una sola red de 8.690 números copiada en cada pieza del cuerpo. Hacia dónde ir solo se le dice al centro. Las patas se enteran porque cada pieza lee la memoria de las que toca, y así el rumbo baja de tramo en tramo hasta los pies. Si se corta ese cable se paran los 192 cuerpos del examen.

No siempre fue así: en la primera versión los mensajes sobraban, y lo descubrió un control hecho por nosotros. Se cambió el diseño y se entrenó otra vez. Está contado en [Lo que salió mal](LO-QUE-SALIO-MAL.md#los-mensajes-sobraban).

**Andar, levantarse y volver a montarse no piden una red.** Dos marchas escritas a mano que se turnan, una de pie y otra mientras está volcada, van a 1,04 metros por segundo y se levantan 189 de 192 veces. La red va a 0,9 y se levanta 184. Ellas van sin azar en los gestos, que les estorba; con el que lleva la red, a 0,95 y 187. <!--anda-->Y la de la página es una buena tirada, la mejor de cuatro: entrenada tres veces más desde cero, va a 0,68, 0,75 y 0,69.<!--/anda--> Con una fórmula más para las patas sueltas se vuelven a montar siempre, en 9,6 segundos; la red, en 6,7.

**Lo que la red hace y las fórmulas no** es pasarse sin reloj común y sin que cada pata sepa el rumbo y cuáles faltan, con los mismos números en cada pieza. Al centro se le dice también cuántas patas le quedan, pero no cuáles, y al primer tramo de una pata suelta, dónde está su cuerpo.

**Se le puede cambiar el cuerpo sin entrenarla más.** Anda en 169 de 192 cuerpos sorteados que nunca practicó, de hasta cuatro centros, todos con el rumbo dicho, y doce patas. La fórmula, con sus pistas, en 179. Con todas las patas al mismo lado no sabe: 1 de 192. Y con solo tres patas, que sí practicó, 52.

## La que dibuja: aprende qué es un buen dibujo

**Rápida y pequeña.** Ocupa 3,4 MB, casi todo a 6 bits por número (4,6 en la página, que los lleva como texto), y hace 144 dibujos por segundo en un solo núcleo de servidor, con un motor propio en C. Sin guardar lo que ya ha leído haría 3,9. El entrenador, escrito a medida, fue con la primera red 2,5 veces más rápido que la mejor versión que conseguimos en PyTorch, en la misma máquina.

**Aprende de notas.** La primera que entrenamos adivinaba bien y dibujaba flojo. La de ahora aprendió además cuáles son buenos, de las notas que unos revisores de IA, no personas, pusieron a 39.552 dibujos, y practicó con sus propios finales. Se pone nota ella misma: empieza 48 dibujos, abandona los que prometen menos, vuelve a mirar los ocho mejores y enseña uno.

**¿Sirve elegir?** Con varios entre los que elegir, otra red que solo ve la foto reconoce el 82 % de sus dibujos; si enseñara lo primero que le sale, el 65 %. Para eso la nota no es lo mejor: haciendo 32 y quedándose sin más con el que mejor reconoce, llegaría al 89,6 %.

**¿Dibuja mejor que la primera?** En una prueba a ciegas, con las condiciones escritas antes de que existiera, otros revisores de IA la prefieren 359 veces de 384, y los dibujos flojos bajan del 60 al 7 %. Son 32 comienzos de cosas muy corrientes; en otra, que hizo quien la entrenó, con 256 de personas y de muchas más cosas, bajan del 57 al 16 %. No se la reconoce más que a la primera, ahí empatan: según esos revisores, los dibujos están mejor hechos. Cambiaron a la vez el tamaño, las notas, la práctica y la forma de elegir, y no sabemos cuánto pone cada cosa.

## La que escribe: aguanta las heridas

No guarda ninguna imagen: 8.320 números comunes a todas las letras y 128 más por letra. Cada célula solo ve a sus ocho vecinas. Se entrena rompiendo letras y dejándolas vivas de una vuelta a otra.

**Romperlas al entrenar sirve.** En el examen, arrancarle un trozo la deja en un 60 % de la letra que toca; 100 pasos después coincide en un 79 %. Entrenada igual pero sin romperlas, en un 69 %. Sin ninguna de las dos cosas, en un 53 %.

![Lo que pasa al arrancarle un trozo a la letra](figuras/repara.svg)

**Con muchos más pasos todas se deforman.** A los 1.900 coincide en un 63 %, poco más de lo que dejó la herida. O sea que aguanta, no mejora: recién heridas se reconocen 89 de cada 100, y al final 81. En las otras dos redes, 76 y 29.

**Entrenada dos veces más desde cero**, a los 100 pasos sale parecido, un 77 % las dos veces. El final cambia más de una vez a otra: un 70 y un 71 %, y se reconocen 88 de cada 100. Las otras dos redes solo se han entrenado una vez.

## Cómo aprenden

![Lo que aprenden](figuras/aprender.svg)

El escalón de la que escribe, a las 5.000 vueltas, es cuando se le empiezan a romper las letras. La caída de la que anda, en el minuto 35, cuando se deja de decir a las patas hacia dónde ir.
