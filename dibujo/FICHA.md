# La que dibuja

| | |
|---|---|
| Qué hace | Mira el principio de un dibujo, adivina qué puede ser y lo termina de cientos de maneras |
| Tipo | Transformer de 6 capas y 192 de ancho que dibuja punto a punto |
| Tamaño | 2.570.827 números, casi todos a 6 bits. En la página, un carácter por número: 2,7 MB |
| Aprendió con | Garabatos sacados al azar de entre 20,2 millones, de 256 cosas, de Quick, Draw!, de Google (CC BY 4.0). Los 1.000 últimos de cada cosa no se entrenan |
| Entrenamiento | Desde cero, 78 minutos y 6,2 millones de dibujos vistos, menos de un tercio de ellos. 4 núcleos con AMX, sin tarjeta gráfica. La máquina hacía otras cosas a la vez, y por eso fue más despacio que en [Resultados](../docs/RESULTADOS.md#la-que-dibuja) |
| Examen | [Resultados](../docs/RESULTADOS.md#la-que-dibuja) |

**Dónde falla.** Con cosas que se dibujan casi igual: osos, patatas y perros. No conoce nada fuera de esas 256 cosas. Tampoco ha visto dibujos muy complicados: los de más de 100 puntos o 24 trazos se quitaron al preparar los datos. Dibuja como los garabatos de los que aprendió, hechos en 20 segundos.

**Sesgos.** Los garabatos son de quien jugó a Quick, Draw! en internet. Lo que sale refleja cómo dibuja esa gente cada cosa.

**Ficheros.** En `fuente/`: `datos/` (bajar, preparar y examinar; `red.py` define la red), `entrenador/` (C++ con AMX), `motor/` (C para WebAssembly), `pieza/` (la escena). El detalle, en [`LEEME.md`](LEEME.md). Registros y órdenes, en [`registros/ORDENES.md`](registros/ORDENES.md).
