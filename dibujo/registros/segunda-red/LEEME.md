# La segunda red que dibujaba

La que llevó la obra desde la madrugada hasta la noche del 24 de diciembre de 2026. Es el punto de partida de [la tercera](../tercera-red/LEEME.md), que es esta misma después de [practicar con premio](../../fuente/premio/LEEME.md), y también de la de ahora, la cuarta: antes de practicar por no repetirse, a la tercera se le mezcló [una parte de esta](../../fuente/variedad/LEEME.md), que variaba más. Se guarda para poder compararlas y porque de ella son varias medidas de este repositorio. Dibujos: Quick, Draw!, Google, CC BY 4.0.

| fichero | qué es |
|---|---|
| `pesos.js` | la red, como iba en la página |
| `pesos-completos.bin` | los pesos sin redondear |

El motor es el de ahora, [`dibujo/motor.js`](../../motor.js): las tres últimas redes tienen el mismo tamaño, 6 capas de 256 de ancho y 4.427.020 números.

Desde cero, 3 horas y 27 minutos en tres etapas: aprendió sabiendo cuáles de los dibujos eran buenos, según revisores de IA, y practicó dos veces imitando los mejores de sus propios finales. Las órdenes, en [`fuente/noche/`](../../fuente/noche/LEEME.md); los registros, en [`../noche/`](../noche/entrenamiento/LEEME.md), y el orden en que se hizo todo, en [`../ORDENES.md`](../ORDENES.md).

## Qué se midió con ella

| medida | dónde |
|---|---|
| contra la primera red, a ciegas: la prefieren 359 veces de 384 | [`resultados/a-ciegas/`](../../../resultados/a-ciegas/LEEME.md) |
| contra sketch-rnn, la red de Google: al primer intento pierde, 55,3 a 77,3 de cada 100; eligiendo entre 48 gana, 80,3 a 74,5 | [`resultados/sketch-rnn/`](../../../resultados/sketch-rnn/LEEME.md) |
| contra la tercera: al primer intento se le reconocen 64,6 de cada 100, y a la tercera, 86,5 | [`resultados/primer-intento/`](../../../resultados/primer-intento/LEEME.md) |
| contra la tercera y la de ahora: se repite menos que las dos, 0,469 de diferencia media entre 16 intentos, contra 0,363 y 0,430, y se la entiende mucho menos: 59,4 de cada 100, contra 80,3 y 81,7 | [`resultados/variedad/`](../../../resultados/variedad/LEEME.md) |
| el examen de adivinar, las reglas de elegir y el juez de fotos | [`../noche/`](../ORDENES.md#los-exámenes-de-la-segunda-red-nocheexamen-nochejuez-nochemotor) |

Para repetir su examen, un minuto con cuatro núcleos, desde una carpeta vacía:

```
R=<carpeta del repositorio>/dibujo
for i in 0 1 2 3; do PESOS=$R/registros/segunda-red/pesos.js node $R/fuente/datos/respaldo/examen.js $i 4 & done; wait
for i in 0 1 2 3; do cmp ex$i.json $R/registros/noche/examen/ex$i.json; done   # no dice nada: son iguales
```
