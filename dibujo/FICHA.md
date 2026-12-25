# La que dibuja

| | |
|---|---|
| Qué hace | Mira el principio de un dibujo, adivina qué puede ser y lo termina de cientos de maneras |
| Tipo | Transformer de 6 capas y 256 de ancho que dibuja punto a punto |
| Tamaño | 4.427.020 números, casi todos a 6 bits. En la página, un carácter por número: 4,6 MB |
| Aprendió con | Garabatos de 256 cosas, de Quick, Draw!, de Google (CC BY 4.0): vio 15,4 millones, sacados al azar de entre 20,2 millones. Los 1.000 últimos de cada cosa no se entrenan. Y practicó con 4,1 millones de finales suyos. 1.252.361 los imitó, puntuados por otra red que aprendió de las notas de revisores de IA, no de personas. Los otros 2.837.762 fueron con premio, que tiene tres partes: esa nota, cuánto los reconoce la segunda red y cuánto los reconoce un juez que solo ve la foto. Ese juez no es el que la examina, pero aprendió de la misma colección de dibujos |
| Entrenamiento | Desde cero, 5 horas y 56 minutos: 3 h 27 min en tres etapas y 2 h 29 min de práctica con premio. 4 núcleos con AMX, sin tarjeta gráfica. No cuentan las redes que ponen nota y dan el premio, ni puntuar y preparar la primera práctica, ni cuatro tandas con premio que se tiraron (39 minutos) |
| Examen | [Resultados](../docs/resultados/la-que-dibuja.md) |

**Dónde falla.** Adivinando, con cosas que se dibujan casi igual: osos, patatas y violines. Dibujando, repite: los finales de un mismo comienzo se parecen más entre ellos que con la red anterior. También varía menos que las personas: con comienzos distintos de la misma cosa, la distancia media entre sus dibujos es 0,52, y entre los de ellas, 0,61. No conoce nada fuera de esas 256 cosas. Tampoco ha visto dibujos muy complicados: los de más de 100 puntos o 24 trazos se quitaron al preparar los datos. Dibuja como los garabatos de los que aprendió, hechos en 20 segundos.

**Sesgos.** Los garabatos son de quien jugó a Quick, Draw! en internet. Lo que sale refleja cómo dibuja esa gente cada cosa, y qué les parece un buen dibujo a unos revisores de IA. No hemos medido si a las personas les gusta más.

**Ficheros.** En `fuente/`: `datos/` (bajar, preparar y examinar; `red2.py` define la red), `entrenador/` (C++ con AMX), `motor/` (C para WebAssembly), `noche/` (la red que pone nota y la primera práctica), `premio/` (la práctica con premio), `pieza/` (la escena). La red que puso nota aquella noche, y al principio de la práctica con premio, está en `fuente/noche/m4.bin` y se prueba con `puntua.py`; las 39.552 notas de las que aprendió, en `registros/noche/valoraciones.json.gz`, y lo que se pidió a los revisores, agentes de Claude, en [`registros/noche/encargo/`](registros/noche/encargo/LEEME.md). Las que pusieron nota al final no están aquí; las 5.696 notas que se añadieron para ellas, en [`registros/premio/`](registros/premio/LEEME.md). Las dos redes de antes están en [`registros/primera-red/`](registros/primera-red/LEEME.md), la más pequeña, y en [`registros/segunda-red/`](registros/segunda-red/LEEME.md), la que practicó sin premio. El detalle, en [`LEEME.md`](LEEME.md). Registros y órdenes, en [`registros/ORDENES.md`](registros/ORDENES.md).
