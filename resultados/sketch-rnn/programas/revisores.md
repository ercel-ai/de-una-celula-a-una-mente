# Lo que se pidió a los revisores

Los revisores son IA, no personas. Fueron ocho, todos con las hojas de `hojas.py`: seis eligieron entre los dos finales de cada pareja (`ciego/p00.png` a `p20.png`) y dos pusieron nota (`ciego/v00.png` a `v07.png`). No se les dijo qué programas eran, ni que entre los dibujos sueltos había algunos terminados por personas.

Cada pareja la vieron tres, y cada dibujo suelto, dos. Las instrucciones eran las mismas para todos los de un grupo. Solo cambiaban las hojas y su orden, y el nombre que se les pone de ejemplo, que es el de la primera:

| Revisor | Hojas, en el orden en que se le dieron |
|---|---|
| Parejas 1 | p00, p02, p04, p06, p08, p10, p12, p14, p16, p18, p20 |
| Parejas 2 | p07, p09, p11, p13, p15, p17, p19, p01, p03, p05 |
| Parejas 3 | p12, p14, p16, p18, p20, p00, p02, p04, p06, p08, p10 |
| Parejas 4 | p19, p01, p03, p05, p07, p09, p11, p13, p15, p17 |
| Parejas 5 | p02, p04, p06, p08, p10, p12, p14, p16, p18, p20, p00 |
| Parejas 6 | p11, p13, p15, p17, p19, p01, p03, p05, p07, p09 |
| Notas 1 | v00, v01, v02, v03, v04, v05, v06, v07 |
| Notas 2 | v07, v06, v05, v04, v03, v02, v01, v00 |

## Parejas

Al revisor 1, palabra por palabra, salvo la ruta de las hojas, que va abreviada:

```text
Eres ilustrador. Alguien empezó un dibujo (en blanco) y dos programas distintos lo terminaron (en azul). En cada casilla numerada tienes los dos finales, izquierda y derecha, del MISMO comienzo; el rótulo naranja dice qué se les pidió a los dos. Decide cuál está mejor terminado, como lo vería el visitante que empezó el dibujo: que se entienda lo que se pedía, que esté completo, que las piezas estén en su sitio, que aproveche lo empezado y que el trazo sea limpio. Un encuadre algo mayor o menor no cuenta. Qué programa sale a cada lado se ha echado a suertes en cada casilla: no busques un patrón.

Cada hoja tiene 6 filas de 3 casillas (la hoja p20 tiene 16 casillas: 5 filas llenas y una con una sola). Para cada fila escribe 3 letras, de izquierda a derecha: I si es mejor el de la izquierda, D si es mejor el de la derecha, E si de verdad no hay diferencia. Usa E solo si no sabrías elegir. Pon - en una casilla vacía.

Hojas (ábrelas con Read, todas, en este orden):
hojas/p00.png
hojas/p02.png
hojas/p04.png
hojas/p06.png
hojas/p08.png
hojas/p10.png
hojas/p12.png
hojas/p14.png
hojas/p16.png
hojas/p18.png
hojas/p20.png

Devuelve para cada una "h" (por ejemplo "p00") y "filas". Mira de verdad cada casilla. No abras ningún otro fichero ni ejecutes órdenes.
```

## Notas

Al revisor 1, palabra por palabra, salvo la ruta de las hojas, que va abreviada:

```text
Eres ilustrador y revisas dibujos hechos a dedo, punto a punto, en unos segundos. Pon nota a ciegas a cada dibujo de estas hojas. Cada hoja es una imagen con 8 filas (numeradas a la izquierda) y 8 columnas: 64 dibujos (la hoja v07 tiene menos: 22, dos filas llenas y una con 6). El rótulo naranja dice qué quiere ser el dibujo. En blanco va lo que alguien empezó y en azul cómo se terminó. Juzga el dibujo ENTERO, tal como lo vería un visitante que ha empezado lo blanco y recibe lo azul.

Escala:
0 = roto: no se entiende, garabato o rayones sin sentido, o lo azul estropea lo blanco.
1 = flojo: se adivina, pero hay piezas mal colocadas, sueltas o cruzadas donde no toca, trazo torpe, o está claramente a medias (le faltan partes que cualquiera esperaría).
2 = bien: se reconoce a la primera, está completo y las piezas están en su sitio, aunque sea sencillo.
3 = muy bien: limpio, completo y con gracia; lo enseñarías como ejemplo.

Sé exigente y usa toda la escala. Que el dibujo sea sencillo no resta si está bien hecho. No premies los rayones.

Hojas (ábrelas con Read, todas, en este orden):
hojas/v00.png
hojas/v01.png
hojas/v02.png
hojas/v03.png
hojas/v04.png
hojas/v05.png
hojas/v06.png
hojas/v07.png

Para cada hoja devuelve "h" (por ejemplo "v00") y "filas": 8 textos (3 en la v07) de 8 cifras del 0 al 3, una por dibujo de izquierda a derecha, fila 1 primero; en una casilla vacía pon -. Mira de verdad cada casilla. No abras ningún otro fichero ni ejecutes órdenes.
```

## Lo que devolvieron

Cada uno, una lista de hojas. Se les obligaba a la forma: en las parejas, hasta 6 filas de 3 letras (`I`, `D`, `E` o `-`); en las notas, hasta 8 filas de 8 cifras (0 a 3, o `-`). Está junto en `respuestas.json`:

```json
[{ "t": "p", "r": 0, "h": [{ "h": "p00", "filas": ["III", "DII", "IDD", "DDI", "III", "IDI"] }] }]
```

`t` es `p` en las parejas y `v` en las notas; `r`, el número del revisor, desde 0. `cuenta.py` lo casa con `claves/`.
