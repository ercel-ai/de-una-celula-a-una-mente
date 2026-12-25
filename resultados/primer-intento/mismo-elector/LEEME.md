# El mismo elector para las dos, con la tercera red

> «La nuestra» es aquí la tercera red, la que había en la página cuando se midió ([`dibujo/registros/tercera-red/`](../../../dibujo/registros/tercera-red/LEEME.md)). Con la de ahora, la cuarta, se ha hecho lo mismo en otros comienzos y también empatan: [`resultados/variedad/`](../../variedad/LEEME.md#si-elige-la-nuestra-en-las-dos).

«La que dibuja» hace 48 dibujos y se queda con uno. Si las dos eligen entre 48, cada una a su manera, gana a [sketch-rnn, la de Google](../../sketch-rnn/LEEME.md). ¿Gana porque dibuja mejor o porque elige mejor? Aquí la nuestra elige también entre los 48 dibujos de Google, con la misma regla que usa con los suyos.

Lo midió quien hace la obra, el 25 de diciembre de 2026, en los 752 comienzos de [la prueba](../LEEME.md#contra-sketch-rnn-la-red-de-google). Que se iba a hacer está escrito de antes: lo pide [el protocolo de la prueba siguiente](../../variedad/PROTOCOLO.md), de las 5:21, entre lo que se cuenta pase lo que pase. Qué contaría como qué, no. A los revisores se les pidió lo mismo que en [`nombres-a-ciegas/`](../nombres-a-ciegas/programas/revisores.md). Las cuentas y los programas de esta carpeta son del repositorio.

**Empatan. Gana por elegir mejor. En cuánto se reconoce lo que dibujan, según los revisores que dicen qué ven, no se ve diferencia.**

| Elige siempre la nuestra | Revisores a ciegas, que dicen qué ven | Juez de fotos |
|---|---|---|
| Dibuja la nuestra | 84,4 (635 de 752) | 92,6 (696) |
| Dibuja la de Google | 83,5 (628 de 752) | 87,9 (661) |
| Diferencia, con su margen del 95 % | +0,9 (−3,1 a 5,1) | +4,7 (1,2 a 8,2) |

- **Vale lo que dicen los revisores.** El juez de fotos favorece a la nuestra: en estos mismos dibujos le pone 8,1 puntos más que los revisores, y a los de Google, 4,4. Son 3,7 de diferencia (−0,1 a 7,7).
- **A la de Google le va mucho mejor con nuestra forma de elegir que con la suya.** Según el juez, sube de 74,5 a 88,0, que son 13,6 más (10,0 a 17,4). A ciegas pasa de 70,7 a 83,5, pero el 70,7 es de otra tanda, con la mitad de los comienzos.
- **La regla es la de la página.** La nuestra pone nota a los 48, vuelve a mirar los ocho mejores sin saber qué eran y se queda con uno. Los suyos los hace enteros, sin abandonar ninguno a medias. La página sí abandona, y aquí le sale lo mismo: 93,0.
- **En otros comienzos sale parecido.** En los 752 de la primera comparación, según el juez, 93,2 los nuestros y 89,9 los de Google. Está en [`sketch-rnn/con-la-tercera-red/`](../../sketch-rnn/con-la-tercera-red/LEEME.md).

## Lo que no se puede decir con esto

- Que las dos dibujen igual de bien. Con 752 dibujos de cada una no se ve una ventaja de menos de unos cuatro puntos.
- Cuál está mejor dibujado. Aquí solo se preguntó qué es cada dibujo. Con un intento, los revisores que eligen entre dos prefieren la nuestra, 179 votos a 103, pero son del mismo tipo que los que la guiaron. Con el mismo elector no se les ha preguntado.
- Que la de Google no pueda dar más con nuestra forma de elegir. Sus 48 están dibujados a 0,4 de temperatura, que es lo que mejor le iba cuando elegía con su regla. Con la nuestra no se ha probado otra.
- Que lo diga una persona: los ocho revisores son IA. Cada uno vio 188 dibujos, ninguno vio dos finales del mismo comienzo, y cada dibujo lo miró uno solo.

## Qué hay

| | |
|---|---|
| `elegidos.json.gz` | los 1.504 dibujos elegidos |
| `claves.json`, `respuestas.json` | de quién era cada casilla, y qué dijo cada revisor que era |
| `aciertos.json` | si el juez de fotos reconoce cada dibujo |
| `cuenta.json` | la cuenta |
| `juez-de-aquel-dia.json` | lo que contó el juez aquel día, también con otras maneras de elegir |

```bash
M=/ruta/al/repositorio/resultados/primer-intento/mismo-elector/programas
mkdir trabajo && cd trabajo     # una carpeta vacía
python3 $M/cuenta.py            # la cuenta. Segundos
python3 $M/cuenta.py --juez     # y el juez vuelve a mirar los 1.504. Hace falta un compilador de C
```

Las hojas que vieron no están guardadas, pero se vuelven a pintar con [`hojas_nombres.py`](../../variedad/programas/hojas_nombres.py), `"la tercera, mismo elector"`: el reparto sale idéntico a `claves.json`.

Lo de los revisores sale igual que aquel día. El juez reconoce uno menos de cada red, 696 y 661 en vez de 697 y 662, porque aquí mira con otro programa, en numpy.

**Lo que no se puede repetir aquí entero es la elección de los de Google:** en 384 de estos comienzos no están guardados ni sus 48 dibujos ni sus notas. De los otros 368, las notas están en [la otra carpeta](../../sketch-rnn/con-la-tercera-red/LEEME.md), con los 48 vueltos a dibujar. La elección de los nuestros sale igual con `../../sketch-rnn/programas/quien_elige.js` y `dibujo/registros/tercera-red/pesos.js`: se ha mirado en 392 comienzos.
