# «La que dibuja» al primer intento: la prueba que decidió cambiar la red

> Se midió con la tercera red, la que llevó la página desde la noche del 24 de diciembre hasta la mañana del 25 ([`dibujo/registros/tercera-red/`](../../dibujo/registros/tercera-red/LEEME.md)). «La nueva» es siempre esa, y «la de antes», la segunda. La de ahora es la cuarta: es esta después de practicar también por no repetirse, y se midió en [`resultados/variedad/`](../variedad/LEEME.md).

La red que había en la página dibujaba bien eligiendo entre 48 intentos, pero a la primera solo se le reconocían 65 dibujos de cada 100. Practicó una tarde con premio ([cómo se hizo](../../dibujo/fuente/premio/LEEME.md)) y se midió contra la de antes, con comienzos que ninguna de las dos había visto. Las reglas están en [`PROTOCOLO.md`](PROTOCOLO.md), con cinco condiciones para cambiar la red. La red se cerró en [`CIERRE.md`](CIERRE.md), y luego se abrieron los comienzos.

A cada dibujo de una persona se le deja la primera cuarta parte del trazo, se le dice a la red qué tiene que ser y ella lo acaba. Luego se mira de dos maneras: si lo reconoce el juez de fotos, que es otra red y solo ve el dibujo acabado, y cuál de dos finales prefieren unos revisores a ciegas. Los revisores son IA, no personas.

**Lo que salió.** Pasa las cinco. A la primera se le reconocen 86,5 de cada 100, y a la de antes, 64,6. Queda a la par de la de antes cuando elegía entre 48.

**Lo que empeora.** Dibuja menos variado: cuando repite el mismo comienzo, los dibujos se parecen más entre ellos. En 13 cosas de las 256 se le reconoce algún dibujo menos a la primera, y en 13 con 48. Lo de la variedad se arregló después, en parte, con [la red siguiente](../variedad/LEEME.md).

**Contra Google.** Si las dos eligen entre 48, gana a sketch-rnn de las tres maneras en que se ha medido. Contra la suya a la primera, que es su mejor modo, gana según el juez de fotos y los votos; según revisores que dicen qué ven, empatan por poco. A la primera las dos, depende: ganó en esta prueba, pero en [otra que se hizo después](nombres-a-ciegas/LEEME.md), con revisores que tenían que decir qué era cada dibujo, empatan. Gana por elegir mejor. En cuánto se reconoce lo que dibujan, según los revisores que dicen qué ven, no se ve diferencia: si la nuestra elige también entre los de Google, [vuelven a empatar](mismo-elector/LEEME.md).

Todos los márgenes son del 95 % y salen de sortear las cosas enteras 10.000 veces. Las diferencias se calculan antes de redondear.

## Las cinco condiciones

| | La de antes | La nueva | Diferencia, con su margen | Hacía falta | |
|---|---|---|---|---|---|
| 1. A la primera, juez de fotos, 1.024 dibujos | 64,6 | 86,5 | +22,0 (18,7 a 25,3) | más de +5 | pasa |
| 2. A la primera, revisores a ciegas, 512 votos | 71 | 437 | 86,0 % (81,9 a 89,8) | más del 55 % | pasa |
| 3. Con 48, juez de fotos, 1.024 dibujos | 84,6 | 92,7 | +8,1 (5,9 a 10,4) | más de −3 | pasa |
| 4. Con 48, revisores a ciegas, 512 votos | 120 | 385 | 76,2 % (71,1 a 81,1) | más del 45 % | pasa |
| 5. Adivinar, 25.600 dibujos | abajo | abajo | sube menos de un punto | no bajar más de 1 | pasa |

Lo que tenía que pasar del límite es el extremo bajo del margen. Hubo además 4 votos iguales en la segunda y 7 en la cuarta. Terminados por la persona que los empezó se reconocen 79,8.

La nueva a la primera contra la de antes eligiendo entre 48: +2,0 (−0,8 a 4,7). Un empate.

La quinta, por partes. Es cuántos dibujos de personas acierta a la primera, de cada 100, según lo que ve de cada uno:

