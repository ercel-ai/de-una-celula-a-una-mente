# Qué pone cada parte de la que caza

La red hace dos cosas dentro de la búsqueda: dice qué jugadas mirar primero (sus preferencias) y cuánto falta para cazar en cada situación (su valor). La regla escrita a mano (`decide/entrenamiento/mano.h`) también puede hacer las dos. Aquí se cambian de una en una, en las mismas 480 partidas contra la misma presa perfecta y con 1.200 futuros por movimiento.

| Preferencias | Valor | Gana, de 480 | Segundos de media |
|---|---|---|---|
| todas iguales | la regla | 440 | 22,7 |
| todas iguales | la red | 446 | 23,1 |
| la regla | la regla | 462 | 18,0 |
| la red | la regla | 470 | 15,8 |
| la red | la red | **479** | 14,4 |

Lo que más pone la red son sus preferencias. Con ellas, la regla pasa de 440 a 470. Con las de la regla, a 462.

Y sin imaginar, comparando de golpe todas las jugadas de las tres:

| Quién compara | Gana, de 480 | Segundos de media |
|---|---|---|
| la regla | 464 | 17,9 |
| la red | 447 | 22,3 |
| la regla, contando con la mejor respuesta de la presa | 353 | 24,8 |

Sigue siendo verdad que a la regla imaginar no le ayuda: 462 en el mejor de los casos, y 464 sin imaginar. Mirar un movimiento más la estropea.

**Ajustes.** Lo que la regla se fía de sus propias preferencias se eligió en otros mundos (semillas 777 y 778, en `ajuste/`): el mejor de ocho pares, 306 de 320. En esos mismos mundos la regla sin imaginar gana 304. La mezcla de las preferencias de la red con el valor de la regla no se ajustó: lleva los pesos de la regla que imagina, 1 y 1.

**De dónde sale.** Un juez de IA encontró que la tercera fila estaba programada y sin publicar. Las demás se midieron a la vez. Las filas de 440 y 479 son las de `decide/entrenamiento/medidas/` (`mano/` y `examen/`).

```
./mide.sh           # las partidas, una a una, en un cuarto de hora con cuatro núcleos
AJUSTE=1 ./mide.sh ajuste
```
