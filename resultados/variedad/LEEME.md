# Que «La que dibuja» no repita el mismo dibujo: la prueba que decidió cambiar a la cuarta red

La tercera red se entendía mucho mejor que la segunda, pero dibujaba siempre casi lo mismo: doce bicicletas pedidas, doce casi iguales. Practicó otra vez, ahora con premio también por no repetirse ([cómo se hizo](../../dibujo/fuente/variedad/LEEME.md)), y se midió contra las dos anteriores con comienzos que ninguna había visto. Las reglas están en [`PROTOCOLO.md`](PROTOCOLO.md), con cinco condiciones para cambiar la red. La red se cerró en [`CIERRE.md`](CIERRE.md), y luego se abrieron los comienzos. Es la que está en la página.

A cada dibujo de una persona se le deja la primera cuarta parte del trazo, se le dice a la red qué tiene que ser y ella lo acaba. Los revisores son IA, no personas, y no sabían de quién era cada dibujo.

**Lo que salió.** Pasa las cinco. Con un intento recupera casi dos tercios de la variedad que se había perdido, y se entiende igual.

**Lo que cuesta.** Al primer intento, si se les pregunta cuál está mejor terminado, los revisores prefieren la tercera, 281 votos a 203. Eligiendo entre 48, que es lo que se ve en la página, empatan. Y ahí la variedad que se recupera es menos: un tercio.

**Contra Google.** Con un intento cada una, empatan. Eligiendo entre 48, gana la nuestra, también contra un solo intento de la suya, que es su mejor modo. Gana por elegir mejor. En cuánto se reconoce lo que dibujan, según los revisores que dicen qué ven, no se ve diferencia.

Todos los márgenes son del 95 % y salen de sortear las cosas enteras 10.000 veces. Las diferencias se calculan antes de redondear.

## Las cinco condiciones

| | La segunda | La tercera | La cuarta | Hacía falta | |
|---|---|---|---|---|---|
| 1. Variedad, 16 intentos en cada una de las 256 cosas | 0,469 | 0,363 | 0,430 | 0,416 o más | pasa |
| 2. Cuál de los dos grupos de doce varía más, 511 votos a ciegas | | 114 | 397, el 77,7 % (72,7 a 82,5) | más del 60 % | pasa |
| 3. A la primera, revisores que dicen qué ven, 1.024 dibujos | 59,4 | 80,3 | 81,7, +1,5 (−0,9 a 3,9) | más de −5 | pasa |
| 4. Con 48, juez de fotos, 1.024 dibujos | | 91,5 | 93,7, +2,1 (0,4 a 3,9) | más de −3 | pasa |
| 5. Adivinar, 25.600 dibujos | | abajo | abajo | no bajar más de 1 | pasa |

De la segunda red, en la tercera fila, son 512. En la segunda fila hubo además un voto igual. Lo que tenía que pasar del límite, en la segunda, la tercera y la cuarta, es el extremo bajo del margen.

La quinta, por partes. Es cuántos dibujos de personas acierta a la primera, de cada 100, según lo que ve de cada uno. Las respuestas están en `examen/`:

| Lo que ve | La tercera | La cuarta | Diferencia, con su margen |
|---|---|---|---|
| El 15 % | 20,2 | 20,0 | −0,3 (−0,7 a 0,2) |
| El 25 % | 31,5 | 31,7 | +0,1 (−0,4 a 0,6) |
| El 50 % | 55,9 | 55,8 | −0,1 (−0,5 a 0,3) |
| El 75 % | 76,2 | 75,8 | −0,4 (−0,8 a 0,0) |
| El dibujo entero | 82,9 | 82,1 | −0,8 (−1,2 a −0,4) |

Con el dibujo entero sí acierta menos: el margen queda entero por debajo de cero. No llega al punto que ponía el protocolo, que hablaba de lo que baja y no del margen.

## La variedad

La distancia va de 0, el mismo dibujo, a 1, nada en común. Es la media de todas las parejas de finales de un mismo comienzo, uno por cada una de las 256 cosas.

