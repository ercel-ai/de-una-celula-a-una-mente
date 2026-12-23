# Resultados

<!-- Lo escribe herramientas/resultados.mjs. No editar a mano. -->

Todas las cifras salen de los ficheros `datos.js` de cada carpeta, que son también los que enseña la página. Cada una lleva cuántos casos hay detrás y en qué condiciones se midió.

## La que anda

![Un punto por cuerpo](figuras/anda.svg)

**¿A qué velocidad va si se le pide 1 metro por segundo?** 192 cuerpos por caso, sorteados con semillas que no se usaron al practicar: tamaño (de 0,85 a 1,15 veces), largo de cada tramo (de 0,82 a 1,2), sitio de cada pata, fuerza (de 0,85 a 1,2) y roce con el suelo (de 0,5 a 1,2); el peso sale de las medidas. Son los mismos márgenes con los que practicó. Suelo llano salvo donde se dice, sin azar en los gestos (menos en «rodillas cruzadas y 13 minutos más»). Se les deja arrancar 6 segundos y se mide durante 10; con patas recién perdidas, de los 2 a los 10 segundos después. «Casi parados»: menos de 0,2 m/s. Cada punto es un cuerpo.

| Caso | Media (m/s) | Mediana | Percentil 10 | Percentil 90 | Casi parados |
|---|---|---|---|---|---|
| 5 patas | 0,9 | 0,91 | 0,75 | 1,07 | 3 de 192 |
| Recién perdida una | 0,64 | 0,72 | 0,06 | 1,02 | 26 de 192 |
| Recién perdidas dos | 0,37 | 0,35 | 0,01 | 0,76 | 72 de 192 |
| Recién perdidas tres | 0,09 | 0,02 | 0 | 0,26 | 162 de 192 |
| Sin mensajes entre piezas | 0,11 | 0 | 0 | 0,45 | 158 de 192 |
| Con los mensajes de otro cuerpo | 0,19 | 0,18 | 0,04 | 0,35 | 111 de 192 |
| Rodillas cruzadas, sin practicar | 0,1 | 0,07 | 0,01 | 0,19 | 174 de 192 |
| Rodillas cruzadas y 13 minutos más de práctica | 0,89 | 0,88 | 0,78 | 1,01 | 0 de 192 |
| 6 patas | 0,83 | 0,84 | 0,68 | 0,99 | 1 de 192 |
| 4 patas de nacimiento | 0,77 | 0,85 | 0,05 | 1,07 | 20 de 192 |
| 3 patas de nacimiento | 0,28 | 0,23 | 0 | 0,73 | 96 de 192 |
| Hielo | 1,03 | 1,05 | 0,81 | 1,21 | 1 de 192 |
| Gravedad de la Luna | 0,97 | 0,98 | 0,86 | 1,08 | 0 de 192 |
| Empieza volcada | 0,81 | 0,89 | 0 | 1,05 | 20 de 192 |
| Cuestas sorteadas, de suaves a fuertes | 0,67 | 0,78 | 0,1 | 0,98 | 26 de 192 |
| Cuestas sorteadas, sin mensajes | 0,1 | 0 | 0 | 0,44 | 151 de 192 |
| Colinas | 0,23 | 0,22 | 0 | 0,52 | 91 de 192 |
| Escalones | 0,22 | 0,16 | 0 | 0,57 | 106 de 192 |

### Qué se quita y qué pasa

| Decisión | Con | Sin | Unidad | Casos |
|---|---|---|---|---|
| Cada pieza lee la memoria de las que toca. Nada más. | 0,9 | 0,11 | m/s | 192 |
| Se le deja el mismo punto de azar con el que practicó: 0,165 en cada gesto. | 0,89 | 0,42 | m/s | 192 |

*Cada pieza lee la memoria de las que toca. Nada más.* Es la misma red, ya entrenada, con el cable cortado: no otra entrenada sin mensajes. Sin ellos, 158 de 192 casi se paran. Y no basta con que llegue algo: con los mensajes de otro cuerpo va a 0,19.

*Se le deja el mismo punto de azar con el que practicó: 0,165 en cada gesto.* Con las rodillas bien, la red de siempre no necesita azar.

**Un control que matiza lo anterior.** Otras dos redes entrenadas desde cero, una con mensajes entre piezas y otra sin ellos desde el primer día, con el mismo tiempo: 16 millones de decisiones. En llano la que nunca tuvo mensajes no anda peor. Así que los mensajes no hacen falta para andar: son como esta red aprendió a coordinarse. Medidas con azar en los gestos (0,3), porque a medio entrenar se quedan quietas sin él. Son pocas redes para medir bien la diferencia: dos con mensajes y una sin ellos.

