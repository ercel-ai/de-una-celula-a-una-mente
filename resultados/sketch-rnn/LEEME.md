# «La que dibuja» contra sketch-rnn, la red de Google

> Se midió con la segunda red, la que había en la página hasta la noche del 24 de diciembre ([`dibujo/registros/segunda-red/`](../../dibujo/registros/segunda-red/LEEME.md)). «La nuestra» es siempre esa. Las dos siguientes se midieron con otros comienzos: la tercera, en [`resultados/primer-intento/`](../primer-intento/LEEME.md#contra-sketch-rnn-la-red-de-google), y la cuarta, que es la de ahora, en [`resultados/variedad/`](../variedad/LEEME.md#contra-sketch-rnn-la-red-de-google). Con las dos sale lo mismo: con un intento empatan con la de Google, según revisores que dicen qué ven, y eligiendo entre 48 ganan, por elegir mejor.

sketch-rnn (Ha y Eck, 2017) es la red pública de referencia para terminar dibujos. Google publicó los pesos: una red por cosa. Las reglas de la comparación se escribieron antes de terminar un solo dibujo con ella: [`PROTOCOLO.md`](PROTOCOLO.md). Cada cambio lleva su hora y es anterior a la prueba.

**Lo que salió.** Con un solo intento gana la de Google, y por mucho. Eligiendo entre 48, como trabaja la página, gana la nuestra. Contra el mejor modo de la suya, que es no elegir, empate.

Son 752 comienzos de personas, la primera cuarta parte del trazo, de las 94 cosas que tienen las dos. La suya son 94 redes, con 234.492.202 números en total. La nuestra es una sola para 256 cosas, con 4.427.020.

| Cuántos se reconocen, de cada 100 | La nuestra | sketch-rnn | Diferencia, con su margen del 95 % | |
|---|---|---|---|---|
| Un intento, la suya a 0,1 de temperatura | 55,3 | 77,3 | −21,9 (−27,4 a −16,5) | gana la suya |
| Un intento, las dos a 0,62 | 55,3 | 67,7 | −12,4 (−17,8 a −6,8) | gana la suya |
| Eligiendo entre 48, las dos | 80,3 | 74,5 | 5,9 (1,3 a 10,5) | gana la nuestra |
| La nuestra entre 48, la suya en su mejor modo | 80,3 | 77,3 | 3,1 (−1,6 a 7,7) | empate |

Terminados por la persona que los empezó se reconocen 78,5; sin terminar, 1,3. Los reconoce el juez de fotos de siempre, otra red que solo ve el dibujo acabado.

| A ciegas, ocho revisores de IA, no personas | Votos a la nuestra | A la suya | Parte de la nuestra, con su margen | |
|---|---|---|---|---|
| Un intento, 94 parejas | 93 | 189 | 33 % (23,8 a 42,2) | gana la suya |
| Eligiendo entre 48, 188 parejas | 369 | 195 | 65,4 % (58,7 a 72,2) | gana la nuestra |
| La nuestra entre 48, la suya en su mejor modo, 94 parejas | 163 | 119 | 57,8 % (48,2 a 66,7) | empate |

Y con nota de 0 a 3, también a ciegas y mezclados, con 94 comienzos y dos notas por dibujo:

| | Nota media | Flojos, con un 0 o un 1 |
|---|---|---|
| La nuestra, un intento | 1,40 | 53,7 % |
| La nuestra, eligiendo entre 48 | 1,98 | 31,9 % |
| sketch-rnn, un intento | 1,64 | 40,4 % |
| sketch-rnn, eligiendo entre 48 | 1,52 | 48,4 % |
| La persona que lo empezó | 1,53 | 51,1 % |

## ¿Dibuja mejor o elige mejor?

Elige mejor. Lo preguntó quien revisó la prueba, y se midió después de ella con los mismos 752 comienzos: los 48 finales de cada red, elegidos de cinco maneras (la del más probable, con tres cuentas). Cuántos se reconocen, de cada 100:

| Quién elige, entre 48 | Dibuja la nuestra | Dibuja sketch-rnn |
|---|---|---|
| Nadie: uno cualquiera | 55,3 | 73,9 |
| El más probable: media por punto, la regla que mejor le va a sketch-rnn | 30,7 | 74,5 |
| El más probable: suma | 55,2 | |
| El más probable: suma entre raíz | 42,2 | |
| El de mejor nota, la que pone la nuestra | 69,0 | 86,4 |
| La nota y si lo reconoce, como la página | 81,0 | **90,2** |
| El que mejor reconoce la nuestra | 87,8 | 91,2 |

Las casillas vacías no se midieron: la cuenta de sketch-rnn se fijó antes de la prueba, con los comienzos de ajuste.

- **Con los dibujos de Google y nuestra forma de elegir se llega más lejos que con cualquiera de las dos por separado**: 90,2, que son 9,8 más que la página (de 5,1 a 14,8) y 12,9 más que el mejor modo de la suya (de 8,8 a 17,0).
- La misma forma de elegir sube a las dos: 26 puntos a la nuestra y 16 a la suya. La regla de la suya, a ninguna.
- O sea, la victoria «eligiendo entre 48» no es del trazo. Es de la nota y, sobre todo, de releer: solo con la nota nos quedaríamos en 69,0, por debajo de los 74,5 de la suya.
- Los 48 de sketch-rnn se dibujaron a 0,4 de temperatura y su intento suelto, a 0,1: lo que mejor le iba en cada caso. Por eso uno cualquiera de los 48 da 73,9, y el intento suelto, 77,3.
- El juez mide si se reconoce, así que esta tabla premia a quien elige por eso. No se ha pasado a ciegas por los revisores. Con la tercera red y con la de ahora, sí: [`mismo-elector/`](../primer-intento/mismo-elector/LEEME.md) y [`variedad/`](../variedad/LEEME.md#si-elige-la-nuestra-en-las-dos).
- En la página la nuestra abandona a medias los que prometen menos. Aquí acaba los 48, y sale lo mismo: 81,0 y 80,3.

## Por qué sale así

- Trazo a trazo, sus redes dibujan mejor: cada una aprendió una sola cosa. La nuestra reparte entre 256 los mismos números que una de las grandes suyas.
- La nuestra sube de 55 a 80 al elegir porque aprendió a ponerse nota y vuelve a mirar los ocho mejores para ver si los reconoce. La suya elige por lo probable que ve cada dibujo, y eso casi no cambia nada: de 73,9 a 74,5 con los mismos 48.
- No es la temperatura. Con los comienzos de ajuste, la nuestra a siete temperaturas entre 0,1 y 0,8 va de 49 a 59 con un intento, y de 70 a 81 con 48 (`nuestra_temperaturas.json`, medido después de la prueba, sin cambiar nada).

## Lo que puede inclinar la balanza

- **A favor de la nuestra.** Aprendió con notas de revisores de IA del mismo tipo que los de esta prueba. El juez de fotos no la entrenó, pero la forma de elegir se cambió dos veces por lo que él encontró, con otros dibujos. Y los revisores coinciden entre ellos el 94,3 % de las veces, así que tres votos valen menos que los de tres personas.
- **A favor de la suya.** Los ajustes (tamaño, temperatura, qué red de las tres que hay de cada cosa) se buscaron con el mismo juez que decide. Y 468 de los 752 dibujos, por lo menos, están entre los que Google publicó para entrenarla. No se le nota: reconoce el 77,1 % de esos y el 77,5 % de los demás.
- **El tamaño de las suyas.** De las 94, 40 son grandes, de 4,3 millones de números, y 54 pequeñas, de 1,1. De cada cosa se cogió la que menos se equivoca, que es lo que mejor le iba. Donde la suya es de las grandes, eligiendo las dos entre 48 se reconocen 82,8 de la nuestra y 79,7 de la suya, y eso ya es un empate (3,1, de −3,8 a 9,7). Contra su mejor modo, 82,8 y 83,8, otro (−0,9, de −7,8 a 5,9).
- Es de 2017. No es lo último que hay.
- Las 94 cosas que comparten le cuestan más a la nuestra que las 256: por eso aquí hace 55 y 80, y en su examen, 65 y 82.

## Contado otra vez

- Los 752 dibujos de cada una, pasados otra vez por el juez de fotos con otro programa, en numpy y con números de 32 bits: 415, 580, 510, 604 y 561 en vez de 416, 581, 509, 604 y 560.
- Los programas de la comparación se reescribieron después para que se puedan leer, y otra sesión comprobó que dibujan lo mismo: los 752 dibujos nuestros salen iguales punto por punto, y los suyos también en los 368 comienzos que se han podido repetir, los de las 46 cosas que bajamos.
- La red de Google, escrita otra vez aparte y dibujando con otro azar: seis intentos en cada uno de esos 368 comienzos. Se reconocen 78,4 de cada 100 a 0,1 de temperatura, y en la prueba, en esos mismos comienzos, 79,3. A 0,62, 68,8 y 67,9. La primera versión de este segundo programa daba tres puntos menos: se saltaba el primer paso, un movimiento de cero con el que esas redes aprendieron a empezar.

## Qué hay aquí

| | |
|---|---|
| `PROTOCOLO.md` | las reglas, escritas antes, y los ajustes que se buscaron a favor de la suya |
| `juez.json`, `aciertos.json` | lo que reconoce el juez de fotos, y caso a caso |
| `revisores.json`, `votos.json`, `respuestas.json`, `claves/` | los votos y las notas a ciegas, y qué había a cada lado |
| `terminados.json.gz`, `comienzos.json.gz` | todos los dibujos, para volver a contarlos |
| `elegidas.json`, `ajustes.json`, `aj_*.json` | qué red y qué tamaño se usó en cada cosa, y la temperatura |
| `quien_elige.json`, `quien_elige_casos.json.gz` | el control de quién dibuja y quién elige, y caso a caso |
| `quien_elige_finales.json.gz` | los dibujos que elige la nuestra entre los 48 de cada red, para volver a pasarlos por el juez |
| [`con-la-tercera-red/`](con-la-tercera-red/LEEME.md) | la misma pregunta, quién dibuja y quién elige, con la tercera red |
| `vistos.json` | cuáles de los dibujos están en los datos con los que aprendió |
| `otra-vez/` | el segundo programa y lo que dio |
| `programas/` | con qué se hizo; las órdenes, en [`programas/ORDENES.md`](programas/ORDENES.md) |

Los pesos de Google no están aquí. Se bajan de `https://storage.googleapis.com/quickdraw-models/sketchRNN/`. Los pesos y su programa tienen licencia Apache 2.0; los dibujos de personas son de Quick, Draw!, con licencia CC BY 4.0.
