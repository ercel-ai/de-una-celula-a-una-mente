# El símbolo de Ercel, en nueve placas

De una pieza, la red no sacaba limpio el logotipo: parecido 0,83 recién crecido y ninguna de 64 veces llegaba a 0,90 (examen de `../examen`). Se le fundían las placas de la izquierda.

## Qué se probó antes (21:14 a 21:22, 23-dic), sin arreglarlo
- `una-pieza-A.log`: afinar solo los 128 números del logotipo. El error no baja (0,057 a 0,058).
- `una-pieza-B.log`: seguir entrenando la red entera insistiendo en el logotipo. No mejora.
- `una-pieza-C.log`: seguir desde B con pasos más cortos. Parado a mano.

## Qué se hizo
Cada una de las nueve placas es una forma más (46 a 54): su célula de partida, sus 128 números y su parcela, que no puede salirse ni ver la de al lado, igual que una letra. La red compartida (8.320 números) y las otras formas **no se tocan**, así que las cifras del examen grande siguen valiendo.

    python3 haz.py 37            # parte el logotipo oficial en placas y parcelas -> placas.npz
    python3 bin.py               # T.bin, S.bin y M.bin con las 55 formas
    g++ -O3 -march=native -ffast-math -fopenmp -DHIDN=128 -o ncap nca_p.cpp
    DESDE=46 COPIA=26 ./ncap prueba.bin 1.2 ../red-ercel-30000.bin 5e-3 1000000 2000000 16 40 68
    DESDE=46 ./ncap c1.bin 3 prueba.bin 5e-3 1000000 2000000 16 40 68
    DESDE=46 ./ncap c2.bin 3 c1.bin 1e-3 1000000 2000000 16 60 110      # red-con-placas.bin

7,2 minutos en cuatro núcleos. La de comparar (`sin-averias-con-placas.bin`): las mismas vueltas desde `sin-averias-30000.bin` con `SINAV=1`.

## Medido (`mide_placas.cpp`, 64 veces, semilla 1, reglas del examen grande)
| | paso 100 | recién herido | 100 después | 1.900 después | llegan a 0,90 al final | células que vuelven en 100 pasos |
|---|---|---|---|---|---|---|
| una pieza | 0,83 | 0,70 | 0,76 | 0,70 | 0 de 64 | |
| nueve placas | 0,94 | 0,81 | 0,93 | 0,94 | 55 de 64 | 82 de cada 100 |
| nueve, solo practican crecer | 0,97 | 0,84 | 0,72 | 0,49 | 0 de 64 | 20 de cada 100 |

La herida no es idéntica a la del examen de una pieza: mismo radio (4 a 12) y mismo criterio (centro sobre la forma), otro sorteo.

`js.py` escribe `web/placas.js`; `datos.py`, `web/datos-placas.js`. En la página: `ponPlacas` y `simbolo` en `vida.js`.