| | La segunda | La tercera | La cuarta | Lo que sube la cuarta | De lo perdido, recupera | Cosas que varían más | Menos |
|---|---|---|---|---|---|---|---|
| Un intento, 16 finales | 0,469 | 0,363 | 0,430 | +0,067 (0,059 a 0,074) | 63 % (57 a 70) | 225 | 31 |
| Entre 48, 8 finales | 0,390 | 0,281 | 0,316 | +0,035 (0,027 a 0,043) | 32 % (25 a 39) | 179 | 77 |

- **Lo que se ve en la página es la segunda fila.** Al quedarse con uno de 48, elige siempre lo más típico. No estaba en las condiciones.
- **Las personas varían más.** Dieciséis dibujos de personas de la misma cosa están a 0,609. No parten del mismo comienzo, así que no es del todo comparable. Con todos en lo mismo, cuatro comienzos distintos de cada cosa y un intento, son 0,605 las personas, 0,519 la tercera y 0,545 la cuarta.
- **75 de las 256 cosas varían más que con la segunda red**, y las demás, menos. Con 48, 54.
- **Lo que menos varía:** ojo, 0,18; cuchillo, 0,19; micrófono, 0,20, y cepillo de dientes, 0,21.
- **Lo que más pierde:** ratón, de 0,68 a 0,58; pincel, de 0,43 a 0,36, y elefante, de 0,54 a 0,48.

Las tres que se vigilaban y dos que se repetían mucho:

| | Un intento, la segunda | La tercera | La cuarta | Entre 48, la segunda | La tercera | La cuarta |
|---|---|---|---|---|---|---|
| Bicicleta | 0,52 | 0,44 | 0,55 | 0,49 | 0,14 | 0,26 |
| Coche | 0,56 | 0,39 | 0,55 | 0,37 | 0,27 | 0,31 |
| Dragón | 0,41 | 0,39 | 0,42 | 0,43 | 0,27 | 0,42 |
| Casa | 0,45 | 0,26 | 0,33 | 0,28 | 0,21 | 0,29 |
| Cara | 0,41 | 0,26 | 0,44 | 0,34 | 0,26 | 0,27 |

**A ojos de otro.** Seis revisores vieron doce finales de cada red, desde el mismo comienzo, y dijeron en qué grupo había dibujos más distintos. Cada pareja la vieron dos. Eligen la cuarta en 192 cosas, la tercera en 50, y en 14 no se deciden.

## Si se entiende

Revisores a los que no se pregunta cuál prefieren: solo dicen qué es cada dibujo, entre las 256 cosas. Todo en una sola tanda, 3.584 dibujos mezclados y 19 revisores, así que estas cifras se pueden comparar entre sí. De cada 100:

| | A la primera | Eligiendo entre 48 |
|---|---|---|
| La segunda | 59,4 (304 de 512) | sin medir |
| La tercera | 80,3 (822 de 1.024) | 86,7 (444 de 512) |
| La cuarta | 81,7 (837 de 1.024) | 85,4 (437 de 512) |

| | Diferencia, en los mismos comienzos | |
|---|---|---|
| La cuarta menos la tercera, a la primera | +1,5 (−0,9 a 3,9) | empate |
| La cuarta menos la tercera, entre 48 | −1,4 (−4,9 a 2,1) | empate |
| La cuarta menos la segunda, a la primera | +20,9 (16,6 a 25,2) | gana la cuarta |
| La cuarta, entre 48 menos a la primera | +2,1 (−1,0 a 5,3) | empate |
| La tercera, entre 48 menos a la primera | +5,9 (2,5 a 9,2) | gana elegir |

