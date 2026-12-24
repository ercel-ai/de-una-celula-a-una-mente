# La primera red que dibujaba

La que llevó la obra el 23 de diciembre de 2026, hasta que esa noche se entrenó la de ahora. Se guarda para poder compararlas. Dibujos: Quick, Draw!, Google, CC BY 4.0.

| fichero | qué es |
|---|---|
| `pesos.js`, `motor.js` | la red y su motor, como iban en la página |
| `pesos-completos.bin` | los pesos sin redondear |
| `datos.js` | las cifras que enseñaba la página |

Un transformer de 6 capas y 192 de ancho, 2.570.827 números. Desde cero, 78 minutos y 6,2 millones de dibujos vistos, sin notas ni práctica. Sus registros están en `../entrenamiento/`, `../examen/` y `../juez/`, y se explican en [`../ORDENES.md`](../ORDENES.md).

Lo que acierta con los 25.600 dibujos del examen:

| parte del dibujo | a la primera, la primera red | a la primera, la de ahora |
|---|---|---|
| 15 % | 19,4 % | 20,0 % |
| 25 % | 30,6 % | 31,2 % |
| 50 % | 54,5 % | 55,7 % |
| 75 % | 74,2 % | 75,8 % |
| 100 % | 80,8 % | 82,2 % |

Adivinando, casi iguales. La diferencia está en lo que dibujan: [`resultados/a-ciegas/`](../../../resultados/a-ciegas/LEEME.md).
