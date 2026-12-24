# Resultado: mejora clara

24 de diciembre de 2026. Los comienzos se abrieron a las 04:26 UTC y el resultado es de las 04:32. Red y regla cerradas antes de abrir los reservados (huellas en `resultado/huellas-nueva.txt`). Los 32 comienzos se han usado una vez en esta prueba. El 23, antes de que existiera la red nueva, la primera ya había dibujado con ellos otra tanda, con otras semillas; de aquella solo se contaron la nota media y los fallos, sin decir de qué comienzos eran. Léase también [lo que se vio después](#lo-que-se-vio-después).

Clave de los reservados: `6947b4d4e89d77c68f43c7bc`
`openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass pass:<clave> -in reservados.cifrado | tar xz`
La huella de `reservados.json` coincide con la del protocolo.

## Las tres condiciones, fijadas antes

128 parejas (32 comienzos por cuatro semillas) y 256 dibujos sueltos, mezclados y sin decir de qué red son. Tres revisores de IA para las parejas, tres para las notas y dos para adivinar. No son personas.

| | pedido | todos | empezados por personas | los míos |
|---|---|---|---|---|
| Eligen la nueva | 60 % | 359 de 384 (93 %) | 180 de 192 | 179 de 192 |
| Dibujos flojos (nota media bajo 1,5 de 3) | un tercio menos | del 60 al 7 % | del 66 al 8 % | del 55 al 6 % |
| Comienzos que salían bien y se estropean | ninguno | 0 de 2 | no había ninguno que saliera bien | 0 de 2 |
| Nota media, de 0 a 3 | | de 1,23 a 2,46 | de 1,14 a 2,32 | de 1,33 a 2,59 |

La nota media sube en los 32 comienzos. En parejas gana en 31 y empata en uno (`persona-perro`).

## Qué mejora la red y qué mejora la regla

Con la red nueva y la regla de antes, contra lo de antes: 308 de 383 (80 %). Con la red nueva, la regla nueva contra la de antes: 309 de 380 (81 %); contando solo las 88 parejas en que las dos dibujan la misma cosa, 208 de 260 (80 %). Aportan las dos. La red vieja con la regla nueva no se puede sacar, porque la vieja no sabe ponerse nota.

## Lo que NO mejora, y hay que decirlo

- Que se reconozcan. El juez de fotos (`dibujo/registros/juez/juez_np.txt`) reconoce 90,6 de cada 100 con la de antes y 92,2 con la nueva: con 128 dibujos es un empate. Los dos revisores que adivinan aciertan el 83 y el 84 %. Lo que cambia es que las piezas están en su sitio y el trazo es limpio.
- Sí mejora el primer intento, sin elegir: de 56 a 80 de cada 100 según el juez de fotos.
- Los revisores son IA del mismo tipo que la que guio el entrenamiento. Podría gustarles por parecerse. El juez de fotos, que no lo es, no ve un salto en la elección final. Tampoco es del todo ajeno: avisó de un fallo antes de cerrar la regla (lo cuenta [`dibujo/registros/ORDENES.md`](../../dibujo/registros/ORDENES.md)).

## Lo más flojo

Bicicletas: 1,08 de 3 las empezadas por personas y 1,42 las mías. El cuadro es una caja y el manillar queda suelto. Después, el gato de personas (1,75), la flor (1,92) y el tren (1,92).

## En la página

Repetida la prueba del plazo con 16 comienzos y cuatro clases de aparato simulado: las 576 búsquedas acaban, la peor en 1.052 ms con un plazo de 1.500. No se guardó el registro. Falta un teléfono de verdad.

`resultado/antes-y-ahora.png` enseña los 32 comienzos con la primera semilla, sin escoger ninguno.

## Lo que se vio después

Al revisar el repositorio, el mismo día, salieron seis cosas. Ninguna cambia la conclusión, pero la dejan en su sitio.

- **Un comienzo repetido.** Los 16 de personas salen de los dibujos del examen, que quien entrenó la red tenía para examinarla y no usó para entrenar ni para ajustar la regla. Uno, `persona-caracol`, le había tocado además al azar, con otro tamaño, entre los 256 de su propia comparación (`p10143`, en `dibujo/registros/noche/a-ciegas/arr2.json`). Sin él, eligen la nueva 347 veces de 372, y los flojos bajan igual, del 60 al 7 %.
- **Son cosas muy corrientes, y la regla nueva tira hacia ellas.** Los 16 de personas se sortearon entre 24 cosas populares y los otros 16 son figuras del mismo tipo. La página nueva multiplica por 2,5 la probabilidad de lo que más se dibuja, y 24 de los 32 comienzos son de esas cosas. En 59 de las 128 parejas, las dos redes dibujan cosas distintas. Contando solo las 69 en que dibujan la misma, eligen la nueva 195 veces de 207, y los flojos bajan del 55 al 10 %.
- **Ese 2,5 solo lo lleva la nueva.** Está puesto a mano, como el 0,15 del granero, y el protocolo pedía probar la página entera. Sin eso, la red nueva dibujaría otra cosa en 18 de las 128 parejas: su casa pasa a ser un granero las cuatro veces, y su velero, un crucero (`resultado/sin-favoritos.json`). Dando por perdidas esas 18 parejas y por flojos esos dibujos, aún la eligen 314 veces de 384, y los flojos se quedan en el 20 %.
- **Con más cosas mejora menos.** La comparación que hizo quien la entrenó tiene 256 comienzos de personas, de 161 cosas, y dos revisores por dibujo en vez de tres. Ahí eligen la nueva 443 veces de 512, y los flojos bajan del 57 al 16 % (`dibujo/registros/ORDENES.md`, paso 8).
- **No son 384 votos sueltos.** Son tres revisores sobre 128 parejas, y las 128 salen de 32 comienzos. Sorteando otra vez los 32, la preferencia queda entre el 89 y el 97 %, y los flojos, entre el 1 y el 16 %. Ese 7 % son 9 dibujos: 7 son bicicletas.
- **La tercera condición prueba poco.** Con la primera red solo salían bien dos comienzos, `mio-taza` y `mio-cara`. En la comparación de 256, siete de los 87 que salían bien ahora salen flojos.

## Qué se puede comprobar aquí y qué no

- Que las condiciones se escribieron antes: este repositorio no lo demuestra, porque el protocolo y el resultado se subieron juntos. Las horas las cuenta el protocolo, y hay que fiarse.
- Que los comienzos son los que se cifraron: sí. La huella de `reservados.json` es la del protocolo.
- Que la red y la regla son las que se probaron: sí. Las de este repositorio dibujan otra vez los 128 finales, punto por punto ([`LEEME.md`](LEEME.md)). Las huellas de `huellas-nueva.txt` no sirven para eso: son las de los ficheros de aquel momento, y después se retocaron textos y se les dio formato. Coincide `motor.js` tal cual, y `pesos.js` si se deshace el único cambio, una cifra de la información: `sed 's/"numeros":4427020/"numeros":4428044/' dibujo/pesos.js | sha256sum`.
- Que los votos dan estas cifras: sí, con `resultado.py`.
