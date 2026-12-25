# La que caza, medida entera

<!-- Lo escribe herramientas/resultados.mjs. No editar a mano. -->

Contra una presa perfecta, el doble de rápida, gana 479 de 480. Una buena regla escrita a mano se le acerca, con 464, y otra más lista, con 476; sin imaginar futuros antes de moverse, la red se queda por debajo de las dos. Otra red, en un mundo mayor que no podemos resolver, saca más ventaja: 211 de 240, y nuestra mejor regla, 173. Contra una presa entrenada solo para escaparse de ella baja a 177, y ahí empata con esa regla, 157.

- [El examen](#el-examen)
- [Cuántos futuros imagina](#cuántos-futuros-imagina)
- [¿Qué pone la red y qué pone imaginar?](#qué-pone-la-red-y-qué-pone-imaginar)
- [Qué pone cada parte de la que caza](#qué-pone-cada-parte-de-la-que-caza)
- [Contra una regla que mira qué contestará la presa](#contra-una-regla-que-mira-qué-contestará-la-presa)
- [El juego, resuelto entero](#el-juego-resuelto-entero)
- [Qué se quita y qué pasa](#qué-se-quita-y-qué-pasa)
- [Cuánto acierta el anillo](#cuánto-acierta-el-anillo)
- [En un mundo que no podemos resolver](#en-un-mundo-que-no-podemos-resolver)
  - [Contra una presa que solo practicó escaparse](#contra-una-presa-que-solo-practicó-escaparse)
- [Dónde falla](#dónde-falla)

Las cuatro, en corto, en [Resultados](../RESULTADOS.md).

![Partidas ganadas según los futuros](../figuras/futuros.svg)

## El examen

**¿Caza a quien huye jugando perfecto?**

- 480 partidas en 30 mundos que no había visto. La presa corre el doble y juega con la solución exacta. Límite de un minuto.
- Quedan fuera los mundos de más de 158 sitios, uno de cada seis de los que salen del generador. Las semillas se eligieron antes de mirarlas.
- Con los mismos mundos se hicieron después las demás comparaciones, y ninguna sirvió para cambiar la red.
- Los segundos son la media de las partidas que gana.

| Quién juega | Gana | Segundos de media |
|---|---|---|
| La red, imaginando 1.200 futuros antes de moverse | 479 de 480 | 14,4 |
| Sin red ni imaginación: una buena regla escrita a mano | 464 de 480 | 17,9 |
| La misma red sola, sin imaginar: cada cuerpo elige por su cuenta | 38 de 480 | 29,7 |
| Sin red: los tres van directos a por ella | 0 de 480 | no la caza |

- Unas cazadoras perfectas tardarían 8,1 segundos de media.
- Al calcular cuánto falta para cazarla se equivoca en 0,78 segundos de media (1.440 situaciones). Contestando siempre «8 segundos» se equivocaría en 1,22.

## Cuántos futuros imagina

Un futuro es una simulación de la búsqueda, como en AlphaZero: avanza unas jugadas, llega a una posición nueva y la red dice qué espera de ella. No se juega hasta el final. Un turno son 0,2 segundos.

| Futuros por movimiento | Gana | Segundos |
|---|---|---|
| 0 | 38 de 480 | 29,7 |
| 10 | 200 de 480 | 27,5 |
| 50 | 384 de 480 | 24,2 |
| 200 | 460 de 480 | 17,8 |
| 1.200 | 479 de 480 | 14,4 |
| 5.000 | 479 de 480 | 13,6 |

## ¿Qué pone la red y qué pone imaginar?

|  | Futuros | Gana | Segundos |
|---|---|---|---|
| La red e imaginar | 1.200 | 479 de 480 | 14,4 |
| Una buena regla escrita a mano, sin imaginar | 0 | 464 de 480 | 17,9 |
| Imaginar 1.200 futuros con una regla parecida | 1.200 | 440 de 480 | 22,7 |
| La red mirando un solo paso: el mismo trato que la regla | 0 | 447 de 480 | 22,3 |
| La red sola: cada cuerpo elige por su cuenta | 0 | 38 de 480 | 29,7 |
| Imaginar con la red sin entrenar | 1.200 | 0 de 480 |  |
| Imaginar a ciegas: sin red ni regla para valorar | 1.200 | 0 de 480 |  |
| Directas a por ella | 0 | 0 de 480 |  |

- La regla a mano: en cada turno, la jugada de las tres que menos sitios le deja a la presa y más cerca las pone, sin repetir situación.
- Gana más sin imaginar que imaginando.
- El peso de la que no imagina se eligió en otros mundos. La que imagina pesa distinto las distancias: es la mejor de tres versiones probadas en estos mismos.

La regla está en `decide/entrenamiento/mano.h`, y sus partidas, una a una, en `decide/entrenamiento/medidas/` (`unpaso/` y `mano/`).

## Qué pone cada parte de la que caza

La búsqueda necesita dos cosas: qué jugadas mirar primero (las preferencias) y cuánto falta para cazar (el valor). Las dos las puede poner la red o la regla a mano. Las mismas 480 partidas:

| Preferencias | Valor | Futuros | Gana | Segundos de media, si gana |
|---|---|---|---|---|
| todas iguales | la regla, 1 y 1 | 1.200 | 440 de 480 | 22,7 |
| todas iguales | la regla, 1 y 0,6 | 1.200 | 426 de 480 | 22,5 |
| todas iguales | la red | 1.200 | 446 de 480 | 23,1 |
| la regla, 1 y 1 | la regla, 1 y 1 | 1.200 | 465 de 480 | 17,5 |
| la regla, 1 y 0,6 | la regla, 1 y 0,6 | 1.200 | 462 de 480 | 18,0 |
| la red | la regla, 1 y 1 | 1.200 | 470 de 480 | 15,8 |
| la red | la regla, 1 y 0,6 | 1.200 | 474 de 480 | 15,9 |
| la regla, 1 y 1 | la red | 1.200 | 476 de 480 | 15,4 |
| la regla, 1 y 0,6 | la red | 1.200 | 478 de 480 | 16,3 |
| la red | la red | 1.200 | 479 de 480 | 14,4 |
| ninguna: compara todas las jugadas de golpe | la regla, 1 y 0,6 | 0 | 464 de 480 | 17,9 |
| ninguna: compara todas las jugadas de golpe | la red | 0 | 447 de 480 | 22,3 |

- Los dos números de la regla son lo que pesa cada cosa que suma: a cuántos sitios llega la presa antes que nadie y lo lejos que están las tres. Los de la que se guía a sí misma se eligieron en otros mundos, 1 y 0,6: por eso citamos la de 462.
- Sin preferencias no llega ninguna de las dos. Con ellas, basta con que la red ponga una de las dos partes para quedarse muy cerca de la red entera, y la diferencia es de pocas partidas: no se puede decir cuál pone más.
- A la regla, imaginar no le ayuda ni guiando ella la búsqueda.

Las partidas, una a una, en [`resultados/rivales/`](../../resultados/rivales/LEEME.md).

## Contra una regla que mira qué contestará la presa

| Sin imaginar, mirando qué contestará la presa | En el examen | Segundos | En otros 30 mundos |
|---|---|---|---|
| no lo mira | 464 de 480 | 17,9 | 433 de 480 |
| lo mira, peso 0,3 y 16 jugadas | 465 de 480 | 15,5 | 451 de 480 |
| lo mira, peso 0,6 y 16 jugadas | 474 de 480 | 15,4 | 448 de 480 |
| lo mira, peso 1 y 16 jugadas | 476 de 480 | 15,4 | 464 de 480 |
| lo mira, peso 0,1 y 256 jugadas | 471 de 480 | 15,0 | 456 de 480 |

Es una regla que se escribió después, para el mundo grande. El peso es lo que cuenta estar cerca frente al terreno, y las jugadas, cuántas compara. En esos otros 30 mundos la red gana 477.

- El de peso 0,3 es el que ya llevaba en el mundo grande. Los dos siguientes se probaron en el propio examen.
- Después se afinó en otros mundos, con 21 ajustes y 320 partidas. Los dos mejores empatan: el de peso 1 y 16 jugadas y el de peso 0,1 y 256, con 317. La red, ahí, gana 319.
- Así que el de 476 es el mejor de los cuatro ajustes que han pasado por el examen. Comparar más jugadas, que en el mundo grande la mejora mucho, aquí no.

## El juego, resuelto entero

Para saber si juega bien se ha resuelto el juego entero en cada mundo del examen: 138 millones de situaciones de media. Con tres cuerpos bien llevados la presa cae siempre. Con dos, en 29 de los 30 mundos se escapa desde más del 91 % de las posiciones, si mueve ella primero. En 1, dos bastan.

## Qué se quita y qué pasa

| Decisión | Qué se mide | Con | Sin | Unidad | Casos |
|---|---|---|---|---|---|
| Antes de cada movimiento imagina 1.200 futuros con su propia red y elige con lo que ve | partidas ganadas a la presa perfecta | 479 | 38 | partidas ganadas de 480 | 480 |
| Darle calculado el terreno que le queda a la presa antes de que la corten | partidas ganadas a la presa perfecta | 479 | 409 | partidas ganadas de 480 | 480 |
| Una regla dada a mano: repetir una situación cuenta como no cazarla nunca | partidas ganadas a la presa perfecta | 479 | 396 | partidas ganadas de 480 | 480 |

*Antes de cada movimiento imagina 1.200 futuros con su propia red y elige con lo que ve.* Sin imaginar, cada cuerpo elige por su cuenta. Mirando un solo paso, con las tres a la vez, la misma red gana 447.

*Darle calculado el terreno que le queda a la presa antes de que la corten.*

- Son siete redes entrenadas desde cero. Con el dato, 479, 473, 480 y 480; sin él, 409, 415 y 398.
- Hubo otra antes, sin él, que ganó 266: se había entrenado menos y no cuenta.

## Cuánto acierta el anillo

En la película, un anillo marca el sitio donde más de los futuros que imagina acaban en caza. Se apuntó justo antes de cada movimiento de la presa, con el motor de la página a la velocidad de la película, en las 480 salidas del examen. Acierta si la caza en esa casilla o en una pegada. El criterio se escribió antes de medir, aunque se subió a la vez que los resultados.

| Segundos | Cuando de verdad faltaban, acierta | La casilla exacta | Diciendo «donde está ahora» | Cuando el anillo dice que faltan, acierta |
|---|---|---|---|---|
| 1 | 81 % | 24 % | 52 % | 79 % |
| 2 | 69 % | 22 % | 14 % | 58 % |
| 3 | 56 % | 18 % | 6 % | 41 % |
| 4 | 43 % | 14 % | 6 % | 27 % |
| 5 | 36 % | 12 % | 5 % | 23 % |
| 6 | 27 % | 10 % | 2 % | 18 % |
| 7 | 22 % | 7 % | 1 % | 16 % |
| 8 | 19 % | 6 % | 2 % | 16 % |

Es contra la presa perfecta, que a esa velocidad se le escapó en 3 partidas. «Cuando de verdad faltaban» mira hacia atrás, desde la caza. «Cuando el anillo dice que faltan» es lo que ve quien está mirando, que solo sabe lo que dice el anillo: desde 3 segundos, la mayoría de las veces falta más. Cuando dice cinco, la mitad de las veces faltan más de 7,6. Esa columna se añadió después de medir.

Antes de medir escribimos que lo separaríamos por tramos: menos de 1 segundo, de 1 a 2, y así hasta más de 8. La tabla es otra cosa: lo que pasa justo a esos segundos. Por tramos, que se contaron después, el anillo acierta el 87, 77, 63, 50, 40, 33, 27, 20 y 13 % de las veces, y «donde está ahora», el 85, 32, 9, 6, 6, 3, 2, 1 y 1 %. En las dos últimas jugadas de la presa gana decir «donde está ahora»: a 0,2 segundos, 100 % contra 95 %; a 0,4, 91 % contra 85 %.

Los segundos que dice el anillo también fallan. A dos de la caza, nueve de cada diez veces se equivoca en 0,4 como mucho; a cinco, en 2,0, y a ocho, en 4,0.

De lejos falla más de lo que acierta, y por eso lo rehace en cada jugada. Contra la presa de la película, que mueve la misma red, dos segundos antes acierta el 71 %, y cuando dice que faltan dos, el 65 %. Programas y partidas, en [`decide/entrenamiento/anillo/`](../../decide/entrenamiento/anillo/LEEME.md).

## En un mundo que no podemos resolver

- Es otra red, entrenada desde cero para esto: seis cazadoras contra una presa el triple de rápida, en mundos de 30 por 18 casillas. Guardar la respuesta de todas las posiciones, como en el examen de arriba, serían miles de billones.
- Aquí no hay presa perfecta: la mueve la misma red, imaginando 400 futuros.
- Son 240 partidas en 60 mundos nuevos, con las mismas salidas para todas y dos minutos de límite.
- El criterio se escribió antes y el examen se pasó una vez. Repetido después en otra máquina, las partidas de la red y de las dos reglas que miran qué contestará la presa duran los mismos turnos.
- La regla se afinó después del examen, porque un jurado de IA vio que no le habíamos dado el mismo trato que a la red. Dos búsquedas en otros mundos, con 14 ajustes cada una, eligieron el mismo: compara 256 jugadas, y no 16. Al empezar la segunda ya se sabía, por el propio examen, que comparar más ayudaba. Por el examen han pasado cuatro ajustes, que cazan 143, 141, 165 y 173. Se cita el que más, que es el que eligieron las dos. Comparar todavía más jugadas no ayuda: en los mundos de esas búsquedas, con 512 caza 66 de 96, con 1.024, 67, y con 256, 77.

| Quién caza | En dos minutos | En uno | Segundos de media, si la caza |
|---|---|---|---|
| La red, imaginando 1.200 futuros | 211 de 240 | 174 | 44 |
| Nuestra mejor regla a mano: mira qué contestará la presa | 173 de 240 | 112 | 51 |
| La misma regla, antes de afinarla | 143 de 240 | 89 | 55 |
| Una regla anterior, que no lo mira | 99 de 240 | 53 | 59 |
| La anterior, imaginando 1.200 futuros | 41 de 240 | 20 | 61 |
| La red, mirando un solo paso | 36 de 240 | 10 | 78 |
| La red, sin imaginar | 1 de 240 | 1 | 42 |

| Salida a salida, quién la caza | Partidas |
|---|---|
| Solo la red | 52 |
| Solo la regla | 14 |
| Las dos | 159 |
| Ninguna | 15 |

| Quién mueve a la presa | La red | La mejor regla |
|---|---|---|
| La misma red, imaginando 400 futuros | 211 de 240 | 173 de 240 |
| Una red anterior | 235 de 240 | 208 de 240 |
| Un programa que busca sin red | 240 de 240 | 240 de 240 |

| Casillas del mundo | La red | La mejor regla |
|---|---|---|
| 26 por 16 | 32 de 32 | 29 de 32 |
| 30 por 18 | 211 de 240 | 173 de 240 |
| 34 por 20 | 17 de 32 | 15 de 32 |
| 42 por 26 | 1 de 32 | 9 de 32 |

Cuanto mayor es el mundo, más se le escapa. En los de 26 por 16 y de 34 por 20 la diferencia puede ser azar: es un empate. En el mayor gana la regla. Sin imaginar no caza casi ninguna. La red se ha entrenado una sola vez, y no sabemos cuántas de las que se escapan se podían cazar. Los programas, las partidas una a una y lo que se probó antes, en [`decide/entrenamiento/grande/`](../../decide/entrenamiento/grande/LEEME.md).

### Contra una presa que solo practicó escaparse

A la presa de este mundo la mueve la misma red que caza, y nadie había intentado de verdad ganarle. Lo pidieron tres jueces de IA. Se entrenaron dos presas, cada una contra unas cazadoras que no cambian: una, contra la red; otra, contra nuestra mejor regla. La misma receta para las dos y las mismas 240 salidas, con el criterio escrito antes.

| Quién caza, en dos minutos | A la presa de siempre | A la que practicó contra la red | A la que practicó contra la regla |
|---|---|---|---|
| La red | 211 de 240 | 177 de 240 | 210 de 240 |
| La mejor regla | 173 de 240 | 157 de 240 | 132 de 240 |

Salida a salida, con la prueba de los signos. El criterio dice que por encima de p = 0,01 es un empate:

| Se comparan | Caza la primera | La segunda | Solo la primera | Solo la segunda | Qué sale |
|---|---|---|---|---|---|
| La red contra la presa de siempre, y contra la suya | 211 | 177 | 40 | 6 | la suya se escapa más |
| La regla contra la presa de siempre, y contra la suya | 173 | 132 | 67 | 26 | la suya se escapa más |
| La red contra la suya, y la regla contra la suya | 177 | 132 | 64 | 19 | la red caza más |
| Las dos contra la presa que practicó con la red | 177 | 157 | 50 | 30 | empate |
| Las dos contra la presa que practicó con la regla | 210 | 132 | 84 | 6 | la red caza más |
| La red contra la presa de siempre, y contra la que practicó con la regla | 211 | 210 | 10 | 9 | empate |

- La red pierde 34 cazas y la regla 41. Cada una contra la presa que la estudió, la red sigue por delante. Pero contra la que estudió a la red, las dos empatan.
- No son presas perfectas. Es un entrenamiento de cada una, de hora y media, y puede que con más práctica se escaparan más. Parten de los pesos de la presa de siempre, que se crio jugando contra esta misma red.
- Un primer intento, con otra receta, no aprendía nada en 20 minutos y se tiró.
- La red no ha vuelto a practicar contra la presa nueva: no sabemos si aprendería a cazarla.
- La idea no es nuestra: entrenar a un rival contra una red que no cambia es de [Gleave y otros (2020)](https://arxiv.org/abs/1905.10615), y contra programas de go, de [Wang, Gleave y otros (2023)](https://arxiv.org/abs/2211.00241).

Los programas, el criterio y las partidas, en [`decide/entrenamiento/grande/presa/`](../../decide/entrenamiento/grande/presa/LEEME.md).

## Dónde falla

- 1 de 480 partidas se le escapó: un minuto rondándola sin cerrar.
- Caza, pero no por el camino más corto: tarda 14,4 segundos de media y bastaban 8,1.
- Cree que juega mejor de lo que juega: antes de empezar calcula 8,7 segundos y tarda 14,4. En el 92 % de las partidas dice de menos.
- Al calcular cuánto quedaría si los dos jugaran perfecto falla 0,8 segundos de media. Respondiendo siempre 8 se fallaría 1,2: acierta, pero no por mucho.
- Seguir entrenando la red entera la empeoró: de 471 partidas ganadas de 480 a 344 y 426, los dos intentos que se midieron en el examen entero. Salió de ahí congelando lo que ya sabía ver y afinando solo cómo elige y cómo calcula el tiempo: en las 470 partidas que ganan las dos, tarda 14,2 segundos en vez de 17,7.
- En el mundo grande de la película, la salida está elegida: la regla, en dos minutos, no la caza, y la red sí, en menos de 25 segundos, para que quepa en la escena. En el examen, de 240 salidas, solo la red caza en 52 y solo la regla en 14, y la red tarda 44 segundos de media. En la película, el mundo grande va a más del doble de velocidad: el rótulo cuenta segundos de partida.
- No se ha medido contra personas.
- Las cifras son del programa de medir. Tal como corre en la página, con los números redondeados a 16 bits, gana 476 de 480.
- El resultado se mueve unas pocas partidas según cómo redondee el procesador: 479 aquí, 474 compilado de otra forma.
- En la animación, la salida se elige para que la caza dure poco, y empieza a imaginar cuando calcula que le falta poco. En el examen no: las tres salen al azar y la presa, donde más aguanta.
- La presa que huye sola en la animación la mueve la misma red, imaginando. La presa perfecta solo está en el examen.
- Solo conoce este juego, en mundos de este tamaño.
- Las partidas del entrenamiento no se pueden repetir iguales: se usó la hora como semilla.
