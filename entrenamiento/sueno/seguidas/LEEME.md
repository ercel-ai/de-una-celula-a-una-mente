# Varias heridas seguidas (25-dic-2026)

El examen de siempre hace una sola herida. Aquí son doce, una detrás de otra, a la red de la página: las 36 formas, 64 veces cada una. Cada fila es de cuando la última herida ya ha tenido su tiempo para curarse: el parecido medio y cuántas de 2.304 se reconocen. Qué se medía y qué contaría como qué se escribió antes: [`ANTES_DE_MEDIR.md`](ANTES_DE_MEDIR.md).

- **Las del examen**: un disco de 4 a 12 células de radio, con el centro sobre la forma.
- **Toque**: lo que borra un toque en la página, 5,2 células de radio con el borde irregular, en los mismos sitios.
- **Sin dormirse** y **cada 800 pasos**: las del examen, sin la regla de dormirse o con cuatro veces más tiempo entre una y otra.

| Heridas | Las del examen | Se reconocen | Toque | Se reconocen | Sin dormirse | Se reconocen | Cada 800 pasos | Se reconocen |
|---|---|---|---|---|---|---|---|---|
| 0 | 0,91 | 2.303 | 0,91 | 2.303 | 0,91 | 2.303 | 0,91 | 2.303 |
| 1 | 0,80 | 2.156 | 0,87 | 2.282 | 0,79 | 2.162 | 0,80 | 2.157 |
| 2 | 0,73 | 2.070 | 0,84 | 2.243 | 0,71 | 2.079 | 0,73 | 2.081 |
| 3 | 0,67 | 1.987 | 0,81 | 2.200 | 0,64 | 1.958 | 0,67 | 1.994 |
| 4 | 0,61 | 1.856 | 0,78 | 2.173 | 0,57 | 1.779 | 0,61 | 1.852 |
| 5 | 0,56 | 1.728 | 0,76 | 2.159 | 0,51 | 1.587 | 0,56 | 1.724 |
| 6 | 0,50 | 1.545 | 0,74 | 2.134 | 0,46 | 1.374 | 0,51 | 1.571 |
| 7 | 0,46 | 1.389 | 0,72 | 2.116 | 0,41 | 1.203 | 0,46 | 1.403 |
| 8 | 0,42 | 1.245 | 0,70 | 2.082 | 0,37 | 1.064 | 0,42 | 1.204 |
| 9 | 0,38 | 1.095 | 0,68 | 2.056 | 0,33 | 923 | 0,38 | 1.051 |
| 10 | 0,34 | 947 | 0,66 | 2.014 | 0,30 | 770 | 0,34 | 928 |
| 11 | 0,32 | 835 | 0,64 | 1.997 | 0,28 | 683 | 0,32 | 845 |
| 12 | 0,29 | 715 | 0,62 | 1.968 | 0,26 | 608 | 0,29 | 737 |

## Qué dice

- **Aguanta una; dos, ya no.** Se pidió antes de medir no bajar de 0,60 de parecido, que es como queda una letra entera recién herida, y reconocerse 9 de cada 10. Con dos falla por poco, y por tres signos pequeños que un disco así se lleva enteros: la tilde de la ñ, el acento y el punto. Sin contarlos falla en la cuarta. Eso se miró después de medir.
- **Con un toque del pincel falla en la 9.** Es un toque suelto en una pantalla apaisada. Arrastrando el dedo se borra más, y no se ha medido.
- **No es por dormirse.** Sin la regla va peor: además de las heridas, la letra se va deformando sola.
- **No le falta tiempo.** Con 800 pasos entre una y otra sale lo mismo.
- **Cada vez cura un poco peor.** De lo que se lleva la primera vuelve un 82 %. De la duodécima, un 68 %. Cada herida deja su cicatriz, y la siguiente cae en una letra ya deformada.
- **Si no queda nada vivo, no vuelve nada.** Tras la primera, 117 se quedan en blanco, todas tildes o puntos. Tras la duodécima son 390.
- **Las cuatro letras de «ercel» van peor que la media**: tras cinco, 0,48, y con el toque del pincel, 0,78.

## Por qué el jurado da otras cifras

Un jurado de IA lo midió antes, con un programa suyo: 0,93 sin heridas, 0,82 tras una, 0,60 tras tres, 0,48 tras cinco y 0,26 tras doce. Aquí, con las 36 formas, tras cinco es 0,56. La diferencia es qué letras se hieren: su programa tiene una opción para usar solo la e, la r, la c y la l, y las cifras son las de esas cuatro. En nuestra medida, ellas solas dan 0,92, 0,82, 0,63, 0,48 y 0,26.

## Por qué la página dice 87 y 32

La página dice que tras una, tres, cinco y doce heridas se reconocen 94, 87, 75 y 32 de cada 100, y aquí salen 94, 86, 75 y 31: sus cifras son de otra pasada, la de [`de-la-pagina/`](de-la-pagina/salida.csv), con el programa del jurado puesto a hacer las heridas del examen. Son las mismas formas, las mismas veces y la misma regla de dormirse, pero otro azar. Aquel programa está reescrito en `heridas.cpp` y calcula lo mismo, caso a caso; el fichero de pesos que leyó aquel día no se guardó, y con los de la página da 94, 87, 75 y 34.

## Cómo se repite

```bash
MAQUINA=cascadelake ./corre.sh otra    # si tu procesador lo entiende; si no, quítalo
zcat otra/siempre.csv.gz | cmp - <(zcat siempre.csv.gz)
```

`seguidas.cpp` usa la misma red, el mismo azar y el mismo reparto de heridas que [el examen](../../examen/LEEME.md). Con una sola herida, en el paso 100, da lo mismo que él caso a caso; solo cambia que aquí una hoja en blanco no se reconoce como nada.
