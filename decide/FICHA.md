# La que caza

| | |
|---|---|
| Qué hace | Mueve tres cuerpos que corren la mitad que su presa y la rodean |
| Tipo | Una red que valora la situación y una búsqueda en árbol que imagina futuros con ella |
| Tamaño | 48.800 números (98 kB; 130 en la página, que los lleva como texto) |
| Aprendió con | 41.422 partidas contra sí misma, en mundos generados al azar. No ha visto jugar a nadie |
| Entrenamiento | Desde cero, 34 minutos en la línea que acaba en esta red. Con lo descartado, más de una hora. 4 núcleos |
| Examen | [Resultados](../docs/RESULTADOS.md#la-que-caza) |

**Dónde falla.** No caza por el camino más corto. Solo conoce este juego y mundos de este tamaño. No se ha medido contra personas.

**Lo que se le da hecho.** Las reglas, las distancias entre sitios, quién llega antes a cada uno y que volver a una situación ya vista es perder el tiempo.

**Ficheros.** En `entrenamiento/`: `cerebro.h` (red y derivadas), `arbol.h` (búsqueda), `exacto2.h` (solución exacta, solo para examinar), `mano.h` (la regla escrita a mano con la que se compara), `entrena.cpp`, `medir.cpp`, `desde-cero.sh` (repetirlo). El detalle, en [`entrenamiento/LEEME.md`](entrenamiento/LEEME.md). Registros y órdenes, en [`entrenamiento/registros/ORDENES.md`](entrenamiento/registros/ORDENES.md).
