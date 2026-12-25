# Repetirlo

## Lo que hace falta

| Para | Hace falta |
|---|---|
| ver la obra | un navegador con WebGL2 |
| `make prueba` | Linux, Node 22, g++ 13, clang 18.1.3 con lld, Python 3 |
| `make formato` | clang-format 18, black y prettier: mira que todo el código sigue el mismo estilo |
| rehacer las cifras de la que escribe desde sus registros | además, numpy y Pillow |
| comparar el programa de la tarjeta gráfica con la red | Playwright con Chromium (`npm install playwright && npx playwright install chromium`) |
| recompilar el motor de los dibujos | `pip install ziglang==0.17.1` (con otras versiones no sale el mismo fichero) |
| examinar la que escribe y la que caza | AVX-512 |
| volver a entrenar la que escribe | AVX-512 |
| volver a entrenar la que anda | clang 18 y AVX-512 |
| volver a entrenar la que dibuja | AVX-512 (y AMX bf16, para que no tarde días), unos 17 GB de disco, y PyTorch para entrenar la red que pone nota y redondear los pesos |
| volver a entrenar la que caza | AVX2 o mejor |

En Ubuntu 24.04: `sudo apt install g++ clang lld python3-numpy python3-pil python3-orjson`, y Node 22 aparte, de [nodejs.org](https://nodejs.org) (el de Ubuntu es más antiguo). Lo que falte se salta en las pruebas y se dice cuál es.

## Qué comprueba `make prueba`

1. El código de este repositorio es el que corre en la página: los cinco motores (la que anda y la que caza llevan dos cada una) y el examen de las letras, recompilados, salen **iguales byte a byte**.
2. Los pesos de la página son los que salieron de los entrenamientos.
3. Las derivadas escritas a mano de tres de los entrenadores son correctas, comparadas con diferencias finitas. El de los dibujos necesita un procesador con AMX: se comparó aparte con PyTorch y no pasa la comprobación más estricta (ver [LIMITES.md](LIMITES.md)). Lo que sí se rehace aquí es la cuenta que va de los premios al mérito de cada final.
4. Las redes siguen sabiendo hacer lo suyo: cuatro exámenes en pequeño y una partida del mundo grande, que tiene que durar los mismos turnos que la guardada. Y la que escribe se queda en blanco sin uno de sus números, el 6.204, y sigue escribiendo con otros 3.095 apagados.
5. El entrenamiento de la que anda, vuelto a lanzar desde cero con un solo hilo, pasa en los primeros segundos por los mismos pesos que se guardaron aquel día.
6. El programa que hace crecer las letras en la tarjeta gráfica calcula lo mismo que la red, comparado célula a célula en un navegador (si está Playwright).
7. Las tablas y las figuras dicen las mismas cifras que los datos.
8. Toda frase de la página que lleve una cifra, en número o en letra, dice lo que sale de las medidas, o tiene apuntado por qué no se puede comprobar. Las que se sabe que no cuadran no la hacen fallar, pero salen en una lista con lo que ponen y lo que sale. Si cambias un texto de `web/`, `node herramientas/frases.mjs` enseña qué frases son nuevas, cuáles sobran y cuáles no cuadran. Las cuentas se apuntan en `pruebas/frases/`.

Tarda un par de minutos. Sin AVX-512 se saltan varias.

## Exámenes grandes

Cada grupo que empieza con `cd` o con `mkdir salida` sale de la raíz del repositorio. Los que van detrás del de la que caza siguen en su carpeta, `decide/entrenamiento`. El del juez de fotos, detrás del de la que dibuja, sigue en `salida`.

```
# La que escribe: la red de la página y la que solo practicó crecer, durmiéndose y sin dormirse,
# 2.304 heridas cada vez, y las placas del símbolo (unos diez minutos)
entrenamiento/sueno/examina.sh salida-letras

# La que escribe otra vez: con 3.095 números apagados a la vez y, aparte, sin el 6.204 (dos minutos)
cd entrenamiento/poda && MAQUINA=sapphirerapids python3 examina.py otro.json && cmp otro.json examen.json   # iguales, si el procesador entiende esas instrucciones; si no, sin MAQUINA, casi iguales

# La que anda: 192 cuerpos por caso (minuto y medio). mide_todo.sh repite todas las medidas
cd cuerpo/entrenamiento && ./compila.sh
node datos.mjs salida.json examen && cmp salida.json registros/medidas_nuevas/d_examen.json   # iguales
controles/montarse/examina.sh pata   # volver a montarse con una fórmula, sin red
node libre/mide.mjs todas 192 20261224 raros.json && cmp raros.json libre/raros.json   # cuerpos que nunca practicó; iguales
node libre/cadena/final.mjs 20261224 final.json && cmp final.json libre/cadena/medidas/final.json   # con un solo centro que ve la luz (media hora); iguales

# Por suelo roto, la red contra la fórmula: el examen entero (unos 40 minutos de procesador) y las 384 carreras de la película (unos cuatro minutos)
cd cuerpo/entrenamiento/terreno/examen
node examen.mjs otra-vez.json 20261224 192 red:ex_red.bin:.05:1.9 muda:ex_red.bin:.05:1.9 red:pub.bin:.15:1 regla:ex_regla.txt antes red:ex_s10.bin:.05:1.9 -- 0,1,2,3,4 .2,.4,.6,.8,1 0,1,2,3
gunzip -c final.json.gz | cmp - otra-vez.json                              # iguales
node repite.mjs otra-carrera.json && cmp otra-carrera.json carrera.json    # iguales

# La que caza: 480 partidas contra la presa perfecta (unos 8 minutos)
cd decide/entrenamiento
g++ -O3 -march=native -ffast-math -fopenmp -std=c++20 medir.cpp -o medir
mkdir -p salida
for s in 424201 424202 424203; do ./medir salida 10 16 $s pesos.bin:1200 pesos.bin:0 directas; done

# Lo mismo con reglas escritas a mano en vez de la red: sin imaginar y con 1.200 futuros (unos 5 minutos)
mkdir -p a-mano; for s in 424201 424202 424203; do ./medir a-mano 10 16 $s mano:0:1:.6 mano:1200:1:1; done

# Y mezclando la red y la regla, y la red con el mismo trato que la regla: las tres a la vez, mirando un solo movimiento (media hora)
mkdir -p rivales && ../../resultados/rivales/mide.sh rivales

# Y la regla que mira qué contestará la presa, con cuatro ajustes (unos 5 minutos)
mkdir -p mira && MIRA=1 ../../resultados/rivales/mide.sh mira

# La otra red, en el mundo que no podemos resolver: el examen entero (unas dos horas). Salen los mismos turnos que los guardados
cd grande && g++ -O3 -march=native -ffast-math -fopenmp -std=c++20 medirg.cpp -o medirg
bash examen.sh examen                              # deja un CSV por parte, como los de medidas/
MUNDOS=1 PARTIDAS=1 bash examen.sh muestra         # o solo la primera partida de cada parte (unos diez minutos)
cd ..

# Y con lo que corre en la página, WebAssembly y los números redondeados
mkdir -p web && cp ../*.js web/
for s in 424201 424202 424203; do node examen_pagina.mjs $s > a-mano/pagina-$s.csv; done

# La que dibuja: 25.600 dibujos (alrededor de un minuto con cuatro núcleos)
mkdir salida && cd salida
for i in 0 1 2 3; do node ../dibujo/fuente/datos/respaldo/examen.js $i 4 & done; wait
for i in 0 1 2 3; do cmp ex$i.json ../resultados/variedad/examen/ex$i.json; done   # no dice nada: son iguales

# La prueba con la que se cambió a la tercera red: el juez de fotos vuelve a mirar cada dibujo y salen los aciertos y sus márgenes (hace falta numpy y, con --juez, un compilador de C).
# Cambia alguno dudoso: 887 donde eran 886. Sin --juez cuenta lo guardado y sale igual. Los votos de los revisores se cuentan con las órdenes de resultados/primer-intento/programas/ORDENES.md
python3 ../resultados/primer-intento/programas/prueba.py --juez numpy

# Cuántos dibujos de la segunda red reconoce ese mismo juez, elija como elija (medio minuto)
python3 ../dibujo/fuente/datos/respaldo/juez_np.py
```

## Entrenar desde cero

También desde la raíz, cada línea.

```
cd decide/entrenamiento && ./desde-cero.sh nueva     # 34 minutos
cd decide/entrenamiento/grande && ./desde-cero.sh nueva   # la del mundo grande: unas cuatro horas
cd cuerpo/entrenamiento && ./entrena_todo.sh         # 44 minutos, y 16 más con las rodillas cruzadas
```

Los tiempos son en máquinas virtuales de cuatro núcleos: Intel Xeon a 2,1 GHz, con AMX, para la que anda y la que dibuja, y a 2,8 GHz para la que caza. Cada guion sigue las fases del entrenamiento original y acaba con unos pesos que se pueden examinar con las órdenes de arriba. El del mundo grande, si se corta, sigue por donde iba al lanzarlo otra vez. Entero no se ha lanzado todavía, solo con tandas muy cortas. [En qué se parece al entrenamiento original y en qué no](../decide/entrenamiento/grande/LEEME.md#entrenarla-desde-cero).

**La que escribe.** 51.000 vueltas en dos partes, siempre con dos redes a la vez: la de la página y otra igual que solo practica crecer, sin averías ni memoria larga. La primera parte, 30.000 vueltas y unos 57 minutos las dos:

```
cd entrenamiento && python3 targets.py            # dibuja las formas con la letra Archivo y el logotipo
./corre46.sh                                      # escribe c.bin (la que se rompe y se cura) y s.bin (la que solo crece)
g++ -O3 -march=native -ffast-math -fopenmp -std=c++20 comprueba.cpp -o comprueba && ./comprueba c.bin
```

La segunda, unos 38 minutos más: las letras del logotipo de Ercel, primero ellas solas y después las 36 formas juntas y durmiéndose, y las nueve placas del símbolo. Sigue desde `red-ercel-30000.bin` y `sin-averias-30000.bin`. Para seguir desde las tuyas, cópialas antes encima de esas dos:

```
cd entrenamiento/nuevared && tren/corre.sh && junta/corre.sh && ./todo.sh   # y acaba con los exámenes
```

La tercera red del ensayo, con memoria larga y sin averías, sigue desde donde se separan las dos primeras: `./corre_m.sh` escribe `m.bin`.

**La que dibuja.** Dentro de `dibujo/fuente/`: bajar los garabatos (`datos/baja.sh`, unos 13 GB), prepararlos (`datos/prep.py`), pasarlos al formato del entrenador (`entrenador/a_bin.py`), compilar (`entrenador/compila.sh e256x6 256 6`; el de la primera red, con `192 6`) y entrenar la segunda red: 3 horas y 27 minutos en tres etapas, con otra red que pone nota entre medias. `motor/exporta.py` redondea los pesos para la página. Las órdenes, una a una y con sus semillas, en [`dibujo/fuente/noche/LEEME.md`](../dibujo/fuente/noche/LEEME.md). Los 39.552 dibujos con las notas de los revisores están en `dibujo/registros/noche/valoraciones.json.gz`, así que no hay que volver a pedirlas. La tercera sale de la segunda, practicando con premio dos horas y media más: las órdenes y lo que no se puede repetir desde aquí, en [`dibujo/fuente/premio/LEEME.md`](../dibujo/fuente/premio/LEEME.md). La de ahora sale de mezclar las dos y practicar otras dos horas, con premio también por no repetirse: en [`dibujo/fuente/variedad/LEEME.md`](../dibujo/fuente/variedad/LEEME.md). De la red que pone nota se incluye la última de aquella noche (`noche/m4.bin`, y `noche/puntua.py` para probarla en un minuto). Las de antes hay que volver a entrenarlas, y también las que pusieron nota al final de la práctica con premio.

La prueba con la que se cambió a la red de ahora se repite entera, menos los votos, con las órdenes de [`resultados/variedad/`](../resultados/variedad/programas/ORDENES.md), y la de la tercera, con las de [`resultados/primer-intento/`](../resultados/primer-intento/programas/ORDENES.md). La prueba a ciegas de la segunda red contra la primera se cuenta otra vez, y se dibuja otra vez, con las órdenes de [`resultados/a-ciegas/`](../resultados/a-ciegas/LEEME.md). Los exámenes de las dos primeras redes también salen iguales: [`dibujo/registros/primera-red/`](../dibujo/registros/primera-red/LEEME.md), con su propio motor, y [`dibujo/registros/segunda-red/`](../dibujo/registros/segunda-red/LEEME.md).
