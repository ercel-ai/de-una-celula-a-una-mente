# Qué pone cada parte de la que caza

La red hace dos cosas dentro de la búsqueda: dice qué jugadas mirar primero (sus preferencias) y cuánto falta para cazar en cada situación (su valor). La regla escrita a mano (`decide/entrenamiento/mano.h`) también puede hacer las dos. Aquí están todas las mezclas, en las mismas 480 partidas contra la misma presa perfecta y con 1.200 futuros por movimiento.

La regla suma dos cosas: a cuántos sitios llega la presa antes que nadie y lo lejos que están las tres. Lo que pesa cada una se ha probado de dos maneras, 1 y 1, y 1 y 0,6.

| Preferencias | Valor | Pesos de la regla | Gana, de 480 | Segundos de media, si gana |
|---|---|---|---|---|
| todas iguales | la regla | 1 y 1 | 440 | 22,7 |
| todas iguales | la regla | 1 y 0,6 | 426 | 22,5 |
| todas iguales | la red | | 446 | 23,1 |
| la regla | la regla | 1 y 1 | 465 | 17,5 |
| la regla | la regla | 1 y 0,6 | 462 | 18,0 |
| la red | la regla | 1 y 1 | 470 | 15,8 |
| la red | la regla | 1 y 0,6 | 474 | 15,9 |
| la regla | la red | 1 y 1 | 476 | 15,4 |
| la regla | la red | 1 y 0,6 | 478 | 16,3 |
| la red | la red | | **479** | 14,4 |

Sin preferencias no llega ninguna de las dos. Con ellas, la regla en las dos partes gana 462 o 465; con la red en una de las dos, de 470 a 478, y con la red en las dos, 479. Ahí mandan pocas partidas. Comparando filas con los mismos pesos, 470 con 476 y 474 con 478, no se puede decir cuál de las dos partes pone más. En una versión anterior dijimos que eran sus preferencias. Faltaba medir la mezcla contraria, y un revisor de IA la midió.

Y sin imaginar, comparando de golpe todas las jugadas de las tres:

| Quién compara | Gana, de 480 | Segundos de media, si gana |
|---|---|---|
| la regla | 464 | 17,9 |
| la red | 447 | 22,3 |
| la regla, contando con la mejor respuesta de la presa | 353 | 24,8 |

Sigue siendo verdad que a la regla imaginar no le ayuda: con sus propias preferencias gana 462 o 465, y sin imaginar, 464.

**Ajustes.** Los pesos de la regla que se guía a sí misma se eligieron en otros mundos (semillas 777 y 778, en `ajuste/`): 1 y 0,6, y cuánto se fía de sus preferencias. Es la mejor de ocho versiones, 306 de 320, y por eso la que citamos es la de 462. En esos mismos mundos la regla sin imaginar gana 304. Las mezclas con la red no se ajustaron: llevan los pesos que ya había. La que cuenta con la respuesta de la presa, tampoco: lleva los de la que solo mira un movimiento, 1 y 0,6, y con otros quizá gane más.

**De dónde sale.** Un juez de IA encontró que la regla que se guía a sí misma estaba programada y sin publicar. Las demás se midieron a raíz de eso. Las filas de 440, 426 y 479 son las de `decide/entrenamiento/medidas/` (`mano/`, `mano06/` y `examen/`).

## La regla que mira qué contestará la presa

Se escribió después, para el mundo grande (`decide/entrenamiento/grande/mira.h`). Apunta las 16 jugadas que mejor dejan las cosas, mira a dónde puede ir la presa tras cada una y con qué le contestarían las tres, y elige la que menos deja en el peor caso. El peso es lo que cuenta estar cerca frente al terreno.

| Quién | En el examen, de 480 | Segundos | En otros 30 mundos, de 480 |
|---|---|---|---|
| la regla que no lo mira | 464 | 17,9 | 433 |
| la que lo mira, peso 0,3 | 465 | 15,5 | 451 |
| la que lo mira, peso 0,6 | 474 | 15,4 | 448 |
| la que lo mira, peso 1 | 476 | 15,4 | 464 |
| la red, imaginando 1.200 futuros | **479** | 14,4 | 477 |

El 0,3 es el que ya llevaba en el mundo grande. Los otros dos se probaron en el propio examen, así que 476 es la mejor de tres. Se queda a 3 partidas de la red en el examen y a 13 en los otros mundos. Las partidas, en `mira/` y en `otros-mundos/`; las de la red en esos otros mundos, en `decide/entrenamiento/medidas/otrosmundos/`.

## Repetirlo

```
./mide.sh           # las partidas, una a una, en media hora con cuatro núcleos
AJUSTE=1 ./mide.sh ajuste
MIRA=1 ./mide.sh mira           # la que mira qué contestará la presa
OTROS=1 ./mide.sh otros-mundos
```
