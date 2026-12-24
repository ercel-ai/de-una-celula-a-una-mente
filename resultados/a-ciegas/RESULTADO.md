# Resultado: mejora clara

24 de diciembre de 2026, 04:45 UTC. Red y regla cerradas antes de abrir los reservados (huellas en `resultado/huellas-nueva.txt`). Los 32 comienzos se han usado una vez. Ninguno aparece en los ficheros de quien entrenó la red.

Clave de los reservados: `6947b4d4e89d77c68f43c7bc`
`openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass pass:<clave> -in reservados.cifrado | tar xz`
La huella de `reservados.json` coincide con la que se publicó antes de que existiera la red.

## Las tres condiciones, fijadas antes

128 parejas (32 comienzos por cuatro semillas) y 256 dibujos sueltos, mezclados y sin decir de qué red son. Tres revisores de IA para las parejas, tres para las notas y dos para adivinar. No son personas.

| | pedido | todos | empezados por personas | los míos |
|---|---|---|---|---|
| Eligen la nueva | 60 % | 359 de 384 (93 %) | 180 de 192 | 179 de 192 |
| Dibujos flojos (nota media bajo 1,5 de 3) | un tercio menos | del 60 al 7 % | del 66 al 8 % | del 55 al 6 % |
| Comienzos que salían bien y se estropean | ninguno | ninguno | ninguno | ninguno |
| Nota media, de 0 a 3 | | de 1,23 a 2,46 | de 1,14 a 2,32 | de 1,33 a 2,59 |

La nota media sube en los 32 comienzos. En parejas gana en 31 y empata en uno (`persona-perro`).

## Qué mejora la red y qué mejora la regla

Con la red nueva y la regla de antes, contra lo de antes: 308 de 383 (80 %). Con la red nueva, la regla nueva contra la de antes: 309 de 380 (81 %). Aportan las dos. La red vieja con la regla nueva no se puede sacar, porque la vieja no sabe ponerse nota.

## Lo que NO mejora, y hay que decirlo

- Que se reconozcan. El juez de fotos reconoce 90,6 de cada 100 con la de antes y 92,2 con la nueva: con 128 dibujos es un empate. Los dos revisores que adivinan aciertan el 83 y el 84 %. Lo que cambia es que las piezas están en su sitio y el trazo es limpio.
- Sí mejora el primer intento, sin elegir: de 56 a 80 de cada 100 según el juez de fotos.
- Los revisores son IA del mismo tipo que la que guio el entrenamiento. Podría gustarles por parecerse. El juez de fotos, que no lo es, no ve un salto en la elección final. Tampoco es del todo ajeno: avisó de un fallo antes de cerrar la regla (lo cuenta [`dibujo/registros/ORDENES.md`](../../dibujo/registros/ORDENES.md)).

## Lo más flojo

Bicicletas: 1,08 de 3 las empezadas por personas y 1,42 las mías. El cuadro es una caja y el manillar queda suelto. Después, el gato de personas (1,75), la flor (1,92) y el tren (1,92).

## En la página

Repetida la prueba del plazo con 16 comienzos y cuatro clases de aparato simulado: las 576 búsquedas acaban, la peor en 1.052 ms con un plazo de 1.500. Falta un teléfono de verdad.

`resultado/antes-y-ahora.png` enseña los 32 comienzos con la primera semilla, sin escoger ninguno.
