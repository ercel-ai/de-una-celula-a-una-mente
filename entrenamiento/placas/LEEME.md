# El símbolo de Ercel, en nueve placas

De una pieza, la red no sacaba limpio el logotipo: parecido 0,83 recién crecido y ninguna de 64 veces llegaba a 0,90 (examen de `../examen`). Se le fundían las placas de la izquierda.

## Qué se probó antes (21:14 a 21:22, 23-dic), sin arreglarlo
- `una-pieza-A.log`: afinar solo los 128 números del logotipo. El error no baja (0,057 a 0,058).
- `una-pieza-B.log`: seguir entrenando la red entera insistiendo en el logotipo. No mejora.
- `una-pieza-C.log`: seguir desde B con pasos más cortos. Parado a mano.

## Qué se hizo
Cada una de las nueve placas es una forma más (46 a 54): su célula de partida, sus 128 números y su parcela, que no puede salirse ni ver la de al lado, igual que una letra. La red compartida (8.320 números) y las otras formas **no se tocan**, así que las cifras del examen grande siguen valiendo.

    # desde entrenamiento/
    python3 placas/haz.py 37     # parte el logotipo oficial en placas y parcelas -> placas/placas.npz
    python3 placas/bin.py        # placas/P/: T.bin, S.bin y M.bin con las 55 formas, iguales que los de esta carpeta
    cd placas
    g++ -O3 -march=native -ffast-math -fno-finite-math-only -fopenmp ../nca.cpp -o nca
    placas="--formas . --parcelas M.bin --solo-formas 46 54 --solo-genes --lote 16 --baja-ritmo 1000000 2000000"
    ./nca prueba.bin --desde ../red-ercel-30000.bin --minutos 1.2 $placas --genes-de 26 --ritmo 0.005 --pasos 40 68
    ./nca c1.bin --desde prueba.bin --minutos 3 $placas --ritmo 0.005 --pasos 40 68
    ./nca c2.bin --desde c1.bin --minutos 3 $placas --ritmo 0.001 --pasos 60 110      # red-con-placas.bin

7,2 minutos en cuatro núcleos. La de comparar (`sin-averias-con-placas.bin`): las mismas vueltas desde `sin-averias-30000.bin` con `--sin-averias --sin-memoria`.

## Medido (`mide_placas.cpp`, 64 veces, semilla 1, reglas del examen grande)
| | paso 100 | recién herido | 100 después | 1.900 después | llegan a 0,90 al final | células que vuelven en 100 pasos |
|---|---|---|---|---|---|---|
| una pieza | 0,83 | 0,70 | 0,76 | 0,70 | 0 de 64 | |
| nueve placas | 0,94 | 0,81 | 0,93 | 0,94 | 55 de 64 | 82 de cada 100 |
| nueve, solo practican crecer | 0,97 | 0,84 | 0,72 | 0,49 | 0 de 64 | 20 de cada 100 |
| nueve, sin el borde de fuera | 0,81 | 0,71 | 0,72 | 0,67 | 0 de 64 | 83 de cada 100 |

La última fila enseña lo que se les da hecho. Las nueve parcelas juntas forman la silueta del logotipo, unas tres células más ancha, y ninguna placa puede salir de la suya. Quitando ese borde de fuera y dejando la separación entre placas, la misma red ya no saca el logotipo ninguna de las 64 veces, ni recién crecido ni al final. Eso sí, nunca practicó sin él. Las parcelas sin borde están en `own-sin-borde.bin`: es `own.bin`, dando cada célula que no era de nadie a la placa de la célula más cercana.

Para repetir las medidas, desde esta carpeta. La última orden devuelve las parcelas a su sitio:

    g++ -O3 -march=native -ffast-math -fopenmp mide_placas.cpp -o mide_placas
    ./mide_placas red-con-placas.bin 64 1 con.json
    ./mide_placas sin-averias-con-placas.bin 64 1 sin.json
    cp own-sin-borde.bin own.bin && ./mide_placas red-con-placas.bin 64 1 sin-borde.json; git checkout own.bin

## Con la red de ahora

Todo lo de arriba es de la red de la vuelta 30.000. La de ahora siguió hasta la 51.000 y se duerme (`../sueno/`). Sus placas practicaron otras 3.000 vueltas partiendo de estas, y están en `../nuevared/placas/`. La misma medida, con las mismas heridas y la regla de dormirse de ahora, sin avisar a las células:

| | paso 100 | recién herido | 100 después | 1.900 después | llegan a 0,90 al final | células que vuelven en 100 pasos |
|---|---|---|---|---|---|---|
| nueve placas, durmiéndose (la de la página) | 0,93 | 0,80 | 0,90 | 0,90 | 42 de 64 | 73 de cada 100 |
| nueve placas, sin dormirse | 0,93 | 0,80 | 0,91 | 0,94 | 53 de 64 | 73 de cada 100 |
| sin el borde de fuera, durmiéndose | 0,79 | 0,69 | 0,72 | 0,72 | 0 de 64 | 76 de cada 100 |
| sin el borde de fuera, sin dormirse | 0,79 | 0,69 | 0,71 | 0,69 | 0 de 64 | 76 de cada 100 |

Aquí dormirse resta: hay heridas que aún se estaban cerrando cuando se les acaba el tiempo. Y el borde sigue haciendo falta. Las cuatro medidas, en `con.json`, `con_despiertas.json`, `sin-borde.json` y `sin-borde_despiertas.json`; las de la regla de antes, que avisaba, en `avisadas/`. Las dos primeras se repiten con `../sueno/examina.sh`; las otras, igual, con `own-sin-borde.bin` en el sitio de `own.bin`.

La herida no es idéntica a la del examen de una pieza: mismo radio (4 a 12) y mismo criterio (centro sobre la forma), otro sorteo.

`js.py` escribe `web/placas.js`; `datos.py`, `web/datos-placas.js`. En la página: `ponPlacas` y `simbolo` en `vida.js`.