| Lo que ve | La de antes | La nueva | Diferencia, con su margen |
|---|---|---|---|
| El 15 % | 20,0 | 20,2 | +0,2 (−0,1 a 0,6) |
| El 25 % | 31,2 | 31,5 | +0,3 (−0,1 a 0,7) |
| El 50 % | 55,7 | 55,9 | +0,2 (−0,2 a 0,6) |
| El 75 % | 75,8 | 76,2 | +0,4 (0,0 a 0,8) |
| El dibujo entero | 82,2 | 82,9 | +0,6 (0,3 a 1,0) |

No baja en ninguna de las cinco, que es lo que se pedía. Que acierte más solo se ve claro con el dibujo entero.

## Contra sketch-rnn, la red de Google

Son 752 comienzos, ocho por cada una de las 94 cosas que tienen las dos, y las mismas redes y ajustes de Google que en [la comparación anterior](../sketch-rnn/LEEME.md). Cuántos reconoce el juez de fotos, de cada 100:

| | A la primera | Eligiendo entre 48 |
|---|---|---|
| La nueva | 84,2 | 93,0 |
| sketch-rnn | 76,5 | 74,5 |
| La de antes | 57,0 | 80,5 |
| La persona que lo empezó | 78,6 | |

| La nueva menos sketch-rnn | Diferencia, con su margen | |
|---|---|---|
| Las dos a la primera | +7,7 (2,8 a 12,8) | gana la nueva |
| Las dos eligiendo entre 48 | +18,5 (14,1 a 23,0) | gana la nueva |
| La nueva entre 48, la suya en su mejor modo, a la primera | +16,5 (11,6 a 21,5) | gana la nueva |
| La nueva a la primera, la suya entre 48 | +9,7 (5,5 a 14,2) | gana la nueva |

La suya, a la primera, dibuja a 0,1 de temperatura, que es lo que mejor le va. A 0,62, que es la nuestra, se le reconocen 68,9.

| A ciegas, cuál está mejor terminado | Votos a la nueva | A la suya | Parte de la nueva, con su margen | |
|---|---|---|---|---|
| Las dos a la primera, 94 parejas | 179 | 103 | 63,5 % (53,9 a 72,7) | gana la nueva |
| Las dos eligiendo entre 48, 188 parejas | 491 | 73 | 87,1 % (81,9 a 91,8) | gana la nueva |
| La nueva entre 48, la suya a la primera, 94 parejas | 211 | 71 | 74,8 % (66,3 a 82,6) | gana la nueva |

Con nota de 0 a 3, a ciegas y mezclados, 94 comienzos y dos notas por dibujo:

| | Nota media | Flojos, con un 0 o un 1 |
|---|---|---|
| La nueva, a la primera | 2,05 | 26,6 % |
| La nueva, eligiendo entre 48 | 2,42 | 10,1 % |
| sketch-rnn, a la primera | 1,50 | 47,3 % |
| sketch-rnn, eligiendo entre 48 | 1,30 | 62,8 % |
| La persona que lo empezó | 1,35 | 60,1 % |

**A la primera, estos votos y este juez no bastan para decir que se la entiende mejor.** Los que votan son del mismo tipo que los que pusieron las notas del premio, y el juez aprendió de la misma colección de dibujos que el otro juez que también lo daba. Cuando otros revisores, sin elegir entre dos, dijeron qué era cada dibujo, acertaron 77,0 de cada 100 de la nueva y 75,1 de sketch-rnn: +1,9 (−2,4 a 6,1). Eligiendo entre 48, 81,6 y 70,7. Y la nueva entre 48 contra la suya a la primera, en los mismos comienzos, 81,6 y 76,6: +5,1 (−0,3 a 10,6), un empate. Está en [`nombres-a-ciegas/`](nombres-a-ciegas/LEEME.md).

## Bicicletas, coches y dragones

Eran las que peor salían. Se apartaron 40 comienzos más de cada una. Cuántos reconoce el juez de fotos, de 40:

| | A la primera, la de antes | La nueva | Con 48, la de antes | La nueva | Las personas |
|---|---|---|---|---|---|
| Bicicleta | 17 | 36 | 29 | 39 | 31 |
| Coche | 28 | 39 | 39 | 39 | 35 |
| Dragón | 3 | 30 | 12 | 33 | 20 |

