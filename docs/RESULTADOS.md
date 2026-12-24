# Resultados

<!-- Lo escribe herramientas/resultados.mjs. No editar a mano. -->

Cuatro redes pequeñas, cada una medida contra lo mejor que supimos hacer sin ella, o sin alguna de sus partes. Todas las tablas, las condiciones y los fallos, en los anexos.

|  | Qué hace | ¿Funciona? | ¿Gana a su rival? |
|---|---|---|---|
| Escribe | Hace crecer una letra y la recompone si se rompe | Se cura en parte | Solo se compara con ella misma, sin alguna de sus partes |
| Anda | Mueve un cuerpo hecho de piezas | Sí | No: dos marchas escritas a mano andan más deprisa |
| Dibuja | Termina lo que empiezas a dibujar | Sí | A la red de Google, si las dos eligen entre 48. Con un solo intento, no |
| Caza | Rodea con tres cuerpos a una presa más rápida | Sí | A una regla escrita a mano, por poco. Otra red, en un mundo mayor, de largo |

## La que escribe

| Qué se midió | Casos | Sale | Con qué se compara | Gana |
|---|---|---|---|---|
| Parecido a su letra, 100 pasos después de una herida | 2.304 | 80 % | recién herida, 60 %; si solo practicó crecer, 55 % | la red |
| Lo mismo, 1.900 pasos después | 2.304 | 80 % | sin la regla de dormirse, 65 % | la regla, escrita a mano |
| Letras que acaban en un 90 % o más | 2.304 | 746 | antes de la herida, 1.503 | nadie: se cura en parte |

No demuestra que la red aprendiera a durar: lo hace una regla que duerme las células. Tampoco se ha medido contra redes de otros. [Todo lo medido](resultados/la-que-escribe.md).

## La que anda

| Qué se midió | Casos | Sale | Con qué se compara | Gana |
|---|---|---|---|---|
| Velocidad, si se le pide 1 m/s | 192 | 0,9 m/s | dos marchas que se turnan, 0,95 m/s | las marchas |
| Levantarse y andar, si empieza volcada | 192 | 184 | las dos marchas, 187 | las marchas |
| Volver a montarse, desmontada entera | 100 | 100, en 6,7 s | una fórmula, 100, en 9,6 s | la red, por rápida |
| Andar con otros cuerpos, sorteados | 192 | 167 | las marchas, 183 | las marchas |

No demuestra que para esto haga falta una red. Las marchas llevan aquí el mismo azar en los gestos que ella, pero tienen un reloj común y más pistas. Y es una física simulada, no un robot. [Todo lo medido](resultados/la-que-anda.md).

## La que dibuja

| Qué se midió | Casos | Sale | Con qué se compara | Gana |
|---|---|---|---|---|
| Adivinar qué es, a medio dibujo | 5.120 | 54,9 % | buscar el más parecido entre un millón, 29,2 % | la red |
| Que se reconozca lo que termina, eligiendo entre 48 las dos | 752 | 80,3 % | sketch-rnn, 74,5 % | la nuestra |
| Lo mismo, con un intento cada una | 752 | 55,3 % | sketch-rnn, 77,3 % | sketch-rnn |
| Nuestros 48 contra su único intento | 752 | 80,3 % | sketch-rnn, 77,3 % | empate |
| Nuestros 48 contra los 48 de Google, eligiendo siempre la nuestra | 752 | 80,3 % | sketch-rnn, 90,2 % | sketch-rnn |
| Dibujar mejor que nuestra primera red, a ciegas | 384 | 359 votos | la primera, 25 | la de ahora, según otras IA |

No demuestra que guste más a las personas: a ciegas votan otras IA. Trazo a trazo dibujan mejor las redes de Google, una para cada cosa; la nuestra gana por saber elegir. [Todo lo medido](resultados/la-que-dibuja.md).

## La que caza

| Qué se midió | Casos | Sale | Con qué se compara | Gana |
|---|---|---|---|---|
| Cazar a una presa perfecta, el doble de rápida | 480 | 479 | una regla a mano, 464; otra más lista, 476 | la red, por poco |
| Lo mismo, sin imaginar: mirando un solo paso | 480 | 447 | la primera regla, que también mira uno, 464 | la regla |
| Otra red, en un mundo mayor que no podemos resolver | 240 | 211 | nuestra mejor regla, 143 | la red |
| Lo mismo, en uno todavía mayor | 32 | 1 | la misma regla, 5 | ninguna: casi todas se escapan |

No demuestra que la red se baste: necesita imaginar 1.200 futuros por jugada, y se le da calculado el terreno que le queda a la presa. Sin ese dato gana entre 398 y 415, menos que la regla. No ha jugado contra personas. [Todo lo medido](resultados/la-que-caza.md).

## Repetido

**Entrenadas otra vez desde cero.** La que caza sale casi igual: gana 473, 480 y 480 de 480. La que anda sale siempre peor, a 0,68, 0,75 y 0,69 m/s: la de la página es la mejor de cuatro. La que escribe, repetida solo en parte, se cura parecido, y la que dibuja no se ha repetido.

**Segunda medida.** En otra máquina y con los motores recompilados, la que caza gana 477 de 480 en mundos nuevos, y los exámenes de la que anda y la que dibuja salen iguales, byte a byte. La que escribe no entró. [Todo lo repetido](resultados/repetido.md).

Las cifras salen de los `datos.js` de cada carpeta, los mismos que enseña la página, y de las medidas guardadas junto a cada programa.