- **Con la cuarta, elegir entre 48 casi no sube lo que se entiende** en las 256 cosas, según estos revisores. En las 94 que también tiene Google sí sube: 6,9 puntos (2,9 a 10,9).
- **El juez de fotos dice más**: 63,4, 85,4 y 87,8 a la primera, y 91,5 y 93,7 con 48. A la cuarta, en los mismos dibujos, le pone 6 puntos más que los revisores a la primera y 9 con 48. Ve además ventaja donde ellos ven empate: +2,4 (0,4 a 4,5) a la primera sobre la tercera. No es de fiar para eso, por lo que se dice abajo.
- **Cosa a cosa, a la primera**, y según los revisores: 53 suben, 160 quedan igual y 43 bajan. Pierden dos dibujos de cuatro o más: batería, de 4 a 0, y diamante, estrella, lámpara de araña y collar. Los ganan granero y balón de fútbol, de 0 a 3, y puente, pizza, zapato, mochila, dragón, escorpión, tigre y tostadora. Con cuatro comienzos por cosa, uno arriba o abajo puede ser azar. La batería, eligiendo entre 48, la reconocen dos de dos con las dos redes.
- **Bicicleta, coche y dragón**, 40 comienzos más de cada una. A la primera, el juez de fotos reconoce 40, 40 y 33. De la tercera, 39, 40 y 28, y de la segunda, 23, 26 y 6.

Según entre cuántos elige la cuarta, con el juez de fotos y los mismos 1.024 comienzos:

| Entre cuántos elige | 1 | 4 | 16 | 32 | 48 | 64 | 48, solo por la nota |
|---|---|---|---|---|---|---|---|
| De cada 100 | 87,8 | 93,1 | 92,4 | 92,8 | 93,7 | 93,1 | 90,9 |

## Lo que cuesta

La otra pregunta: cuál de los dos finales está mejor terminado. Diez revisores, dos votos por pareja y 256 parejas en cada fila, una por cosa.

| | Votos a la cuarta | A la otra | Parte de la cuarta, con su margen | |
|---|---|---|---|---|
| A la primera, contra la tercera | 203 | 281 | 41,9 % (35,9 a 47,7) | gana la tercera |
| Entre 48, contra la tercera | 239 | 248 | 49,1 % (43,2 a 55,1) | empate |
| A la primera, contra la segunda | 409 | 100 | 80,4 % (75,7 a 84,8) | gana la cuarta |
| Entre 48, contra la segunda | 389 | 121 | 76,3 % (71,3 a 81,0) | gana la cuarta |

En el móvil la página elige entre 32. Con 32 no se ha preguntado a los revisores.

## Contra sketch-rnn, la red de Google

Son 752 comienzos nuevos, ocho por cada una de las 94 cosas que tienen las dos, y las mismas redes y ajustes de Google que en [la primera comparación](../sketch-rnn/LEEME.md). Veinticuatro revisores que dicen qué ven, en una sola tanda de 4.512 dibujos mezclados. De cada 100:

| | Comienzos | La nuestra | sketch-rnn | Diferencia, con su margen | |
|---|---|---|---|---|---|
| Un intento cada una | 752 | 79,1 | 75,3 | +3,9 (−0,4 a 8,0) | empate |
| Entre 48, cada una con su nota | 376 | 84,6 | 70,5 | +14,1 (9,0 a 19,1) | gana la nuestra |
| Entre 48, la nuestra elige en las dos | 752 | 83,9 | 82,4 | +1,5 (−3,1 a 5,9) | empate |
| La nuestra entre 48, la suya con un intento, su mejor modo | 376 | 84,6 | 74,2 | +10,4 (4,8 a 16,2) | gana la nuestra |
| La segunda red, un intento cada una | 376 | 50,5 | 76,3 | −25,8 (−31,9 a −19,7) | gana la suya |

Terminados por la persona que los empezó se reconocen 74,7 (281 de 376).

La cuarta fila era un empate con la tercera red. No decide nada por sí sola: es otra manera de ver lo mismo, que la nuestra sabe cuál de sus dibujos vale.

