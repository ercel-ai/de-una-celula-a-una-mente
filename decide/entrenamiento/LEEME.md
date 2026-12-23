# La IA que decide: cómo se hizo

Todo sale de aquí: la red, la búsqueda, el entrenamiento, las medidas y lo que corre en la página. C++ sin bibliotecas de aprendizaje automático. Cuatro núcleos, sin tarjeta gráfica.

## La IA
- `cerebro.h`: la red, 48.800 números, y su gradiente escrito a mano (`grad.cpp` y `grad2.cpp` lo comprueban).
- `arbol.h`: imaginar antes de mover. Búsqueda en árbol guiada por la red, como AlphaZero, con tres cuerpos que mueven a la vez. Lleva la regla de no repetir situación (`Historia`).
- `mundos.h`: el generador de mundos.
- `motor.cpp`: lo que se compila a WebAssembly para la página. Usa los mismos `cerebro.h` y `arbol.h`.
- `pesos.bin`: la red que está en la página.

## Entrenar
    g++ -O3 -march=native -ffast-math -fopenmp -std=c++17 entrena.cpp -o entrena
    ./entrena salida.bin minutos entrada.bin futuros ritmo

Desde cero, la entrada es `-`. La red de la página salió de tres arranques seguidos y dos afinados:

    FOTOS=r/foto ./entrena r/a.bin 600 - 126 3e-3          # desde cero; los minutos son un tope, se paró a mano
    FOTOS=r/foto ./entrena r/b.bin 84 r/base.bin 126 1.5e-3
    FOTOS=r/foto ./entrena r/c.bin 75 r/base2.bin 126 1e-3
    SOLO=1 MEJ=1.0 ./entrena r/s.bin 10 r/base3.bin 210 1.5e-3   # solo la parte que elige jugada
    SOLO=2 MEJ=1.0 ./entrena r/t.bin 11 r/base6.bin 250 1.5e-3   # y luego también la que calcula el tiempo

Son unos 34 minutos en total. Seguir con la red entera desde unos pesos buenos no la mejoró en ninguno de los siete intentos. Los registros originales, las órdenes exactas y lo que salió mal están en `registros/ORDENES.md`.

## Medir
No fiarse de la pérdida: medir jugando.
- `medir.cpp`: el examen grande. Partida a partida, contra una presa que juega con la solución exacta, con la red que se quiera y los futuros que se quieran. Escribe los CSV de `medidas/`.

      g++ -O3 -march=native -ffast-math -fopenmp -std=c++20 medir.cpp -o medir
      mkdir -p carpeta && ./medir carpeta 10 16 424201 pesos.bin:1200 pesos.bin:0 directas

- `mano.h`: el rival. La misma búsqueda y los mismos futuros, con un valor escrito a mano en vez de la red (`./medir carpeta 10 16 424201 mano:1200:1:1`). Los dos pesos se eligieron en otros mundos.
- `datos.py`: de esos CSV saca `datos.js`. Ninguna cifra se escribe a mano.
- `examen_web.cpp` y `resuelve.h`: el mismo examen dentro del navegador. `resuelve.h` da los mismos valores que `exacto2.h` (`prueba_resuelve.cpp`: 2.334 millones de comparaciones, ninguna distinta) en medio segundo y un solo hilo. `examen_pagina.mjs` juega las 480 partidas con lo que hay en la página.
- `duelo.cpp`: contra sí misma y contra quien huye. `suenos.cpp`: cuántos futuros imaginados acaban en captura.
- `exacto2.h`: la solución exacta del juego, con tres cuerpos. `lento.cpp`: con dos a la mitad de velocidad. `zonas.cpp`: desde dónde se escapa. La solución exacta solo se usa para examinar, nunca para entrenar.
- `capacidad.cpp` y `afina.cpp` (este con `-DAFINA`): pruebas de si la red cabe y de las constantes de la búsqueda.

## Llevarla al navegador
    ./compila.sh
    python3 exporta.py pesos.bin fotos...

`exporta.py` mete el motor y las redes en la página, y copia los dos trozos de código que se enseñan tal cual, de las marcas `<ver … ver>` de `arbol.h` y `cerebro.h`.

## Lo que no se puede repetir igual
El entrenamiento usa la hora como semilla: volver a lanzarlo da otra red parecida, no la misma. El examen sí se repite igual.