| Red entrenada desde cero | Velocidad media (m/s) |
|---|---|
| con mensajes | 0,55 |
| con mensajes, otra semilla | 0,6 |
| sin mensajes | 0,64 |

### Volver a montarse

| Prueba | Lo consigue | Mediana (s) | Peor (s) | Nota |
|---|---|---|---|---|
| Desmontada entera, se vuelve a montar | 100 de 100 | 5,3 | 9,2 | Los primeros 2,4 segundos las patas no se pueden enganchar. La dirección hacia el cuerpo y el imán que engancha a medio metro se los damos hechos. A partir de los 9 segundos el imán alcanza cada vez más, hasta 0,9 metros, para que nadie se quede fuera. |
| Lo mismo, con los mensajes cortados | 82 de 100 | 22,9 | 29,8 | La misma red, sin mensajes entre piezas. Ninguna se rehace en los primeros 9 segundos: las que lo logran después es con el imán ensanchado y los empujones del programa. |
| Lo mismo, con la red de las patas apagada | 34 de 100 | 26,6 | 30 | Control: mismo imán y mismo programa, patas sin red. Tampoco se rehace ninguna en los primeros 9 segundos. Los tiempos son de las que lo consiguieron en 30. |
| Le arrancan una pata y la pata vuelve | 100 de 100 | 5,5 | 16,5 | Los primeros 5 segundos no se puede enganchar. A los 4,4 segundos el cuerpo también va a su encuentro. Mirado cada medio segundo. |
| Lo mismo, con los mensajes cortados | 91 de 100 | 9,2 | 17 | La misma red, sin mensajes entre piezas. |
| Lo mismo, con la red de esa pata apagada | 89 de 100 | 12 | 16,5 | Control: el cuerpo va a buscarla y el imán hace casi todo. La red de la pata no es imprescindible aquí: ahorra tiempo. |
| Si el cuerpo se va tras una luz lejana, la pata lo alcanza | 86 de 100 | 19,5 | 40,5 | La luz está a 30 metros y el cuerpo no espera. |

### Dónde falla

- Con dos patas menos, 72 de 192 casi se paran.
- En colinas va a 0,23 m/s y 91 de 192 casi se paran.
- Recién perdida una pata la mayoría sigue, pero 26 de 192 casi se paran.
- Con dos patas de nacimiento no sabe andar: 0,04 m/s.
- Si el cuerpo se va tras una luz a 30 metros y no espera a su pata, 14 de 100 no lo alcanzan en 40 segundos.
- No es un robot: vive en una física simulada y se le da hecha la dirección de la luz. La pata suelta sabe dónde está su cuerpo y se engancha con un imán que, pasados 9 segundos, alcanza más. Si una pata o un cuerpo se atascan, el programa los empuja.

## La que dibuja

![Aciertos según lo visto](figuras/adivina.svg)

**¿Adivina qué es antes de que acabes de dibujarlo?** 25.600 dibujos que nunca ha visto, 100 de cada una de las 256 cosas. Mide adivinar qué es, no terminarlo. Son dibujos que el juego de Google ya había dado por buenos. Usa los mismos números de 6 bits y el mismo motor que esta página.

| Lo que ha visto | Acierta a la primera (%) | Entre sus tres primeras (%) |
|---|---|---|
| con el 15 % del dibujo | 19,4 | 37,1 |
| con el 25 % del dibujo | 30,6 | 51,8 |
| con el 50 % del dibujo | 54,5 | 76,5 |
| con el 75 % del dibujo | 74,2 | 90,5 |
| con el 100 % del dibujo | 80,8 | 94 |

### Qué se quita y qué pasa

| Decisión | Con | Sin | Unidad | Casos |
|---|---|---|---|---|
| Un programa de entrenamiento propio en C++, hecho a la medida de esta red y de este procesador. | 1.939 | 290 | dibujos aprendidos por segundo |  |

*Un programa de entrenamiento propio en C++, hecho a la medida de esta red y de este procesador.* «con», media de los últimos 13 minutos de entrenamiento; «sin», el mejor ritmo medio del intento con PyTorch, que se dejó al minuto 17.

### Dónde falla