**El juez de fotos y los que votan entre dos sí ven ventaja con un solo intento, y hay razones para no fiarse.** Están [más abajo](#lo-que-puede-inclinar-la-balanza). Lo que dice el juez, de cada 100 y en los 752:

| | La nuestra | sketch-rnn | Diferencia, con su margen |
|---|---|---|---|
| Un intento cada una | 89,1 | 76,1 | +13,0 (9,2 a 17,0) |
| Entre 48, cada una con su nota | 93,6 | 73,8 | +19,8 (15,6 a 24,1) |
| Entre 48, la nuestra elige en las dos | 94,9 | 89,5 | +5,5 (2,7 a 8,4) |

Y a ciegas, cuál está mejor terminado, con seis revisores y tres votos por pareja:

| | Votos a la nuestra | A la suya | Parte de la nuestra, con su margen |
|---|---|---|---|
| Un intento cada una, 94 parejas | 185 | 97 | 65,6 % (56,4 a 74,8) |
| Entre 48, cada una con su nota, 188 parejas | 476 | 87 | 84,5 % (79,2 a 89,4) |
| La nuestra entre 48, la suya con un intento, 94 parejas | 225 | 57 | 79,8 % (72,0 a 87,2) |

Con nota de 0 a 3, mezclados y dos notas por dibujo:

| | Nota media | Flojos, con un 0 o un 1 |
|---|---|---|
| La nuestra, un intento | 1,97 | 26,1 % |
| La nuestra, eligiendo entre 48 | 2,30 | 12,8 % |
| sketch-rnn, un intento | 1,46 | 52,1 % |
| sketch-rnn, eligiendo entre 48 | 1,38 | 59,6 % |
| La persona que lo empezó | 1,39 | 59,0 % |

## Si elige la nuestra en las dos

Es la tercera fila de la primera tabla de arriba. Las dos hacen 48 finales de cada comienzo, y con los de las dos se queda la nuestra, con la regla de la página: les pone nota, vuelve a mirar los ocho mejores sin saber qué eran y elige uno. Los nuestros se hacen enteros, sin abandonar ninguno a medias.

- **A los dibujos de Google les va mucho mejor si los elige la nuestra**: en los mismos 376 comienzos, 82,2 en vez de 70,5, que son 11,7 más (6,1 a 17,3). Con eso empatan con los nuestros.
- **Con su propia nota no gana nada al elegir**: 70,5 entre 48 y 74,2 con un intento, −3,7 (−8,8 a 1,6), un empate.
- De ahí sale «gana por elegir mejor». [Con la tercera red](../primer-intento/mismo-elector/LEEME.md) salió lo mismo, 84,4 y 83,5.

Lo que reconoce el juez de fotos con otras maneras de elegir está en `contra-google/otras-maneras-de-elegir.json`, tal como llegó.

## Lo que puede inclinar la balanza

- **A favor de la cuarta, en la variedad.** El premio por no repetirse medía lo distintas que son las fotos de sus finales, y la primera condición mide lo mismo. La segunda, no: ahí son los revisores los que miran. La distancia entre fotos también cuenta que un trazo se mueva un poco: en la cara sube de 0,26 a 0,44, y quien la hizo avisa de que a la vista siguen siendo doce sonrisas.
- **A favor de la nuestra, el juez de fotos.** El que examina no premia ni elige, pero aprendió de la misma colección de dibujos que el que daba el premio. En los mismos dibujos que vieron los revisores, a la nuestra le pone 10,0 puntos más que ellos con un intento y 9,3 con 48, y a la de Google, 0,8 las dos veces. Cuando elige la nuestra en las dos, 11,0 y 7,0: son 4,0 a favor (−0,5 a 8,6), y la ventaja que ve es de 5,5.
- **A favor de la nuestra, los revisores que votan entre dos.** Son del mismo tipo que los que pusieron las notas con las que aprendió a gustar. Por eso manda lo que dicen los que solo ponen nombres.
- **Los votos valen menos de lo que parecen.** Los que ven la misma pareja coinciden el 88,7 % de las veces contra nuestras otras redes, y el 94,7 % contra la de Google. No son dos ni tres personas.
- **A cada dibujo le pone nombre un solo revisor.** Ninguno ve dos finales del mismo comienzo.
- **Las dos tablas comparten comienzos.** 376 de los 752 contra Google están también entre los 1.024. No son dos pruebas independientes, aunque los revisores son otros.
- **A favor de la de Google.** Al menos 462 de los 752 dibujos están entre los que publicó para entrenarla. No se le nota: con un intento, los revisores le reconocen 74,2 de cada 100 de esos y 76,9 de los demás.
- **En contra de la de Google.** Es de 2017, y aprendió a imitar a personas, no a que se la reconozca. Sus 48 se dibujan a 0,4 de temperatura, lo que mejor le iba cuando elegía con su regla. Con la nuestra no se ha probado otra.

## Lo que no se demuestra

- **Que ya no se repita.** Varía menos que las personas y, en la mayoría de las cosas, menos que la segunda red.
- **Que dibuje mejor que la tercera.** A la primera gusta menos, y se entiende igual.
- **Que las dos, la nuestra y la de Google, dibujen igual de bien.** Con 752 dibujos de cada una no se ve una ventaja de menos de unos cuatro puntos. Y con el mismo elector no se ha preguntado cuál está mejor dibujado, solo qué es cada dibujo.
- **Que la entienda mejor una persona.** Ninguna ha votado.
- **Que mejore o empeore en una cosa concreta.** Con cuatro comienzos no se puede saber.
- **Que las reglas se escribieran antes.** El protocolo dice 5:21, el cierre, 7:45, y la prueba acabó a las 8:32, siempre del 25 de diciembre y en hora UTC. Son horas que ponemos nosotros. Este repositorio lo recibió todo junto, ya acabado, así que su historia no lo prueba.
- Lo que sí se puede comprobar aquí: que los comienzos son los que dice la huella del protocolo y salen de su semilla, que la red de la página es la que dice el cierre y que los dibujos guardados son los que hacen las tres redes con esos comienzos.

Estos comienzos ya están gastados. Otra red pide otros.

## Contado otra vez

Se hizo para traerlo aquí, con los programas reescritos. Una parte se repite cada vez con `pruebas/variedad.test.mjs`.

- **Los comienzos.** El programa que los aparta, con los dibujos de aprender delante, da el mismo fichero byte a byte.
- **Los dibujos.** Los 1.520 comienzos de la prueba, terminados otra vez con las tres redes: la tercera y la cuarta, a la primera y con 48, y la segunda, a la primera. Son 7.600 dibujos, y salen iguales punto por punto. También los 12.288 de los dieciséis intentos.
- **La elección entre los 48 de cada red.** La de los nuestros se ha repetido en 94 comienzos, uno por cosa, y elige el mismo dibujo en los 94. La de los de Google, solo en 16, los de sol y diamante, porque sus 48 no están guardados y hay que volver a dibujarlos: los 16, iguales.
- **Los de sketch-rnn.** En ocho de las 94 cosas: abeja, bicicleta, búho, calavera, cerdo, diamante, sol y tienda de campaña. Son 64 comienzos con un intento y, en sol y diamante, 16 a 0,62 de temperatura y 16 eligiendo entre 48 con su nota. Los 96 dibujos salen iguales punto por punto. Las otras 86 cosas no se han repetido.
- **El juez de fotos.** En PyTorch, los mismos aciertos uno por uno. En numpy, con números de 32 bits, cambia algún dibujo dudoso, tres como mucho en cada fila. De las cifras de estas tablas solo se mueven dos: la cuarta a la primera, 900 donde eran 899 de 1.024, y sketch-rnn con un intento, 574 donde eran 572 de 752. La cuarta condición sale igual.
- **La variedad.** Las distancias de las 256 cosas, medidas otra vez desde los dibujos guardados: las mismas.
- **Los nombres y los votos.** Desde lo que devolvió cada revisor salen las mismas cuentas. Los márgenes se mueven alguna décima según el sorteo, y ninguno cambia de lado.
- **Las hojas.** Todas se han vuelto a pintar con los programas de aquí y con los de aquel día, y salen idénticas: 344 de los nombres, 43 de los grupos, 57 de elegir entre dos de las nuestras y 29 contra Google. Las claves, también. La semilla de las 57 no se apuntó. Se sacó probando hasta que salió la clave guardada.
- **El examen.** Los 25.600 dibujos, contestados otra vez por la cuarta. El resumen de aquel día, `examen/junta.txt`, sale idéntico. Las respuestas dibujo a dibujo que hay aquí son las de hoy, porque las de entonces no llegaron.
- **Lo que no se ha repetido.** Los revisores no han vuelto a mirar nada, y los dibujos que Google publicó para entrenar la suya no se han vuelto a bajar: los 462 salen de `contra-google/vistos.json`, tal como llegó. Tampoco la tabla de entre cuántos elige, salvo sus columnas de 1 y de 48: los otros dibujos no están guardados.

## Qué hay aquí

En los ficheros, «antes» es la segunda red; «ahora», la tercera, que era la de la página el día de la prueba, y «nueva», la cuarta, la que está desde entonces. «google» es sketch-rnn. En `contra-google/` se usan los nombres de la primera comparación: «nuestra» es la cuarta y «suya», la de Google.

| | |
|---|---|
| `PROTOCOLO.md`, `CIERRE.md` | las reglas y la red cerrada, tal como se escribieron |
| `comienzos.json.gz` | los comienzos: 1.024 de desarrollo, 1.400 de prueba y 120 de bicicleta, coche y dragón |
| `terminados.json.gz` | todos los dibujos de la prueba, con cómo los acaba cada quien |
| `dieciseis-intentos.json.gz`, `ocho-de-48.json.gz` | los finales con que se mide la variedad, de las tres redes |
| `variedad.json`, `variedad-distintos.json` | la variedad, cosa a cosa, y entre comienzos distintos |
| `nombres.json` | lo que dijeron ver los revisores, contado |
| `juez.json`, `aciertos.json`, `intentos.json` | lo que reconoce el juez de fotos, caso a caso y según entre cuántos elige |
| `a-ciegas/` | de quién era cada casilla (`claves/`), lo que devolvió cada revisor (`respuestas/`), los votos (`votos/`) y lo que se les pidió (`encargos/`) |
| `contra-google/` | los votos y las notas contra sketch-rnn, y qué dibujos había visto (`vistos.json`) |
| `examen/` | las respuestas de la cuarta en los 25.600 dibujos del examen y en los 5.120 que el juego no reconoció, y sus cuentas |
| `programas/` | con qué se hizo; las órdenes, en [`programas/ORDENES.md`](programas/ORDENES.md) |

- **Las huellas del cierre.** La de la cuarta red es la de `dibujo/fuente/pesos-completos.bin`. La que da para la de la página, `16bd0105…`, no es la de ningún fichero que haya llegado: la de `dibujo/registros/tercera-red/pesos-completos.bin` es `1f135dd7…`, la que cerró [la prueba anterior](../primer-intento/CIERRE.md). Es esa la que se midió: con ella salen, punto por punto, los dibujos guardados.
- **Las rutas del protocolo** son las de entonces. `primer-intento/pesos.js` es hoy `dibujo/registros/tercera-red/pesos.js`. El juez de fotos de siempre, `datosweb2/juez.pt`, está en `dibujo/registros/juez/juez.npz`.
- **Los encargos** llevan las mismas palabras. Solo se ha quitado la ruta de la carpeta donde estaban las hojas, que era de otra máquina, y se ha dado formato al programa que los reparte.
- **`desarrollo`**, en los nombres, no es de la prueba. Son los que se preguntaron antes de cerrar, con la tanda anterior, `variedad-3`: 82,0 y 80,5 de la tercera, +1,6 (−1,5 a 4,8). La que se cerró no se pasó por revisores antes.
- **`antes48`**, la segunda red eligiendo entre 48, no llegó con los demás dibujos. Son 256, uno por cosa, y se han vuelto a dibujar aquí para poder pintar otra vez sus hojas.

Los dibujos de personas son de Quick, Draw!, de Google, con licencia CC BY 4.0. Los pesos de sketch-rnn no están aquí: tienen licencia Apache 2.0 y se bajan como dicen [las órdenes de la prueba anterior](../primer-intento/programas/ORDENES.md#repetir-la-prueba-entera).
