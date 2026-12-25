# Resultados

<!-- Lo escribe herramientas/resultados.mjs. No editar a mano. -->

Cuatro redes pequeñas, cada una contra lo mejor que supimos hacer sin ella, o sin alguna de sus partes.

|  | Qué hace | ¿Funciona? | ¿Gana a su rival? |
|---|---|---|---|
| Escribe | Hace crecer una letra y la recompone | Se cura en parte | Solo se compara con ella misma, sin alguna parte |
| Anda | Mueve un cuerpo hecho de piezas | En llano, sí. En colinas casi se para uno de cada tres | No: dos marchas escritas a mano andan más deprisa. Por suelo roto y en tres patas, sí |
| Dibuja | Termina lo que empiezas | Sí | A la red de Google, si las dos eligen entre 48. Con un intento, empatan |
| Caza | Rodea con tres cuerpos a una presa más rápida | Sí | A una buena regla a mano, sí. Con otra más lista empata. Otra red, en un mundo mayor, gana, y en el más grande pierde |

«Empate»: la diferencia puede ser azar, por la prueba de los signos o, en la que dibuja, por el margen del 95 %.

## La que escribe

| Qué se midió | Casos | Sale | Con qué se compara | Gana |
|---|---|---|---|---|
| Parecido a su letra, 100 pasos después de una herida | 2.304 | 80 % | recién herida, 60 %; si solo practicó crecer, 55 % | la red |
| Lo mismo, 1.900 pasos después | 2.304 | 80 % | sin la regla de dormirse, 65 % | la regla, escrita a mano |
| Letras que acaban al 90 % o más | 2.304 | 725 | antes de la herida, 1.502 | nadie: se cura en parte |

Que la letra dure lo hace una regla, no la red. No se ha medido contra redes de otros. [Todo lo medido](resultados/la-que-escribe.md).

## La que anda

| Qué se midió | Casos | Sale | Con qué se compara | Gana |
|---|---|---|---|---|
| Velocidad, si se le pide 1 m/s | 192 | 0,90 m/s | dos marchas que se turnan, 0,95 m/s | las marchas |
| Levantarse y andar, si empieza volcada | 192 | 184 | las dos marchas, 187 | empate |
| Volver a montarse, desmontada entera | 100 | 100, en 6,7 s | una fórmula, 100, en 9,6 s | la red, por rápida |
| Andar con otros cuerpos, sorteados | 192 | 167 | las marchas, 183 | las marchas |
| Llegar por suelo roto, en tres patas | 384 | 349 | otra fórmula, 95 | la red |
| Uno más difícil, con todas las patas | 192 | 11 | la misma, 24 | la fórmula; con la regla escrita antes, empate |

Para andar no hace falta una red. Nacida con tres patas, la red anda 52 de 192. La del suelo roto es otra versión, y ese es el suelo donde más se separan: en la prueba escrita antes, 197 y 131 de 384, y con las tres patas a un lado, empate. Todo es simulado. [Todo lo medido](resultados/la-que-anda.md).

## La que dibuja

| Qué se midió | Casos | Sale | Con qué se compara | Gana |
|---|---|---|---|---|
| Adivinar qué es, a medio dibujo | 5.120 | 55 % | buscar el más parecido, 29,2 % | la red |
| Que se reconozca lo que termina, eligiendo entre 48 las dos | 376 | 84,6 % | sketch-rnn, 70,5 % | la nuestra |
| Lo mismo, contra un solo intento suyo, su mejor modo | 376 | 84,6 % | sketch-rnn, 74,2 % | la nuestra |
| Lo mismo, si elige la nuestra en las dos | 752 | 83,9 % | sketch-rnn, 82,4 % | empate |
| Lo mismo, con un intento cada una | 752 | 79,1 % | sketch-rnn, 75,3 % | empate |

Contra sketch-rnn son las 94 cosas que tienen las dos. Revisores de IA dicen a ciegas qué ven. Gana por elegir mejor: en cuánto se reconoce lo que dibujan, según ellos, no se ve diferencia. De la variedad perdida practicando con premio ha recuperado casi dos tercios, con un intento. Ninguna persona ha votado. [Todo lo medido](resultados/la-que-dibuja.md).

## La que caza

| Qué se midió | Casos | Sale | Con qué se compara | Gana |
|---|---|---|---|---|
| Cazar a una presa perfecta, el doble de rápida | 480 | 479 | una buena regla a mano, 464 | la red |
| Lo mismo, contra otra regla más lista | 480 | 479 | esa, 476 | empate |
| Las mismas dos, en otros 30 mundos | 480 | 477 | la más lista, 464 | la red |
| La red, mirando un solo paso | 480 | 447 | la primera regla, que mira lo mismo, 464 | la regla |
| Otra red, en un mundo que no podemos resolver | 240 | 211 | nuestra mejor regla, 173 | la red |
| Allí, contra una presa entrenada para escaparse | 240 | 177 | la regla, contra la suya, 132 | la red |
| La presa de siempre, en uno todavía mayor | 32 | 1 | la misma regla, 9 | la regla |

La red no se basta: necesita imaginar 1.200 futuros por jugada (en la página, con los números redondeados, gana 476); si cada cuerpo elige sin mirar ni un paso, gana 38. Se le da calculado el terreno que le queda a la presa; sin ese dato gana entre 398 y 415, menos que la regla. Contra una misma presa que practicó con la red, las dos empatan. No ha jugado contra personas. [Todo lo medido](resultados/la-que-caza.md).

## Repetido

**Entrenadas otra vez desde cero.** La que caza gana 473, 480 y 480 de 480. La que anda sale siempre peor, a 0,68, 0,75 y 0,69 m/s: la de la página es la mejor de cuatro. La que escribe, hasta la vuelta 30.000, se cura parecido de media, pero a los 100 pasos llegan al 90 % menos letras: 432 y 406; la nuestra, en esa vuelta, 714. La que dibuja, la del suelo roto y la del mundo mayor no se han repetido.

**Examinadas en otra máquina.** La que caza gana 477 en mundos nuevos; la que anda sale idéntica; la que dibuja da las mismas cifras. [Todo lo repetido](resultados/repetido.md).
