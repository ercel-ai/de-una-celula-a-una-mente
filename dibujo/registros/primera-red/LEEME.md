# La primera red que dibujaba

La que llevó la obra el 23 de diciembre de 2026, hasta que esa noche se entrenó [la segunda](../segunda-red/LEEME.md). Se guarda para poder compararlas. Dibujos: Quick, Draw!, Google, CC BY 4.0.

| fichero | qué es |
|---|---|
| `pesos.js`, `motor.js` | la red y su motor, como iban en la página |
| `pesos-completos.bin` | los pesos sin redondear |
| `datos.js` | las cifras que enseñaba la página |
| `programas/` | los programas de la primera red: tres que hoy, con el mismo nombre, hacen otra cosa para las siguientes, y `barre.py`, que ya no se usa |

Un transformer de 6 capas y 192 de ancho, 2.570.827 números. Desde cero, 78 minutos y 6,2 millones de dibujos vistos, sin notas ni práctica. Sus registros están en `../entrenamiento/`, `../examen/` y `../juez/`, y se explican en [`../ORDENES.md`](../ORDENES.md).

Lo que acierta cada una a la primera con los 25.600 dibujos del examen:

| parte del dibujo | la primera red | la segunda | la tercera | la de ahora, la cuarta |
|---|---|---|---|---|
| 15 % | 19,4 % | 20,0 % | 20,2 % | 20,0 % |
| 25 % | 30,6 % | 31,2 % | 31,5 % | 31,7 % |
| 50 % | 54,5 % | 55,7 % | 55,9 % | 55,8 % |
| 75 % | 74,2 % | 75,8 % | 76,2 % | 75,8 % |
| 100 % | 80,8 % | 82,2 % | 82,9 % | 82,1 % |

Para repetir ese examen con esta red hay que darle su motor, porque el de `fuente/motor` es de otro tamaño y con estos pesos contesta mal sin avisar. Un minuto con cuatro núcleos, desde una carpeta vacía:

```
R=<carpeta del repositorio>/dibujo
for i in 0 1 2 3; do MOTOR=$R/registros/primera-red/motor.js PESOS=$R/registros/primera-red/pesos.js node $R/fuente/datos/respaldo/examen.js $i 4 & done; wait
for i in 0 1 2 3; do cmp ex$i.json $R/registros/examen/25600/ex$i.json; done   # no dice nada: son iguales
```

Adivinando, casi iguales. La diferencia está en lo que dibujan: [`resultados/a-ciegas/`](../../../resultados/a-ciegas/LEEME.md).
