# La que caza

| | |
|---|---|
| Qué hace | Mueve tres cuerpos que corren la mitad que su presa y la rodean |
| Tipo | Una red que valora la situación y una búsqueda en árbol que imagina futuros con ella |
| Tamaño | 48.800 números (98 kB; 130 en la página, que los lleva como texto) |
| Aprendió con | 41.422 partidas contra sí misma, en mundos generados al azar. No ha visto jugar a nadie |
| Entrenamiento | Desde cero, 34 minutos en la línea que acaba en esta red. Con lo descartado, más de una hora. 4 núcleos |
| Examen | [Resultados](../docs/resultados/la-que-caza.md) |

**Dónde falla.** No caza por el camino más corto. Una regla escrita a mano, sin red ni búsqueda, gana 464 de las 480 partidas, y otra que mira además qué contestará la presa, hasta 476. A la primera la red le gana en partidas y en tiempo. Con la segunda empata en este examen, y en otros 30 mundos le gana, 477 a 464. En la página, con los números redondeados a 16 bits, gana 476 y no 479. El anillo que marca dónde la va a cazar acierta cuando ya la tiene cerca: dos segundos antes, 69 de cada 100 veces, y ocho segundos antes, 19. Cuando es él quien dice que faltan dos segundos, 58 ([`entrenamiento/anillo/`](entrenamiento/anillo/LEEME.md)). Solo conoce este juego y mundos de este tamaño. No se ha medido contra personas.

**Lo que se le da hecho.** Las reglas, las distancias entre sitios, quién llega antes a cada uno, el terreno que le queda a la presa, la forma del mundo alrededor de cada sitio y que volver a una situación ya vista es perder el tiempo. El terreno ayuda. <!--terreno-->Las que reciben el dato ganan 479, 473, 480 y 480 partidas de 480; las que no, 409, 415 y 398.<!--/terreno-->

**La otra red.** Para mundos que no podemos resolver, con seis cazadoras y una presa el triple de rápida, hay otra, entrenada desde cero: 79.378 números, unas 83.000 partidas y cuatro horas. Caza <!--grande-red-->211 de 240<!--/grande-red-->, y la mejor regla escrita a mano, <!--grande-regla-->173<!--/grande-regla-->. Falla más cuanto mayor es el mundo, y en los más grandes que se probaron gana la regla. A una presa que solo practicó escaparse de ella le caza 177, y ahí empata con la regla, 157. En [`entrenamiento/grande/`](entrenamiento/grande/LEEME.md).

**Ficheros.** En `entrenamiento/`: `cerebro.h` (red y derivadas), `arbol.h` (búsqueda), `exacto2.h` (solución exacta, solo para examinar), `mano.h` y `grande/mira.h` (las reglas escritas a mano con las que se compara), `entrena.cpp`, `medir.cpp`, `desde-cero.sh` (repetirlo). El detalle, en [`entrenamiento/LEEME.md`](entrenamiento/LEEME.md). Registros y órdenes, en [`entrenamiento/registros/ORDENES.md`](entrenamiento/registros/ORDENES.md).
