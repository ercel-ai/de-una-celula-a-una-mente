# La que dibuja

| | |
|---|---|
| Qué hace | Mira el principio de un dibujo, adivina qué puede ser y lo termina de cientos de maneras |
| Tipo | Transformer de 6 capas y 256 de ancho que dibuja punto a punto |
| Tamaño | 4.427.020 números, casi todos a 6 bits. En la página, un carácter por número: 4,6 MB |
| Aprendió con | Garabatos de 256 cosas, de Quick, Draw!, de Google (CC BY 4.0): vio 13,7 millones, sacados al azar de entre 20,2 millones. Los 1.000 últimos de cada cosa no se entrenan. Y practicó con 1.252.361 finales suyos, vistos 3,7 millones de veces en total y puntuados por otra red, que aprendió de las notas de revisores de IA, no de personas |
| Entrenamiento | Desde cero, 3 horas y 27 minutos en tres etapas. 4 núcleos con AMX, sin tarjeta gráfica. No cuenta la red que pone nota (37 minutos) ni puntuar y preparar la práctica (algo más de una hora) |
| Examen | [Resultados](../docs/resultados/la-que-dibuja.md) |

**Dónde falla.** Adivinando, con cosas que se dibujan casi igual: osos, jerséis y violines. Dibujando, con las bicicletas: el cuadro le sale como una caja y el manillar, suelto. No conoce nada fuera de esas 256 cosas. Tampoco ha visto dibujos muy complicados: los de más de 100 puntos o 24 trazos se quitaron al preparar los datos. Dibuja como los garabatos de los que aprendió, hechos en 20 segundos.

**Sesgos.** Los garabatos son de quien jugó a Quick, Draw! en internet. Lo que sale refleja cómo dibuja esa gente cada cosa, y qué les parece un buen dibujo a unos revisores de IA. No hemos medido si a las personas les gusta más.

**Ficheros.** En `fuente/`: `datos/` (bajar, preparar y examinar; `red2.py` define la red), `entrenador/` (C++ con AMX), `motor/` (C para WebAssembly), `noche/` (la red que pone nota y la práctica), `pieza/` (la escena). La red que pone nota está en `fuente/noche/m4.bin` y se prueba con `puntua.py`; las 39.552 notas de las que aprendió, en `registros/noche/valoraciones.json.gz`, y lo que se pidió a los revisores, agentes de Claude, en [`registros/noche/encargo/`](registros/noche/encargo/LEEME.md). La primera red, más pequeña, está en [`registros/primera-red/`](registros/primera-red/LEEME.md). El detalle, en [`LEEME.md`](LEEME.md). Registros y órdenes, en [`registros/ORDENES.md`](registros/ORDENES.md).