En las bicicletas, a sketch-rnn se le reconocen 31 a la primera y 30 con 48. De coches y dragones no publicó red.

Los revisores, a ciegas y con 240 votos en cada caso, prefieren la nueva 223 veces a la primera y 221 con 48. Por cosas, de 80 votos: bicicleta, 80 y 74; coche, 74 y 70; dragón, 69 y 77. No llevan margen porque son solo tres cosas.

## Lo que empeora

**Dibuja menos variado.** Se dibujaron 16 finales del mismo comienzo, uno por cada una de las 256 cosas, y se midió cuánto se distinguen: 0 es el mismo dibujo y 1, nada en común.

| | Distancia media |
|---|---|
| La de antes | 0,470 |
| La nueva | 0,357 |
| 16 dibujos de personas de la misma cosa | 0,609 |

Lo de las personas no es del todo comparable: son 16 dibujos enteros de 16 personas, no 16 finales del mismo comienzo. Por eso se midió después, fuera del protocolo, con todos en lo mismo: los cuatro comienzos distintos que hay de cada cosa en la prueba, terminados por cada quien (`variedad-distintos.json`).

| | A la primera | Con 48 |
|---|---|---|
| La de antes, comienzos distintos | 0,591 | 0,547 |
| La nueva, comienzos distintos | 0,520 | 0,487 |
| Las personas que los empezaron | 0,614 | |

Sigue siendo la menos variada, pero la distancia con las personas es mucho menor de lo que hace pensar la primera tabla.

**Hay cosas que se le reconocen menos.**

| | Cosas que suben | Igual | Bajan | Dibujos que gana | Que pierde |
|---|---|---|---|---|---|
| A la primera | 143 | 100 | 13 | 268 | 43 |
| Eligiendo entre 48 | 75 | 168 | 13 | 111 | 28 |

- A la primera pierden un dibujo de cuatro: cactus, uvas, hamburguesa, casa, cerdo, piña, tiburón, osito, árbol, sándwich, jersey, jeringuilla y jarrón.
- Con 48 pierde dos el violín, y uno, perro, casa, mono, cebra, escoba, taladro, batería, pluma, sartén, casco, rastrillo y monopatín.
- Solo la casa está en las dos listas. Con cuatro comienzos por cosa, un dibujo arriba o abajo puede ser azar.

**Elegir aporta menos que antes.** Los mismos 1.024 comienzos, según entre cuántos elige la nueva, con el juez de fotos. Se midió después de la prueba:

| Entre cuántos elige | 1 | 4 | 16 | 32 | 48 | 64 | 48, solo por la nota |
|---|---|---|---|---|---|---|---|
| De cada 100 | 86,5 | 92,7 | 92,4 | 91,8 | 92,7 | 92,2 | 89,9 |

De uno a cuatro sube seis puntos. De cuatro en adelante, este juez ya no ve ninguna mejora.

## Lo que puede inclinar la balanza

