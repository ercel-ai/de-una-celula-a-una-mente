# «La que dibuja» contra sketch-rnn, la red de Google

Escrito el 24 de diciembre de 2026 a las 10:35 UTC, antes de terminar un solo dibujo con sketch-rnn. Lo que cambie después se dirá abajo, con la hora.

## Quién se enfrenta

- **La nuestra:** la red de la página (4.427.020 números, una sola para 256 cosas), con la regla de la página, sin tocar nada.
- **sketch-rnn:** los modelos que publicó Google en `quickdraw-models/sketchRNN/large_models` (solo la mitad que dibuja, sin la que lee un dibujo entero). Una red por cosa, de 4.344.955 números cada una, casi tantos como la nuestra entera. Hay otros más pequeños (`models`, de 1,1 millones); se usan los grandes porque son el rival más fuerte.
- Se carga con un programa nuestro (`srnn.py`). Antes de empezar se ha comprobado con los pesos del gato que da lo mismo que el programa de Google (`@magenta/sketch` 0.2.0): la mayor diferencia es de 5 partes en 10 millones.

## Con qué comienzos

- Las 94 cosas que tienen las dos.
- Dibujos de personas de Quick, Draw!, de los apartados para examen (`examen25600.bin`, 100 por cosa), que la nuestra no ha visto. De cada cosa, los 8 primeros a partir del número 30 que tengan entre 7 y 100 puntos y que no hayan salido en nuestras pruebas a ciegas: 752 comienzos.
- Se enseña la primera cuarta parte del trazo, como en el examen que ya está en la página, y se dice qué cosa es.
- **No podemos asegurar que sketch-rnn no los haya visto.** Sus modelos aprendieron de hasta 210.200 dibujos por cosa del mismo juego y no dicen cuáles. Si alguna sale con ventaja por eso, es la suya. Contaremos cuántos están en la parte de entrenar de los datos que publicaron para ella.

## Los ajustes de la suya, a su favor

Se buscan con otros 376 comienzos (los números 0 a 3 de cada cosa), y con el juez de fotos se queda lo que mejor le va a ella:

- **Tamaño:** por cuánto hay que dividir las distancias. Por cosa, lo que da menos error con 256 dibujos de validación suyos, entre 0,4 y 1 veces la escala que trae cada modelo.
- **Temperatura:** entre 0,1, 0,2, 0,3, 0,4, 0,5, 0,62 y 0,8, para un intento y para 48 por separado.
- **Su nota para elegir entre 48:** la probabilidad que da ella a lo que ha dibujado, de tres maneras (la suma, la media por punto y la suma entre la raíz del número de puntos). También descarta, como la nuestra, los que casi no añaden nada.
- Si levanta el lápiz al acabar el comienzo lo decide ella, igual que la nuestra.

A la nuestra no se le busca nada: temperatura 0,62 y la regla de la página.

## Qué se mide

1. **Cuántos se entienden.** El juez de fotos (`registros/juez/juez.pt`) mira el dibujo entero y dice qué es. Cuenta si acierta lo que se pedía. Con un intento cada una y con 48 cada una. Aparte, un intento con las dos a 0,62.
2. **Cuál está mejor dibujado.** Revisores de IA, no personas, a ciegas. Dos comienzos de cada cosa (188, los dos primeros de los 8) terminados por las dos eligiendo entre 48, en parejas, izquierda y derecha al azar, tres votos por pareja. Y uno de cada cosa (94) con un solo intento cada una, igual.
3. **Nota de 0 a 3**, a ciegas y mezclados: los 94 comienzos terminados por la nuestra (1 y 48), por la suya (1 y 48) y por la persona que los empezó. Dos notas por dibujo.

## Qué cuenta como ganar o perder

Se decide ahora, y para cada medida por separado:

- **Se entienden:** diferencia entre las dos con los mismos comienzos y su margen del 95 % (repitiendo el sorteo de cosas 10.000 veces). Gana la que quede por encima con el margen entero a su favor. Si el margen incluye el cero, empate.
- **Parejas:** parte de los votos que elige la nuestra, sin contar empates, con el mismo margen. Gana la que tenga el margen entero por encima del 50 %.
- La medida principal es la de 48 contra 48, que es como trabaja la página. Las otras se cuentan salgan como salgan.

## Lo que ya sabemos que inclina la balanza

