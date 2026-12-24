# Repetirlo

## Lo que hace falta

| Para | Hace falta |
|---|---|
| ver la obra | un navegador con WebGL2 |
| `make prueba` | Linux, Node 22, g++ 13, clang 18.1.3 con lld, Python 3 |
| rehacer las cifras de la que escribe desde sus registros | además, numpy y Pillow |
| comparar el programa de la tarjeta gráfica con la red | Playwright con Chromium (`npm install playwright && npx playwright install chromium`) |
| recompilar el motor de los dibujos | `pip install ziglang==0.17.1` (con otras versiones no sale el mismo fichero) |
| examinar la que escribe y la que caza | AVX-512 |
| volver a entrenar la que escribe | AVX-512 |
| volver a entrenar la que anda | clang 18 y AVX-512 |
| volver a entrenar la que dibuja | AVX-512 y AMX bf16, unos 17 GB de disco, y PyTorch para redondear los pesos |
| volver a entrenar la que caza | AVX2 o mejor |

En Ubuntu 24.04: `sudo apt install g++ clang lld python3-numpy python3-pil python3-orjson`, y Node 22 aparte, de [nodejs.org](https://nodejs.org) (el de Ubuntu es más antiguo). Lo que falte se salta en las pruebas y se dice cuál es.

## Qué comprueba `make prueba`

1. El código de este repositorio es el que corre en la página: los cuatro motores (la que anda lleva dos) y el examen de las letras, recompilados, salen **iguales byte a byte**.
2. Los pesos de la página son los que salieron de los entrenamientos.
3. Las derivadas escritas a mano de tres de los entrenadores son correctas, comparadas con diferencias finitas. El de los dibujos necesita un procesador con AMX: se comparó aparte con PyTorch y no pasa la comprobación más estricta (ver [LIMITES.md](LIMITES.md)).
4. Las redes siguen sabiendo hacer lo suyo: cuatro exámenes en pequeño.
5. El entrenamiento de la que anda, vuelto a lanzar desde cero con un solo hilo, pasa en los primeros segundos por los mismos pesos que se guardaron aquel día.
6. El programa que hace crecer las letras en la tarjeta gráfica calcula lo mismo que la red, comparado célula a célula en un navegador (si está Playwright).
7. Las tablas y las figuras dicen las mismas cifras que los datos, y las principales de los textos de la página, también.

Tarda alrededor de un minuto. Sin AVX-512 se saltan varias.

## Exámenes grandes

Cada grupo que empieza con `cd` o con `mkdir salida` sale de la raíz del repositorio. Los tres que van detrás del de la que caza siguen en su carpeta, `decide/entrenamiento`. El del juez de fotos, detrás del de la que dibuja, sigue en `salida`.

```
# La que escribe: 2.304 heridas (unos minutos)
cd entrenamiento/examen
g++ -O3 -march=native -ffast-math -fno-finite-math-only -fopenmp examen.cpp -o examen
./examen ../red-ercel-30000.bin 64 con.csv AB 1

# La que anda: 192 cuerpos por caso (minuto y medio). mide_todo.sh repite todas las medidas
cd cuerpo/entrenamiento && ./compila.sh
node datos.mjs salida.json examen && cmp salida.json registros/medidas_nuevas/d_examen.json   # iguales
controles/montarse/examina.sh pata   # volver a montarse con una fórmula, sin red
node libre/mide.mjs todas 192 20261224 raros.json && cmp raros.json libre/raros.json   # cuerpos que nunca practicó; iguales

# La que caza: 480 partidas contra la presa perfecta (unos 8 minutos)
cd decide/entrenamiento
g++ -O3 -march=native -ffast-math -fopenmp -std=c++20 medir.cpp -o medir
mkdir -p salida
for s in 424201 424202 424203; do ./medir salida 10 16 $s pesos.bin:1200 pesos.bin:0 directas; done

# Lo mismo con reglas escritas a mano en vez de la red: sin imaginar y con 1.200 futuros (unos 5 minutos)
mkdir -p a-mano; for s in 424201 424202 424203; do ./medir a-mano 10 16 $s mano:0:1:.6 mano:1200:1:1; done

# Y mezclando la red y la regla, y la red con el mismo trato que la regla: las tres a la vez, mirando un solo movimiento (un cuarto de hora)
mkdir -p rivales && ../../resultados/rivales/mide.sh rivales

# Y con lo que corre en la página, WebAssembly y los números redondeados
mkdir -p web && cp ../*.js web/
for s in 424201 424202 424203; do node examen_pagina.mjs $s > a-mano/pagina-$s.csv; done

# La que dibuja: 25.600 dibujos (alrededor de un minuto con cuatro núcleos)
mkdir salida && cd salida
for i in 0 1 2 3; do node ../dibujo/fuente/datos/respaldo/examen.js $i 4 & done; wait
for i in 0 1 2 3; do cmp ex$i.json ../dibujo/registros/noche/examen/ex$i.json; done   # no dice nada: son iguales

# El juez de fotos, otra red que solo ve el dibujo acabado: cuántos reconoce, elija como elija (medio minuto, con numpy y un compilador de C).
# RESULTADOS.md se midió con PyTorch en 16 bits; aquí, con 32, cambian una o dos fotos por fila: 82,2 en vez de 82 con 32 intentos, 80,0 en vez de 80,1 en los de las personas.
python3 ../dibujo/fuente/datos/respaldo/juez_np.py
```

## Entrenar desde cero

También desde la raíz, cada línea.

```
cd decide/entrenamiento && ./desde-cero.sh nueva     # 34 minutos
cd cuerpo/entrenamiento && ./entrena_todo.sh         # 44 minutos, y 16 más con las rodillas cruzadas
```

Los tiempos son en máquinas virtuales de cuatro núcleos: Intel Xeon a 2,1 GHz, con AMX, para la que anda y la que dibuja, y a 2,8 GHz para la que caza. Cada guion sigue las fases del entrenamiento original y acaba con unos pesos que se pueden examinar con las órdenes de arriba.

**La que escribe.** 30.000 vueltas. Se entrena a la vez la red de la página y otra igual sin averías ni memoria larga, unos 57 minutos las dos:

```
cd entrenamiento && python3 targets.py            # dibuja las formas con la letra Archivo y el logotipo
g++ -O3 -march=native -ffast-math -fno-finite-math-only -fopenmp -DHIDN=128 nca.cpp -o nca46
mkdir -p momentos && ./corre46.sh                 # escribe c.bin (la de la página) y s.bin (sin averías ni memoria larga)
g++ -O3 -march=native -ffast-math -fopenmp -std=c++20 comprueba.cpp -o comprueba && ./comprueba c.bin
```

La tercera, con memoria larga y sin averías, sigue desde el mismo punto: `cp nca46 nca46m && ./corre_m.sh` escribe `m.bin`.

**La que dibuja.** Dentro de `dibujo/fuente/`: bajar los garabatos (`datos/baja.sh`, unos 13 GB), prepararlos (`datos/prep.py`), pasarlos al formato del entrenador (`entrenador/a_bin.py`), compilar (`entrenador/compila.sh e256x6 256 6`; el de la primera red, con `192 6`) y entrenar: 3 horas y 27 minutos en tres etapas, con otra red que pone nota entre medias. `motor/exporta.py` redondea los pesos para la página. Las órdenes, una a una y con sus semillas, en [`dibujo/fuente/noche/LEEME.md`](../dibujo/fuente/noche/LEEME.md). Los 39.552 dibujos con las notas de los revisores están en `dibujo/registros/noche/valoraciones.json.gz`, así que no hay que volver a pedirlas. No se incluyen los pesos de la red que pone nota: hay que volver a entrenarla, 37 minutos.

La prueba a ciegas contra la primera red se cuenta otra vez, y se dibuja otra vez, con las órdenes de [`resultados/a-ciegas/`](../resultados/a-ciegas/LEEME.md). El examen de la primera red también sale igual, con su propio motor: [`dibujo/registros/primera-red/`](../dibujo/registros/primera-red/LEEME.md).