- **A favor de la nueva, los revisores.** Practicó con la nota de una red que había aprendido de revisores de IA, del mismo tipo que los de esta prueba. Es decir, practicó lo que a ellos les gusta.
- **A favor de la nueva, el juez de fotos.** El que examina no se usó para practicar ni para elegir. Pero parte del premio lo daba otro juez de fotos, que aprendió de la misma colección de dibujos de personas, con otro sorteo y otra forma. El premio subía cuando el dibujo se reconocía, y eso es lo que se mide.
- **A favor de la nueva, algo que no se hizo como decía el protocolo.** El juez que da premios tenía que ser distinto, «con otra forma, otros dibujos y otro grosor de trazo». La forma es otra; lo demás, solo en parte. Un tercio de las fotos con las que aprendió llevan el mismo grosor que las del examen y, al practicar, los dibujos de la red se pintaron siempre con ese. Uno de cada diez de sus dibujos salió también en el sorteo del juez que examina; de los que vio, el otro vio uno de cada veinte. Cuánto ayuda todo eso a la nueva no lo sabemos.
- **Que se la reconozca más que a las personas no quiere decir que dibuje mejor.** Quiere decir que hace lo más típico. Va con lo de arriba: menos variado.
- **Los votos valen menos de lo que parecen.** Contra la de antes hubo dos votos por pareja, de seis revisores que coinciden el 93,0 % de las veces. Contra Google, tres, que coinciden el 94,7 %. No son dos ni tres personas. Cuántos revisores y cuántos votos no estaba escrito en el protocolo.
- **Las dos tablas comparten dibujos.** De los 752 comienzos contra Google, 376 están también entre los 1.024 contra la de antes. No son dos pruebas independientes.
- **A favor de la de Google.** Sus ajustes se buscaron con el mismo juez que decide, y 444 de los 752 dibujos, por lo menos, están entre los que publicó para entrenarla. No se le nota: se le reconocen 76,1 de cada 100 de esos y 76,9 de los demás.
- **En contra de la de Google.** Es de 2017, y aprendió a imitar a personas, no a que se la reconozca. De sus 94 redes, 54 son de las pequeñas. Donde es de las grandes, la nueva le saca +9,4 a la primera (1,9 a 17,2) y +19,7 con 48 (13,8 a 25,9). Donde es de las pequeñas, +6,5 (0,0 a 13,0) y +17,6 (11,6 a 23,6). O sea, no gana por el tamaño de las suyas.
- **Las 94 cosas de Google le cuestan más a la nuestra**: a la primera, 83,8 de cada 100 en ellas y 88,1 en las otras 162, contando los 1.024.

## Lo que no se demuestra

- **Que las reglas se escribieran antes.** El protocolo dice 16:31, el cierre, 20:57, y la prueba acabó a las 21:15, siempre del 24 de diciembre y en hora UTC. Son horas que ponemos nosotros. Este repositorio lo recibió todo junto, ya acabado, así que su historia no lo prueba.
- Lo que sí se puede comprobar aquí: que los comienzos son los que dice la huella del protocolo y salen de su semilla, que la tercera red es la que dice el cierre, y que los dibujos guardados son los que hacen las dos redes con esos comienzos.
- **Que la entienda mejor una persona.** Ninguna ha votado.
- **Que gane a Google a la primera.** Con el juez de fotos y con las parejas, sí. Diciendo qué es cada dibujo, no.
- **Que mejore en una cosa concreta**, menos en las tres de arriba. Con cuatro comienzos no se puede saber.

Estos comienzos ya están gastados. Otra red pide otros.

## Contado otra vez

Se hizo para traerlo aquí, con los programas reescritos. Una parte se repite cada vez con `pruebas/primer-intento.test.mjs`.

- **Los comienzos.** El programa que los aparta, con los dibujos de aprender delante, da el mismo fichero byte a byte.
- **Los dibujos.** Los 1.520 comienzos de la prueba, terminados otra vez con las dos redes, a la primera y con 48. Son 6.080 dibujos, y salen iguales punto por punto.
- **Los de sketch-rnn**, en las 46 cosas cuyas redes teníamos: 368 comienzos, y otras 40 bicicletas. De los 368 salen iguales punto por punto 365 a la primera, 366 a 0,62 de temperatura y 203 eligiendo entre 48. En casi todos los demás algún punto cambia en el último decimal; cinco de los de 48 son otro dibujo. El juez reconoce los mismos, menos uno de los de 48: 264 donde eran 265. Las 40 bicicletas, iguales. Las otras 48 cosas no se han podido repetir.
- **El juez de fotos.** En PyTorch, los mismos aciertos uno por uno. En numpy, con números de 32 bits, cambia algún dibujo dudoso. En los 1.024 reconoce 887 y 660 a la primera, de la nueva y de la de antes, donde eran 886 y 661; con 48, 950 y 866 donde eran 949 y 866. En los 752, 632 y 700 de la nueva donde eran 633 y 699, y los mismos de sketch-rnn. Las cinco condiciones siguen pasando.
- **Los votos.** Desde lo que devolvió cada revisor salen las mismas cuentas y los mismos márgenes. Las 43 hojas de la nueva contra la de antes se han vuelto a pintar y salen idénticas a las que hace el programa de aquel día. Las 29 contra Google también se han vuelto a pintar, y el reparto sale idéntico; las imágenes no hay con qué compararlas, porque ni las de aquel día ni su programa están aquí.
- **El examen.** Los 25.600 dibujos, contestados otra vez por la nueva. El resumen de aquel día, `examen/junta.txt`, sale idéntico. Las respuestas dibujo a dibujo que hay aquí son las de hoy, porque las de entonces no llegaron.
- **Lo demás.** Las respuestas en los 5.120 dibujos que el juego no reconoció, los 16 finales de cada cosa con las dos redes y los 1.024 comienzos eligiendo entre 4, 16, 32, 48 y 64, también hechos otra vez: las mismas cifras.
- **Lo que no se ha repetido.** Los revisores no han vuelto a mirar nada, y los dibujos que Google publicó para entrenar la suya no se han vuelto a bajar: los 444 salen de `contra-google/vistos.json`, tal como llegó.