- Con el dibujo entero falla 19 de cada 100. Estos son 12 de los 24 fallos en que más segura estaba.
- Lo que peor reconoce, con el dibujo entero: oso (23 de 100), patata (31 de 100), perro (32 de 100). Lo confunde con cosas que se dibujan casi igual.

## La que caza

![Partidas ganadas según los futuros](figuras/futuros.svg)

**¿Caza a quien huye jugando perfecto?** 480 partidas en 30 mundos que no había visto. La presa corre el doble y juega con la solución exacta. Límite de un minuto. Las semillas se eligieron antes de mirarlas y esta es la primera y única vez que se usan.

| Quién juega | Gana | Segundos de media |
|---|---|---|
| La red, imaginando 1.200 futuros antes de moverse | 479 de 480 | 14,4 |
| La misma red sola, sin imaginar | 38 de 480 | 29,7 |
| Sin red: los tres van directos a por ella | 0 de 480 | no la caza |

Unas cazadoras perfectas tardarían 8,1 segundos de media. Al calcular cuánto falta para cazarla se equivoca en 0,78 segundos de media (1.440 situaciones).

| Futuros por movimiento | Gana | Segundos |
|---|---|---|
| 0 | 38 de 480 | 29,7 |
| 10 | 200 de 480 | 27,5 |
| 50 | 384 de 480 | 24,2 |
| 200 | 460 de 480 | 17,8 |
| 1.200 | 479 de 480 | 14,4 |

### ¿Gana la red o gana la fuerza bruta?

|  | Futuros | Gana |
|---|---|---|
| La red e imaginar | 1.200 | 479 de 480 |
| La red sola | 0 | 38 de 480 |
| Imaginar con una red sin entrenar | 1.200 | 0 de 480 |
| Ni red ni imaginar: directas a por ella | 0 | 0 de 480 |

Para saber si juega bien se ha resuelto el juego entero en cada mundo del examen: 138 millones de situaciones de media. Con tres cuerpos bien llevados la presa cae siempre. Con dos, en 29 de los 30 mundos se escapa desde más del 91 % de los sitios. En 1, dos bastan.

### Qué se quita y qué pasa

| Decisión | Con | Sin | Unidad | Casos |
|---|---|---|---|---|
| Antes de cada movimiento imagina 1.200 futuros con su propia red y elige con lo que ve. | 479 | 38 | partidas ganadas de 480 | 480 |
| Una regla dada a mano: repetir una situación cuenta como no cazarla nunca. | 479 | 396 | partidas ganadas de 480 | 480 |

### Dónde falla

- 1 de 480 partidas se le escapó: un minuto rondándola sin cerrar.
- Caza, pero no por el camino más corto: tarda 14,4 segundos de media y bastaban 8,1.
- Al calcular cuánto queda se equivoca en 0,8 segundos de media. En una de cada diez situaciones, en más de 1,6.
- No se ha medido contra personas.
- Solo conoce este juego, en mundos de este tamaño.
- Las partidas del entrenamiento no se pueden repetir iguales: se usó la hora como semilla.

## Segunda medida

Hecha aparte de las anteriores, en otra máquina y con los motores recompilados desde el código. No las sustituye: dice si se sostienen.

Hecha el 23 de diciembre de 2026, de 18:25 a 19:05 (hora universal), en cuatro núcleos Xeon a 2,8 GHz, sin tarjeta gráfica. Los datos, en [`resultados/segunda-medida.json`](../resultados/segunda-medida.json).

- Los tres motores de la página, recompilados desde el código fuente, salen iguales byte a byte.
- La que caza, 30 mundos nuevos (semilla 2026, no usada antes), 1.200 futuros: gana 477 de 480, en 15,9 s de media (mínimo posible, 8,4). Yendo directas, sin red, ganan 4.
- La que caza, cuántos futuros imagina antes de moverse. 10 mundos nuevos (semilla 2026), 16 partidas en cada uno: con 1, 10, 40, 200, 600 futuros gana 9, 60, 116, 149, 158 de 160.
- La que caza, sin la regla de no repetir situación: 125 de 160 en vez de 149. 200 futuros, mismos 10 mundos y misma presa perfecta con y sin la regla.
- La que anda, 48 cuerpos por caso, repetido con el motor recompilado: salen las mismas cifras que en el registro original.
- La que dibuja. El examen de 5.120 dibujos, repetido desde los datos de Google descargados de nuevo: los tres ficheros de resultados salen iguales byte a byte. El de 25.600, repetido con el código y los pesos de este repositorio: los cuatro ficheros, también iguales.

