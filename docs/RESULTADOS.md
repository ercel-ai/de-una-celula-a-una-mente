# Resultados

<!-- Lo escribe herramientas/resultados.mjs. No editar a mano. -->

Cuatro redes pequeñas, cada una contra lo mejor que supimos hacer sin ella, o sin alguna de sus partes. Las cifras salen de las medidas guardadas; lo demás, en los anexos.

|  | Qué hace | ¿Funciona? | ¿Gana a su rival? |
|---|---|---|---|
| Escribe | Hace crecer una letra y la recompone | Se cura en parte | Solo se compara con ella misma, sin alguna parte |
| Anda | Mueve un cuerpo hecho de piezas | En llano, sí. En colinas casi se para uno de cada tres; en escalones, dos de cada cinco | No: dos marchas escritas a mano andan más deprisa |
| Dibuja | Termina lo que empiezas | Sí | A la red de Google, si las dos eligen entre 48. Con un intento, empatan |
| Caza | Rodea con tres cuerpos a una presa más rápida | Sí | A una buena regla a mano, sí. Con otra más lista empata en el examen y gana en otros mundos. Otra red, en un mundo mayor, gana; si crece un poco más, empata, y en el más grande pierde |

«Empate» es que la diferencia puede ser azar: por la prueba de los signos o, en la que dibuja, por el margen del 95 %.

## La que escribe

| Qué se midió | Casos | Sale | Con qué se compara | Gana |
|---|---|---|---|---|
| Parecido a su letra, 100 pasos después de una herida | 2.304 | 80 % | recién herida, 60 %; si solo practicó crecer, 55 % | la red |
| Lo mismo, 1.900 pasos después | 2.304 | 80 % | sin la regla de dormirse, 65 % | la regla, escrita a mano |
| Letras que acaban al 90 % o más | 2.304 | 725 | antes de la herida, 1.502 | nadie: se cura en parte |

Que la letra dure lo hace una regla que duerme las células, no la red. No se ha medido contra redes de otros. [Todo lo medido](resultados/la-que-escribe.md).

## La que anda

| Qué se midió | Casos | Sale | Con qué se compara | Gana |
|---|---|---|---|---|
| Velocidad, si se le pide 1 m/s | 192 | 0,90 m/s | dos marchas que se turnan, 0,95 m/s | las marchas |
| Levantarse y andar, si empieza volcada | 192 | 184 | las dos marchas, 187 | empate |
| Volver a montarse, desmontada entera | 100 | 100, en 6,7 s | una fórmula, 100, en 9,6 s | la red, por rápida |
| Andar con otros cuerpos, sorteados | 192 | 167 | las marchas, 183 | las marchas |

No demuestra que para esto haga falta una red. Las marchas llevan aquí el mismo azar en los gestos que ella, pero tienen un reloj común y más pistas. Con solo tres patas, que sí practicó, la red anda 52 de 192. Es una física simulada, no un robot. [Todo lo medido](resultados/la-que-anda.md).

## La que dibuja

| Qué se midió | Casos | Sale | Con qué se compara | Gana |
|---|---|---|---|---|
| Adivinar qué es, a medio dibujo | 5.120 | 55,1 % | buscar el más parecido entre un millón, 29,2 % | la red |
| Que se reconozca lo que termina, eligiendo entre 48 las dos | 376 | 81,6 % | sketch-rnn, 70,7 % | la nuestra |
| Lo mismo, con un intento cada una | 752 | 77 % | sketch-rnn, 75,1 % | empate |
| Lo mismo, con un intento, según el juez de fotos | 752 | 84,2 % | sketch-rnn, 76,5 % | la nuestra |
| Practicar con premio: con un intento, según el juez de fotos | 1.024 | 86,5 % | antes de practicar, 64,6 % | la de ahora |

En las filas segunda y tercera, revisores de IA dicen qué ven sin saber de quién es. El juez de fotos es otra red nuestra, que acierta el 79,8 % de los dibujos de personas; con un intento la da por mejor, pero le pone notas más altas que los revisores, y nos quedamos con el empate. Practicando con premio perdió variedad: los finales de un mismo comienzo se parecen más. A medio dibujo, de los que el juego de Google descartó solo acierta el 19,8 %. Ninguna persona ha votado. [Todo lo medido](resultados/la-que-dibuja.md).

## La que caza

| Qué se midió | Casos | Sale | Con qué se compara | Gana |
|---|---|---|---|---|
| Cazar a una presa perfecta, el doble de rápida | 480 | 479 | una buena regla a mano, 464 | la red |
| Lo mismo, contra otra regla más lista | 480 | 479 | esa, 476 | empate |
| Las mismas dos, en otros 30 mundos | 480 | 477 | la más lista, 464 | la red |
| La red, mirando un solo paso | 480 | 447 | la primera regla, que mira lo mismo, 464 | la regla |
| Otra red, en un mundo que no podemos resolver | 240 | 211 | nuestra mejor regla, 173 | la red |
| Lo mismo, en uno todavía mayor | 32 | 1 | la misma regla, 9 | la regla |

La red no se basta: necesita imaginar 1.200 futuros por jugada (en la página, con los números redondeados, gana 476), y si cada cuerpo elige por su cuenta, sin mirar ni un paso, gana 38. Además se le da calculado el terreno que le queda a la presa. Sin ese dato gana entre 398 y 415, menos que la regla. No ha jugado contra personas. [Todo lo medido](resultados/la-que-caza.md).

## Repetido

**Entrenadas otra vez desde cero.** La que caza gana 473, 480 y 480 de 480. La que anda sale siempre peor, a 0,68, 0,75 y 0,69 m/s: la de la página es la mejor de cuatro. La que escribe, repetida hasta la vuelta 30.000, se cura parecido de media, pero a los 100 pasos llegan al 90 % menos letras: 432 y 406, y con la nuestra, en esa vuelta, 714. La que dibuja y la red del mundo mayor no se han repetido.

**Examinadas en otra máquina.** La que caza gana 477 en mundos nuevos; la que anda sale idéntica; la que dibuja da las mismas cifras. [Todo lo repetido](resultados/repetido.md).
