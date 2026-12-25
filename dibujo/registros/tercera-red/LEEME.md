# La tercera red que dibujaba

La que llevó la obra desde la noche del 24 de diciembre de 2026 hasta la mañana del 25. Es [la segunda](../segunda-red/LEEME.md) después de [practicar con premio](../../fuente/premio/LEEME.md): se la entiende mucho mejor y dibuja casi siempre lo mismo. La de ahora, la cuarta, es esta después de mezclarla con la segunda y de [practicar también por no repetirse](../../fuente/variedad/LEEME.md). Se guarda para poder compararlas y porque de ella son varias medidas de este repositorio. Dibujos: Quick, Draw!, Google, CC BY 4.0.

| fichero | qué es |
|---|---|
| `pesos.js` | la red, como iba en la página |
| `pesos-completos.bin` | los pesos sin redondear. sha256 `1f135dd7fc2a744d…`, la de [`resultados/primer-intento/CIERRE.md`](../../../resultados/primer-intento/CIERRE.md) |

El motor es el de ahora, [`dibujo/motor.js`](../../motor.js): las tres últimas redes tienen el mismo tamaño, 6 capas de 256 de ancho y 4.427.020 números.

Desde cero, 5 horas y 56 minutos: las 3 h 27 min de la segunda y 2 h 29 min de práctica con premio. Vio 15,4 millones de dibujos de personas y practicó 6,5 millones de veces con los suyos. Las órdenes, en [`fuente/premio/`](../../fuente/premio/LEEME.md), y los registros, en [`../premio/`](../premio/LEEME.md).

## Qué se midió con ella

| medida | dónde |
|---|---|
| contra la segunda: al primer intento, el juez de fotos reconoce 86,5 de cada 100, y de la segunda, 64,6 | [`resultados/primer-intento/`](../../../resultados/primer-intento/LEEME.md) |
| contra la de ahora: 16 primeros intentos del mismo comienzo se diferencian 0,363 de media, y los de la de ahora, 0,430. Se las entiende igual: 80,3 y 81,7 de cada 100, un empate | [`resultados/variedad/`](../../../resultados/variedad/LEEME.md) |
| contra sketch-rnn, la red de Google | [`resultados/primer-intento/`](../../../resultados/primer-intento/LEEME.md#contra-sketch-rnn-la-red-de-google) |
| si dibuja mejor o elige mejor que sketch-rnn: elige mejor | [`resultados/primer-intento/mismo-elector/`](../../../resultados/primer-intento/mismo-elector/LEEME.md) y [`resultados/sketch-rnn/con-la-tercera-red/`](../../../resultados/sketch-rnn/con-la-tercera-red/LEEME.md) |
| cuántos dibujos hace por segundo con memoria y sin ella: 165 y 6,1 en un núcleo | [`../premio/memoria.txt`](../premio/memoria.txt) |

Para repetir su examen de adivinar, un minuto con cuatro núcleos, desde una carpeta vacía:

```
R=<carpeta del repositorio>
for i in 0 1 2 3; do PESOS=$R/dibujo/registros/tercera-red/pesos.js node $R/dibujo/fuente/datos/respaldo/examen.js $i 4 & done; wait
for i in 0 1 2 3; do cmp ex$i.json $R/resultados/primer-intento/examen/ex$i.json; done   # no dice nada: son iguales
```