- A favor de la nuestra: aprendió con notas de revisores de IA del mismo tipo que los de esta prueba. Por eso va aparte lo que dice el juez de fotos, que no ha entrenado a ninguna. Por ese juez, eso sí, se cambió dos veces nuestra forma de elegir (con otros dibujos).
- A favor de la suya: una red entera por cosa, quizá ha visto los comienzos, y los ajustes buscados con el mismo juez que decide.
- sketch-rnn es de 2017. No es lo último; es la referencia pública de esta tarea.

## Lo que se enseñará

Ocho parejas de cosas distintas, sacadas a suerte de las 188 (`random.Random(2612)`), sin mirar antes ni cambiar ninguna.

## Cambios

**10:36 UTC. Todavía no se ha terminado ningún dibujo con ella.** El tamaño no se puede buscar con sus dibujos de validación: los suyos vienen a tamaño de lienzo (la mitad pasa de 344 puntos de lado) y los nuestros, ajustados a 255. Puestos a la escala que trae cada modelo, los nuestros le quedarían unas tres veces pequeños, y saldría perdiendo por un error nuestro. Se busca entonces con 256 dibujos enteros de los nuestros de aprender, en el mismo formato que los comienzos: por cosa, el divisor que menos error le da, entre 0,15 y 1 veces la escala que trae. En los cuatro que se han mirado (gato, bicicleta, león y sol) sale entre 0,3 y 0,4.

**10:58 UTC. Todavía no se ha terminado ningún dibujo con ella.**

- La media del error no sirve en cuatro de sus redes (erizo, farol, lluvia y cepillo de dientes): unos pocos puntos que ellas dan por imposibles la disparan. Se usa el dibujo del medio (la mediana) de 128, y se añade 0,1 a la lista de tamaños.
- Google publicó hasta tres redes por cosa: `large_models`, `models` y `v3`. No todas las de `large_models` son grandes: 69 de las 94 tienen 4.344.955 números y 25 tienen 1.123.963. Y las grandes no siempre se equivocan menos. Así que se prueban dos equipos con los comienzos de ajuste, y se queda el que más reconozca el juez: el de `large_models` entero, y el que coge de cada cosa la red que menos se equivoca de las tres.

**11:12 UTC. Ajustes cerrados, antes de tocar los 752 comienzos de la prueba.** Lo que reconoce el juez, de cada 100, con los 376 comienzos de ajuste (en «un intento», la media de los 48).

El equipo que coge de cada cosa la red que menos se equivoca (48 de `large_models`, 5 de `models` y 41 de `v3`):

| Temperatura | Un intento | 48, por la suma | 48, por la media | 48, entre raíz |
|---|---|---|---|---|
| 0,1 | 76,8 | 65,2 | 70,7 | 65,7 |
| 0,2 | 76,7 | 68,3 | 75,0 | 70,5 |
| 0,3 | 76,5 | 65,2 | 75,0 | 69,2 |
| 0,4 | 74,8 | 64,4 | 75,3 | 68,1 |
| 0,5 | 72,4 | 64,9 | 73,9 | 68,3 |
| 0,62 | 68,7 | 63,6 | 74,2 | 68,6 |
| 0,8 | 62,3 | 63,0 | 68,3 | 65,4 |

El de `large_models` entero:

| Temperatura | Un intento | 48, por la suma | 48, por la media | 48, entre raíz |
|---|---|---|---|---|
| 0,1 | 74,7 | 61,7 | 69,4 | 64,6 |
| 0,2 | 74,5 | 66,0 | 71,0 | 67,5 |
| 0,3 | 73,6 | 60,9 | 71,5 | 66,5 |
| 0,4 | 72,1 | 64,1 | 72,3 | 66,5 |
| 0,5 | 70,0 | 65,4 | 72,6 | 69,2 |
| 0,62 | 67,0 | 60,6 | 68,3 | 64,9 |
| 0,8 | 61,4 | 59,6 | 68,6 | 62,8 |

Se queda el primero, que va mejor en todo. **Un intento: temperatura 0,1. Con 48: temperatura 0,4 y la media por punto.**

Su propia nota no le ayuda a elegir: con un solo intento a 0,1 le va mejor (76,8) que quedándose con uno de 48 (75,3). Así que su mejor modo es un intento, y se añade una comparación para que la suya salga siempre en su mejor punto:

- **La nuestra con 48 contra el mejor modo de la suya**, con el juez en los 752 y con los revisores en 94 parejas más (una de cada cosa). Mismas reglas para ganar o perder. Es, con la de 48 contra 48, la que manda.
