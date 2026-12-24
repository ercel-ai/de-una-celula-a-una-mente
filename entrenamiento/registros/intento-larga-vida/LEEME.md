# Que la letra dure 2.000 pasos

No ha salido. En la página la letra herida se rehace en unos cien pasos y luego se va perdiendo: el parecido medio pasa de 0,91 a 0,64 cuando lleva 2.000. Al practicar casi ninguna llegaba a esa edad: cada unos 430 pasos, de media, empezaba otra de cero (es una cuenta hecha sobre el programa, no una medida).

La idea era practicar con letras mucho más viejas, de hasta 2.600 pasos, partiendo de la red de la página. Cuatro intentos, y ninguno la mejora, así que la red de la página sigue siendo la misma.

| Intento | Qué se movía | Qué pasó |
|---|---|---|
| `l1.log` | todos los números, a pasos de 0,001, hasta la vuelta 33.800 | peor |
| `l2.log` | todos, a pasos de 0,0002, hasta la 35.300 | el error se queda en 0,046; parado |
| `l3.log` | sigue desde `l1`, a pasos de 0,0016 y bajando, hasta la 56.000, 39 minutos | el que menos error acaba teniendo, 0,026, y sale peor en el examen |
| `g1.log` | solo los 128 números de cada forma, a pasos de 0,003 | el error de las recién nacidas sube a 0,043; parado |

El examen, con las 36 formas, ocho heridas cada una y la misma semilla para las dos redes. En cada casilla, el parecido medio:

| Red | Paso 100, recién crecida | Paso 2.000, herida en el 100 | Paso 2.000, sin herida | Se lee, herida, al final |
|---|---|---|---|---|
| la de la página | **0,913** | **0,637** | **0,721** | 235 de 288 |
| la de `l3` | 0,840 | 0,607 | 0,668 | 236 de 288 |

Practicar de vieja le cuesta crecer bien, y aun así no aguanta más. Puede que 8.320 números comunes no den para las dos cosas. Lo siguiente sería una red el doble de ancha: otras dos horas de entrenamiento, y el doble de cuentas en el móvil de quien mira. No se ha hecho.

- `nca_larga.cpp`: el entrenador, `../../nca.cpp`, con dos opciones. `VIDALARGA=1`: ocho ejemplares por forma en vez de dieciséis, una letra nueva cada cuatro vueltas y edad máxima `EDADMAX`. `GENES=1`: solo se mueven los 128 números de cada forma.
- `examen.cpp`: el examen de estas dos redes. `e_*.csv.gz`, sus casos; `python3 res.py` los resume. De la red de `l3` no guardamos los números.
