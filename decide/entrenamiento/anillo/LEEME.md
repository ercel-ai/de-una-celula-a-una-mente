# Cuánto acierta el anillo de «La que caza»

En la película, un anillo marca el sitio donde más de los futuros que imagina acaban en caza. Aquí se mide si la caza ahí. Se ve en «Los datos», en la pantalla «Cuánto acierta».

Qué se iba a medir y qué cuenta como acierto se escribió antes: [`ANTES_DE_MEDIR.md`](ANTES_DE_MEDIR.md).

## Cómo

- Juega el motor de la página, sin tocar: `decide-motor.js`, `decide-pesos.js` y la función `crearMotor` de `decide.js`. La presa mueve cada 0,2 segundos y ellas, una vez por cada dos suyas, como en la película.
- Son las 480 salidas del examen, contra dos presas: la perfecta, que sale de la solución exacta, y la de la película, que mueve la misma red.
- El reloj es simulado: cada futuro cuesta lo que se midió en un servidor antes de empezar. Por eso sale igual cada vez, vaya como vaya la máquina. En un aparato más rápido caben más futuros.
- Justo antes de cada jugada de la presa se apunta dónde está el anillo y para cuándo dice que será.
- Acierta si la caza en la casilla del anillo o en una pegada. Al lado, lo que acertaría quien dijera siempre «donde está ahora».

## Lo que sale

Contra la presa perfecta, 477 partidas cazadas de 480 (`resultado.json` y `segun-dice.json`):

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

Contra la presa de la película, las 480 cazadas: de uno a ocho segundos antes acierta el 87, 71, 58, 48, 40, 27, 27 y 17 % de las veces.

**Las dos maneras de mirarlo no dan lo mismo.** La primera, que es la que se escribió antes de medir, mira hacia atrás desde la caza, y así solo entran las partidas en que la caza. Quien está mirando no sabe cuánto falta: solo ve lo que dice el anillo, y muchas veces falta más. `segun_dice.py` cuenta eso, con las mismas partidas, y se hizo después. Cuando dice que faltan cinco segundos, la mitad de las veces faltan más de 7,6. Desde la versión 31 de la obra, el anillo de la película se cierra según esta cuenta: a dos segundos, un 58 %.

**Cuánto falta.** La columna `tiempo_mediana` de `resultado.json` es lo que se equivoca la red al calcular los segundos que quedan, que es el número que se ve cuando huye quien mira: medio segundo de mediana, de dos a seis segundos antes. En la película, el número que va con el anillo es el del futuro que marca, y falla más de lejos: contra la perfecta, 0,4 segundos de mediana a tres y a cuatro, 0,8 a cinco y 2,0 a ocho (`anillo_tiempo_mediana`, que cuenta de 0,4 en 0,4). Es el que da la página desde la versión 34; hasta entonces daba el otro sin decirlo.

## Qué no se puede decir

- Que acierta de lejos: a más de tres segundos falla más de lo que acierta.
- Que acierta la casilla: contra la perfecta, dos segundos antes, un 22 %. Vale esa o una pegada.
- Que 477 de 480 sea el examen: es otra medida, a otro ritmo. En el examen, la página gana 476.
- Que la presa perfecta sea la de la película.

## Repetido

La medida se hizo para la versión 30 de la obra. Para este repositorio se escribieron otra vez los programas, más claros. `anillo.wasm` sale igual byte a byte que el de entonces, y de las mismas partidas salen los mismos `resultado.json` y `datos-anillo.js`, que en la versión 34 cambió la columna del tiempo. Con el programa reescrito se han vuelto a jugar enteros dos de los treinta mundos, 64 partidas, y sus ficheros salen iguales byte a byte.

```bash
bash compila.sh                      # anillo.wasm, con clang 18
bash todas.sh otra.csv.gz            # las 960 partidas. Una hora con cuatro núcleos
zcat otra.csv.gz | cmp - <(zcat partidas.csv.gz)
python3 resume.py                    # resultado.json
python3 segun_dice.py                # segun-dice.json
python3 para_la_pagina.py ../../../web
```

Para ver una sola: `node anillo.mjs 424201 0 1`, la primera salida del primer mundo, contra las dos presas. Lo que hay en cada columna está en `resume.py`.
