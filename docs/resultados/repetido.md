# Lo repetido: medido y entrenado otra vez

<!-- Lo escribe herramientas/resultados.mjs. No editar a mano. -->

Hay dos clases de repetición. La segunda medida vuelve a examinar en otra máquina a la que anda, la que dibuja y la que caza, y las cifras se sostienen; la que escribe se repitió aparte, con una de cada cuatro heridas y la red de la vuelta 30.000. Lo otro es entrenarlas otra vez desde cero: la que caza sale casi igual, la que escribe se cura parecido y la que anda sale peor las tres veces. La que dibuja y la red del mundo grande no se han vuelto a entrenar.

- [Segunda medida](#segunda-medida)
- [Entrenadas otra vez desde cero](#entrenadas-otra-vez-desde-cero)
  - [La que caza, con el dato del terreno y sin él](#la-que-caza-con-el-dato-del-terreno-y-sin-él)
  - [La que anda](#la-que-anda)
  - [La que escribe](#la-que-escribe)

Las cuatro, en corto, en [Resultados](../RESULTADOS.md).

## Segunda medida

Hecha aparte de las demás medidas, en otra máquina y con los motores recompilados desde el código. No las sustituye: dice si se sostienen.

Hecha el 23 de diciembre de 2026, de 18:25 a 20:40 (hora universal), en cuatro núcleos Xeon a 2,8 GHz, sin tarjeta gráfica. Los datos, en [`resultados/segunda-medida.json`](../../resultados/segunda-medida.json).

- Tres de los cinco motores de la página (el de la manada que anda, el de la que dibuja y el del mundo pequeño de la que caza), recompilados desde el código fuente, salen iguales byte a byte.
- La que caza, 30 mundos nuevos (semilla 2026, no usada antes), 1.200 futuros.
  - Gana 477 de 480, en 15,9 s de media (mínimo posible, 8,4).
  - Yendo directas, sin red, ganan 1.
  - Cada partida, en `resultados/semilla-2026/`.
- La que caza, sin la regla de no repetir situación: 125 de 160 en vez de 149. 200 futuros, mismos 10 mundos y misma presa perfecta con y sin la regla.
- La que anda, 192 cuerpos por caso, con el motor recompilado desde el código: el fichero del examen entero sale igual byte a byte.
- La que dibuja.
  - Con la red de ahora y desde este repositorio, el 25 de diciembre: sus 3.040 dibujos de la prueba que decidió el cambio salen iguales punto por punto, y el examen de 25.600 da las mismas cifras.
  - Con la tercera red, el 24 de diciembre, también, con los 6.080 dibujos de la prueba anterior, que son suyos y de la segunda.
  - Con la segunda red, también el 24 de diciembre, el examen da los cuatro ficheros iguales byte a byte, y las dos redes de la prueba a ciegas dibujan otra vez los mismos 256 finales.
  - Con memoria, la tercera red hace aquí 165 dibujos por segundo, y sin ella, 6,1. La segunda, 97 y 2,8.
  - De la primera red se repitieron el examen de 5.120, desde los datos de Google descargados de nuevo, y el de 25.600: también iguales.

La que caza, cuántos futuros imagina antes de moverse. 10 mundos nuevos (semilla 2026), 16 partidas en cada uno:

| Futuros | Gana |
|---|---|
| 1 | 9 de 160 |
| 10 | 60 de 160 |
| 40 | 116 de 160 |
| 200 | 149 de 160 |
| 600 | 158 de 160 |

## Entrenadas otra vez desde cero

Con las recetas de este repositorio. Salen otras redes, con otros números, y se examinan con los mismos casos que las de la página.

### La que caza, con el dato del terreno y sin él

La receta de la página, entera, dándole o no calculado el terreno que le queda a la presa. A las que no, se les sigue dando quién llega antes a cada sitio. Imaginan 1.200 futuros, en las mismas 480 partidas.

| Red | ¿Recibe el terreno? | Partidas de práctica | Gana | Segundos | Gana sin imaginar |
|---|---|---|---|---|---|
| La de la página | sí | 41.422 | 479 | 14,4 | 38 |
| Repetida | sí | 28.552 | 473 | 12,95 | 38 |
| Repetida | sí | 40.643 | 480 | 12,66 | 67 |
| Repetida | sí | 51.795 | 480 | 11,86 | 106 |
| Repetida | no | 37.274 | 409 | 22,48 | 14 |
| Repetida | no | 38.951 | 415 | 21,42 | 14 |
| Repetida | no | 50.569 | 398 | 23,02 | 15 |

- Con el dato ganan entre 473 y 480; sin él, entre 398 y 415.
- La de 37.274 partidas dio casi los mismos pasos por fase que la de la página. Las otras cinco repetidas se cortan por tiempo, y por eso unas practican más partidas que otras.
- No es eso lo que separa a los dos grupos: 50.569 partidas de práctica sin el dato dan menos que 28.552 con él.
- La primera vez medimos 266 y no valía, porque aquella red había entrenado menos (ver [Lo que salió mal](../LO-QUE-SALIO-MAL.md#el-reloj-engañó-a-una-comparación)).

Las partidas y los pesos, en `resultados/desde-cero/` y `decide/entrenamiento/medidas/sinterreno-igual/`.

### La que anda

Tres veces más, desde cero, con las mismas órdenes y, desde la segunda, otra semilla. Las semillas, en [`resultados/desde-cero/`](../../resultados/desde-cero/LEEME.md). En metros por segundo y, entre paréntesis, cuántos de 192 casi se paran.

| Caso | La de la página | Repetida 1 | Repetida 2 | Repetida 3 |
|---|---|---|---|---|
| 5 patas | 0,90 (0) | 0,68 (0) | 0,75 (0) | 0,69 (0) |
| Recién perdida una | 0,76 (0) | 0,61 (6) | 0,39 (31) | 0,46 (21) |
| Recién perdidas dos | 0,43 (61) | 0,45 (60) | 0,25 (82) | 0,22 (99) |
| 4 patas de nacimiento | 0,78 (0) | 0,62 (0) | 0,51 (4) | 0,57 (3) |
| 3 patas de nacimiento | 0,62 (2) | 0,49 (30) | 0,37 (21) | 0,26 (80) |
| Colinas | 0,29 (64) | 0,19 (98) | 0,21 (96) | 0,23 (95) |
| Escalones | 0,28 (77) | 0,18 (125) | 0,23 (92) | 0,22 (106) |
| Hielo | 1,10 (0) | 0,72 (0) | 0,87 (0) | 0,87 (0) |
| Gravedad de la Luna | 0,85 (0) | 0,87 (0) | 1,03 (1) | 0,85 (0) |
| Empieza volcada | 0,88 (3) | 0,67 (1) | 0,67 (18) | 0,62 (16) |
| Sin mensajes entre piezas | -0,01 (192) | 0,00 (192) | 0,00 (192) | 0,00 (192) |
| 5 patas, sin nada de azar en los gestos | 0,70 (1) | 0,27 (71) | 0,59 (24) | 0,31 (87) |
| 5 patas, al acabar la primera fase | 0,97 (0) | 0,74 (0) | 0,84 (0) | 0,72 (0) |

- Con el azar con el que acabaron de practicar, todas andan, y todas se paran si se les cortan los mensajes.
- Pero no todas van igual de deprisa: la de la página, a 0,9, y las repetidas, a 0,68, 0,75 y 0,69. La diferencia ya estaba al acabar la primera fase.
- Sin nada de azar en los gestos, las repetidas aguantan mucho peor: casi se paran 71, 24 y 87 cuerpos de 192, y en la de la página, 1.
- Lo que sí sale siempre es levantarse: está en [Quién se levanta si empieza volcada](la-que-anda.md#quién-se-levanta-si-empieza-volcada).
- Con las rodillas cruzadas y 41 millones de decisiones más, la de la página va a 0,77 y la repetida que también practicó, a 0,72.

Los pesos y los 192 cuerpos de cada caso, en `resultados/desde-cero/`.

### La que escribe

Dos veces más, desde cero, con las mismas órdenes y otras semillas. El examen es el mismo: 2.304 heridas. En tanto por ciento de parecido con la forma que toca.

Las repetidas llegan hasta la vuelta 30.000 y no se duermen. Por eso se comparan con la nuestra en esa vuelta, y no con la de la página, que siguió hasta la 51.000 y se duerme.

| Momento | La nuestra, en la vuelta 30.000 | Repetida 1 | Repetida 2 |
|---|---|---|---|
| Recién crecida | 91,4 | 89,7 | 89,3 |
| Recién herida | 60 | 58,7 | 58,7 |
| 100 pasos después | 78,6 | 77 | 76,6 |
| 1.900 pasos después | 62,5 | 70,2 | 71,3 |
| Paso 2.000, sin haberla tocado | 72,7 | 80,1 | 83,5 |
| Se reconocen, 1.900 pasos después | 1.870 de 2.304 | 2.038 de 2.304 | 2.028 de 2.304 |
| Llegan a 0,90, recién crecidas | 1.601 | 1.196 | 1.148 |
| Llegan a 0,90, 100 pasos después | 714 | 432 | 406 |
| Llegan a 0,90, 1.900 pasos después | 67 | 88 | 128 |

A los 100 pasos las repetidas se curan parecido de media, pero llegan a 0,90 bastantes menos. Al final es al revés: aguantan mejor que la nuestra. Los pesos y las heridas, una a una, en `resultados/desde-cero/`.