## Qué hay aquí

En los ficheros, «nueva» es la red que salió de la prueba, la tercera; «ahora», la que había entonces, la segunda, y «google», sketch-rnn. En `contra-google/` se usan los nombres de la comparación anterior: «nuestra» es la nueva y «suya», la de Google.

| | |
|---|---|
| `PROTOCOLO.md`, `CIERRE.md` | las reglas y la red cerrada, tal como se escribieron |
| `comienzos.json.gz` | los comienzos: 1.024 de desarrollo, 1.400 de prueba y 120 de bicicleta, coche y dragón |
| `terminados.json.gz` | todos los dibujos de la prueba, con cómo los acaba cada quien |
| `juez.json`, `aciertos.json` | lo que reconoce el juez de fotos, y caso a caso |
| `detalles.json` | las cuentas de este documento que no se hicieron aquel día: todas las cosas que bajan, las 94 y las demás, y según el tamaño de las redes de Google |
| `a-ciegas/` | la nueva contra la de antes: qué había a cada lado (`claves/`), lo que devolvió cada revisor (`respuestas/`), los votos (`votos/`) y lo que se les pidió (`encargos/`) |
| `contra-google/` | lo mismo contra sketch-rnn, con las notas, y qué dibujos había visto (`vistos.json`) |
| `examen/` | las respuestas de la nueva en los 25.600 dibujos del examen y en los 5.120 que el juego no reconoció, y sus cuentas |
| `variedad.json`, `variedad-distintos.json`, `intentos.json` | la distancia entre 16 finales y entre comienzos distintos, y cuántos se reconocen según entre cuántos elige |
| `nombres-a-ciegas/` | la otra prueba, la que se hizo después: revisores que dicen qué es cada dibujo |
| [`mismo-elector/`](mismo-elector/LEEME.md) | la nuestra elige entre los 48 de cada red: quién dibuja mejor |
| `programas/` | con qué se hizo; las órdenes, en [`programas/ORDENES.md`](programas/ORDENES.md) |

- **Las rutas del protocolo** son las de entonces. `fuente/pesos-completos.bin`, la red de antes, es hoy `dibujo/registros/segunda-red/pesos-completos.bin`. El juez de fotos de siempre, `datosweb2/juez.pt`, está en `dibujo/registros/juez/juez.npz`. La red cerrada es `dibujo/registros/tercera-red/pesos-completos.bin`.
- **«La anterior», en el cierre,** es premio-4, la última tanda larga con las 256 cosas antes de la que se cerró.
- **`aciertos.json`** no traía caso a caso las bicicletas, los coches y los dragones: solo se habían guardado las cuentas. Se ha vuelto a pasar el juez, y dan las mismas.
- **`desarrollo`**, en `a-ciegas/`, no es de la prueba. Son los votos con los que se decidió parar: premio-7 contra premio-4, con los comienzos de desarrollo, 114 a 122 a la primera y 120 a 124 con 48. Son las que el cierre llama «las dos últimas tandas». Entre una y otra hubo cuatro más: dos que se tiraron y las dos de solo bicicletas.
- Las semillas con que se repartieron las hojas a ciegas no se apuntaron. Se han sacado después, y con ellas salen las mismas hojas.

Los dibujos de personas son de Quick, Draw!, de Google, con licencia CC BY 4.0. Los pesos de sketch-rnn no están aquí: tienen licencia Apache 2.0 y se bajan como dice `programas/ORDENES.md`.
