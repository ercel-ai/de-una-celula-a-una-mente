# Registros de «La que dibuja»

Del 23 al 25 de diciembre de 2026, en un contenedor en la nube con 4 núcleos (`lscpu.txt`), sin tarjeta gráfica. Primero, la segunda red, la de la noche. Después, la práctica con premio, de la que sale la tercera, y la de no repetirse, de la que sale la de ahora. Al final, la primera red, de la que salen el entrenador, el motor y los exámenes. Los ficheros están copiados tal cual.

## La segunda red: la noche del 23 al 24 (`noche/`)

La primera red (2.570.827 números, 78 minutos) adivinaba bien y dibujaba flojo: colocaba mal las piezas y no sabía cuál de sus intentos era bueno. La segunda tiene 6 capas de 256 de ancho y 4.427.020 números en la página, igual que la de ahora. Al entrenar son 4.428.044: los 1.024 de más son las marcas de bueno, regular y flojo, y en la página solo queda la de bueno, sumada a la de cada cosa. Se hizo así, el 23 y el 24 de diciembre, en la misma máquina de cuatro núcleos sin tarjeta gráfica. Horas en UTC. Los registros de los nueve entrenamientos, con lo que se tiró, en `entrenamiento/LEEME.md`; las muestras de «Así aprendió a dibujar», en `entrenamiento/aprende_crudo.json`.

1. **Valorar.** Diez revisores de IA por tanda, no personas, pusieron nota de 0 a 3 a ciegas a hojas de 64 dibujos: comienzos de personas o figuras sencillas, terminados por la red o por quien los empezó, mezclados y sin decir de quién era cada uno. Cuatro tandas: 9.408, 9.536, 9.408 y 11.200, en total 39.552 dibujos (`valoraciones.json.gz`). Eran agentes de Claude; quiénes, cuándo y con qué instrucciones, en [`noche/encargo/`](noche/encargo/LEEME.md). A cada revisor se le resta su sesgo medio. En la primera tanda, 640 dibujos los valoraron tres revisores: la correlación media entre dos de ellos es 0,807 (`regla/primera-tanda.json` y `regla/junta_notas-1.txt`). Como cada tanda mezcla dibujos cada vez mejores y los revisores comparan, las tandas 3 y 4 se corrigen para que los dibujos de personas tengan la misma media (se suman 0,17 y 0,20; ya están sumados en `valoraciones.json.gz`).
2. **El maestro.** Una red que aprende a poner esa nota (`maestro.py`). Con valoraciones apartadas, su correlación con los revisores es 0,70 (la segunda versión, la primera que se usó, `3-maestro-2.log`), 0,73 (la tercera, `5-maestro-3.log`) y 0,74 (la cuarta, `7-maestro-4.log`). No va en la página. La cuarta está en `fuente/noche/m4.bin` y su cifra se vuelve a sacar con `puntua.py`.
3. **Puntuar los dibujos de aprender.** La segunda versión del maestro, que había aprendido de 18.944 dibujos valorados, puntuó los 20.208.529 en 1.779 segundos (`puntuar-20M.log`). En cada clase, el 25 % mejor se marca como bueno, el 35 % siguiente como regular y el resto como flojo (`haz_notas.py`).
4. **Entrenar.** Desde cero, 23:18 a 0:43. La red ve la marca de cada dibujo en tres de cada cuatro casos, así que después se le puede pedir uno bueno, y aprende a decir ella misma, en cada punto, qué nota tendrá el dibujo (`4-red-mayor.log`). De los flojos se usa la mitad.
5. **Practicar, primera vuelta.** 1:01 a 1:22: la red termina 12 veces cada uno de 62.000 comienzos (641.132 finales válidos, `practica-1-dibujos.log`) y la tercera versión del maestro los puntúa. 1:23 a 2:25: sigue aprendiendo, 65 de cada 100 lotes con dibujos de personas y 35 con sus propios finales, marcados como buenos los dos mejores de cada comienzo (`6-practica-1.log`). De lo practicado solo cuenta lo que añadió ella.
6. **Practicar, segunda vuelta.** Otros 45.000 comienzos, terminados también con la búsqueda que usa la página (611.229 finales, `practica-2-dibujos.log`) y puntuados por la cuarta, y 65 minutos más con 40 de cada 100 lotes de los suyos (`8-practica-2.log`).
7. **Elegir.** Eligiendo solo por la nota que se pone la red, el juez de fotos reconocía 75,1 de cada 100 dibujos con 48 intentos; la red anterior, con su regla y 32 intentos, 82,3. Ese juez no ha entrenado la red ni fijado ninguno de los números de la regla, pero por él se cambió la forma de elegir dos veces: con la primera red y ahora. La página suma desde entonces a la nota lo que la red reconoce el dibujo acabado al leerlo a ciegas: nota + 0,8·ln(reconoce + 0,05), en los ocho con mejor nota. El 0,8 y los ocho se fijaron con 507 búsquedas de desarrollo, el maestro y la red anterior, sin el juez de fotos (`fuente/noche/mide_k.py`). El 0,05 no se midió entonces: se probaron 0,02 y 0,1 y se puso uno de en medio; medido después, da lo mismo. Con eso, 82,1. Se vio en los mismos 1.024 dibujos, así que ese 82,1 no es independiente de la decisión. Todas las salidas, con el orden en que se hizo, en `noche/regla/`.
8. **Compararla a ciegas con la primera (`noche/a-ciegas/`, con el encargo a los revisores en `encargo.js`).** 256 comienzos de personas, de 161 cosas, que no se habían usado para entrenar, practicar, valorar ni ajustar la regla (nueve están también entre los 1.024 del juez de fotos), terminados una vez por cada versión de la página, con su red y su regla. Seis revisores de IA eligen entre los dos finales, lado a lado al azar (cada pareja la ven dos): la segunda 443 veces, la primera 68, y 1 empate. Otros cuatro ponen nota de 0 a 3 con todos mezclados (dos por dibujo): de 1,34 a 2,15 de media; notas sueltas de 0 o 1, del 61,5 % al 18,6 %; dibujos con nota media bajo 1,5, que es como cuenta la otra prueba, del 57 al 16 %. De los 87 que estaban bien antes, siete salen ahora flojos. Son revisores del mismo tipo que los que la guiaron: no hemos medido si a las personas les gusta más. La red estaba cerrada desde las 4:00 y la regla desde las 4:13; esto se dibujó a las 4:19 y no cambió ninguna de las dos. Sí un texto: con estas notas se decidió por debajo de qué nota (0,8) la página dice «no le sale bien».

**El entrenador, contra PyTorch (`noche/entrenamiento/comprobar-noche.txt`, 24 dic, 5:09 UTC, después de entrenar).** Las derivadas están escritas a mano, y lo que se añadió para esta red (las marcas de nota, la nota que se pone ella y que de lo practicado cuente solo lo suyo) se comprobó con `fuente/entrenador/comprobar_noche.py`, con los pesos finales y cuatro lotes de dibujos de personas (827 dibujos). El 29 % se marcó como practicado, y las notas se pusieron al azar. El error coincide hasta 8 partes en 100.000. Las derivadas se separan entre un 4 y un 6 % de las de PyTorch con números de 32 bits; PyTorch con números de 16 bits, como los nuestros, se separa entre un 7 y un 9 %. El coseno de la peor matriz es 0,992 (en PyTorch de 16 bits, 0,973). Los seis números sueltos que ajustan la atención no entran en esa cuenta: se miraron después, aparte, con `fuente/entrenador/comprobar_escalares.py` (`entrenamiento/escalares-primera.json` y `escalares-segunda.json`; se explica en [Límites](../../docs/LIMITES.md)). Las dos vueltas de práctica se hicieron con el código entregado, comprobado byte a byte una vez compilado; después han cambiado los nombres, la semilla, que ahora es fija, y que se dé cuenta de un número imposible; la primera parte, los 80 minutos, se hizo con la versión de antes de añadir la práctica (`fuente/noche/practica.diff` son los cambios).

## Los exámenes de la segunda red (`noche/examen/`, `noche/juez/`, `noche/motor/`)

Los mismos dibujos y los mismos programas que con la primera red, que se explican más abajo.

- Adivinar, 25.600 no vistos: a la primera, 20,0 %, 31,2 %, 55,7 %, 75,8 % y 82,2 % con el 15, 25, 50, 75 y 100 % del dibujo; entre tres, 37,8 %, 53,0 %, 77,5 %, 91,3 % y 94,7 %.
- Los que Google descartó, 5.120: 7,5 %, 11,2 %, 20,0 %, 26,4 % y 27,8 %.
- Los 5.120 de la comparación con buscar el más parecido: 19,9 %, 31,7 %, 54,9 %, 75,8 % y 81,9 %. Lo que acierta buscar no cambia.
- Terminar, según el juez de fotos, 1.024 casos con la búsqueda de la página: 64,7 % al primer intento, 79,5 % con 4, 79,7 % con 16, 82,0 % con 32, 82,1 % con 48 y 84,1 % con 64. Los de las personas, el 80,1 %. Eligiendo solo por su nota (`juez/sin-mirar.json`): 64,7 % al primer intento, 71,7 % con 4, 74,0 % con 16, 74,5 % con 32, 75,1 % con 48 y 75,1 % con 64.
- La misma red, eligiendo como la primera (`respaldo/regla_de_antes.js`, hecho después, el 24 a las 5:30 UTC, con todo cerrado): intentos enteros, sin nota ni búsqueda, y se queda con el que mejor reconoce al releerlo. 61,1 % al primer intento, 79,0 % con 4, 87,2 % con 16, **89,6 % con 32** y 90,7 % con 64 (`juez/regla-de-antes.json.gz`). Quien la entrenó lo repitió por su cuenta, con otro azar y otros finales, y sale el mismo total: 918 de 1.024 (`regla/regla-vieja.txt`). Con esos 32 finales, la fórmula de la página habría dado 86,8 %, y la nota sola, 76,1 %. Es más que el 82,1 % que daba la página: con la nota se la reconocía menos que con la regla sencilla. Lo que cambia es lo que prefieren los revisores: en la prueba a ciegas, que son otros dibujos, con la misma red eligen los dibujos de la regla nueva 309 veces de 380 ([`resultados/a-ciegas/`](../../resultados/a-ciegas/RESULTADO.md)).
- El juez, repetido sin PyTorch (`respaldo/juez_np.py`, con los pesos de `../juez/juez.npz`): `../juez/juez_np.txt`. PyTorch lo hizo con números de 16 bits; aquí, con 32, cambian una o dos fotos por fila.
- Memoria, cinco tandas alternadas en un núcleo: mediana de 144 dibujos por segundo con ella y 3,9 sin ella; la red es mayor que la primera, por eso hace menos.

Los 1.000 últimos dibujos de cada clase no se han usado para entrenar, practicar ni valorar. Solo salen de ahí los exámenes, los comienzos de la prueba a ciegas del paso 8, 128 de los 256 con los que se fijó la regla de elegir del paso 7 y los 16 de personas de la prueba que decidió. Eso, hasta la segunda red. Después salieron de ahí los comienzos contra sketch-rnn y los 2.544 de la práctica con premio: 1.024 para decidir mientras practicaba y 1.520 para la prueba.

La otra prueba a ciegas, la que decidió, la hizo quien juzga, con 32 comienzos que eligió y cifró sin enseñárnoslos: [`resultados/a-ciegas/`](../../resultados/a-ciegas/RESULTADO.md). Uno, `persona-caracol`, nos había tocado también en los 256 del paso 8, al azar. Eligen la segunda 359 veces de 384 y los dibujos flojos bajan del 60 al 7 %. Lo que no mejora es que se reconozcan: 90,6 y 92,2 de cada 100 según el juez de fotos, un empate con 128 dibujos. Lo más flojo, las bicicletas.

Las órdenes exactas, con sus semillas, están en `fuente/noche/LEEME.md`.

¿Copia? `respaldo/copia.py` busca, para 256 finales de 64 clases, el dibujo de aprender más parecido entre todos los de su clase (foto de 28x28, coseno): mediana 0,891. Con los dibujos de personas que tampoco ha visto, 0,879. Se parece a lo ya visto poco más que un dibujo nuevo de una persona.

**La última columna de «Así aprendió a dibujar», con la segunda red (`noche/entrenamiento/elige48.json`, 24 de diciembre, 6:12).** `respaldo/elige48.js` repite los seis encargos de `aprende_crudo.json` con la misma semilla y la hoja en blanco, pero como trabaja la página: empieza 48, deja a medias los que van mal, relee a los ocho mejores y enseña uno. Antes comprueba que, con un solo intento, salen idénticos los seis dibujos de la columna anterior. Se hizo una vez y se puso lo que salió. La que enseña la página ahora está hecha igual, con la red de ahora. No se guardó aparte: sale otra vez lanzando `elige48.js` con los pesos de la página.

**Qué notas se pone (`noche/regla/notas-pelicula.txt`).** `respaldo/notas1024.js` hace los 1.024 finales del primer trazo de la película con ocho azares. La nota va de −2 a 2,6; de los que solo se intentan una vez, llegan a 0,8 entre 237 y 274 de 1.015. La más alta de todas no es la de lo que la página enseña: suele ser un ojo o una hamburguesa, porque la nota mide cómo ha salido y no si encaja con el trazo. La página multiplica las dos cosas y gana el pez o la ballena. En la prueba a ciegas propia, los revisores de IA vieron flojos 18 de los 28 dibujos con nota por debajo de 0,8 y 22 de los 228 restantes; la correlación entre la nota y la media de los revisores es 0,65.

**Cuando se le pide algo por su nombre.** `respaldo/pide.js` hace 160 encargos sobre comienzos que no ayudan. Mirándolos ordenados por nota, por debajo de 0 casi todos son flojos y entre 0 y 0,8 hay muchos que están bien. Por eso ahí la página avisa por debajo de 0, y no de 0,8. Lo ha mirado quien hizo la pieza, sin revisores.

## Contra sketch-rnn, la red de Google

La segunda red, en [`resultados/sketch-rnn/`](../../resultados/sketch-rnn/LEEME.md), con sus programas y sus órdenes. La tercera, en [`resultados/primer-intento/`](../../resultados/primer-intento/LEEME.md#contra-sketch-rnn-la-red-de-google). La de ahora, en [`resultados/variedad/`](../../resultados/variedad/LEEME.md#contra-sketch-rnn-la-red-de-google).

# La tercera red: la práctica con premio (24 de diciembre, por la tarde)

Los entrenamientos, con lo que se tiró, las valoraciones nuevas y los encargos están en [`premio/`](premio/LEEME.md). Las órdenes, una a una, y qué salió de cada tanda, en [`fuente/premio/`](../fuente/premio/LEEME.md). La prueba con la que se decidió cambiar de red, con su examen, lo que reconoce el juez de fotos y los votos, en [`resultados/primer-intento/`](../../resultados/primer-intento/LEEME.md).

- Adivinar, los mismos 25.600: a la primera, 20,2 %, 31,5 %, 55,9 %, 76,2 % y 82,9 %; entre tres, 37,9 %, 53,0 %, 77,7 %, 91,5 % y 94,9 %. Los que Google descartó, 7,4 %, 11,2 %, 19,8 %, 26,6 % y 28,1 %.
- Terminar, según el juez de fotos, con 1.024 comienzos nuevos: 86,5 % al primer intento y 92,7 % eligiendo entre 48.
- Las derivadas de la práctica con premio, contra PyTorch (`premio/comprobar-premio.txt`): se separan de las de 32 bits entre un 7 y un 8 %, y PyTorch con números de 16 bits, entre un 9 y un 16 %.
- Memoria: la cifra que se cita, 165 dibujos por segundo con ella y 6,1 sin ella, es de la tercera red, medida el 25 de diciembre, en otra máquina y alternada con la segunda, que hace ahí 97 y 2,8 (`premio/memoria.txt`; lo escribe `fuente/datos/respaldo/mide_memoria.js`). Son del mismo tamaño y con el mismo motor, pero la tercera dibuja con menos puntos: 33 de media, y la segunda, 55 (`variedad/cuesta-dibujar.txt`). Los 144 y 3,9 de más arriba son de la segunda, en la máquina de los entrenamientos.
- Sus pesos, para repetirlo, en [`tercera-red/`](tercera-red/LEEME.md).

# La de ahora, la cuarta: la práctica por no repetirse (25 de diciembre, de madrugada)

Los entrenamientos, con lo que se tiró, y lo que se midió para elegir están en [`variedad/`](variedad/LEEME.md). Los pasos y qué salió de cada tanda, en [`fuente/variedad/`](../fuente/variedad/LEEME.md). **De estas tandas no se guardaron las órdenes exactas**: allí se dice qué se sabe y qué no. La prueba con la que se decidió cambiar de red, con su examen, los votos y lo que reconoce el juez de fotos, en [`resultados/variedad/`](../../resultados/variedad/LEEME.md).

- Adivinar, los mismos 25.600: a la primera, 20,0 %, 31,7 %, 55,8 %, 75,8 % y 82,1 % con el 15, 25, 50, 75 y 100 % del dibujo; entre tres, 37,8 %, 53,0 %, 77,4 %, 91,3 % y 94,7 %. Con el dibujo entero, 0,8 puntos menos que la tercera (de 0,4 a 1,2).
- Los que Google descartó, 5.120: 7,7 %, 11,1 %, 20,1 %, 26,2 % y 27,7 %.
- Los 5.120 de la comparación con buscar el más parecido: 20,2 %, 32,6 %, 55,0 %, 76,0 % y 82,0 %.
- Terminar, según el juez de fotos, con otros 1.024 comienzos nuevos: 87,8 % al primer intento, 93,1 % con 4, 92,4 % con 16, 92,8 % con 32, 93,7 % con 48 y 93,1 % con 64. Eligiendo solo por su nota, 90,9 % con 48.
- Memoria: no se ha medido a cuántos dibujos por segundo va. Lo que cuesta cada uno, que no depende de la máquina, sí: 161 millones de multiplicaciones con la memoria y 4.942 sin ella, 31 veces más. Con la tercera, 150 y 4.319. La de ahora pone 36 puntos por dibujo, y la tercera, 33 (`variedad/cuesta-dibujar.txt`).
- Las derivadas son las de la práctica con premio: el premio por variar entra solo en el mérito y no tiene derivada propia. Con los pesos de esta red, contra PyTorch: se separan de las de 32 bits entre un 5 y un 7 %, y PyTorch con números de 16 bits, entre un 8 y un 13 %. En uno de los cuatro lotes el programa dice que no cuadra, por tres números que ahí casi se anulan (`variedad/comprobar-premio.txt`; lo explica `fuente/entrenador/comprobar_premio.py`).

El examen se pasó otra vez el 25 de diciembre en otra máquina, con los pesos y el motor de la página. Las cuentas coinciden con las que se guardaron el día de la prueba. Desde una carpeta vacía:

```
R=<carpeta del repositorio> ; D=$R/dibujo/fuente/datos/respaldo
for i in 0 1 2 3; do node $D/examen.js $i 4 & done; wait                         # ex0.json a ex3.json. Un minuto
for i in 0 1 2 3; do node $D/exdesc.js $i 4 $R/dibujo/registros/examen/descartados/desc.bin descartados-$i.json & done; wait
python3 $D/junta.py > junta.txt                                                  # y junta.npz
DATOS=$R/resultados/variedad python3 $R/resultados/primer-intento/programas/examen.py $R/resultados/primer-intento/examen   # condicion-5.json
```

`descartados.json` y `rival.json` los hace `hazde.py`, como se cuenta al final de [las órdenes de la prueba anterior](../../resultados/primer-intento/programas/ORDENES.md).

# La primera red (23 de diciembre)

Los programas de `fuente/` son ahora los de las redes siguientes. Los que cambiaron de contenido con el mismo nombre (`intentos.js`, `juzga.py` y `aprende.js`) están, como eran, en `primera-red/programas/`, y con ellos `barre.py`, que solo sirve con aquel `juzga.py`. Los demás sirven para las dos: a la primera hay que darle su motor y sus pesos (`primera-red/LEEME.md`).

## Entrenamiento (`entrenamiento/`)

| fichero | qué es |
|---|---|
| `preparacion-datos.log` | paso de Quick, Draw! a matrices (`fuente/datos/prep.py`) |
| `0-pytorch-abandonado.log` | primer intento, con PyTorch: el ritmo acumulado que apunta el registro va de 255 a 349 dibujos por segundo, con otras pruebas en marcha en la misma máquina. No sirve para comparar: la comparación buena está en `ritmo/`. Se dejó al minuto 17 y no llegó a guardar pesos. No forma parte de la red final |
| `1-hasta-interrupcion.log` | la primera red, primera parte. Se cortó al minuto 68 porque se apagó la máquina. El último punto guardado es el del minuto 65 |
| `2-reanudado-final.log` | segunda parte, desde ese punto guardado, 13,2 minutos |

Órdenes exactas, en la carpeta de trabajo, con el ejecutable de `fuente/entrenador/compila.sh entrenador 192 6`. El de ahora, con ese tamaño, dice 2.571.788 números y no 2.570.827: los 961 de más son las marcas y la cabeza de la nota, que la primera red no tenía:

```
# 16:11:59 UTC. valida.lotes tiene que estar en la misma carpeta que el ejecutable
./entrenador --min 94 --sal corre/v2 --tren tren.bin --examen examen.bin
# 17:28:08 UTC. v2-65min.bin es el último v2.bin que se guardó
./entrenador --min 13.2 --decae --lr 0.0088 --de v2-65min.bin --sal corre/v3 --tren tren.bin --examen examen.bin
```

La reanudación empieza con el optimizador vacío: el punto guardado solo tiene los pesos medios. Los 78 minutos son 64,9 más 13,2. Los minutos 65 a 68 de la primera parte se perdieron y no cuentan. Los pasos (18.553 más 6.083, según las últimas líneas de cada registro) y los dibujos vistos (6,2 millones) tampoco los incluyen.

La semilla sale del reloj, así que repetirlo da una red parecida, no la misma.

`vuelca.py` vuelca lotes iguales para PyTorch y para el entrenador propio. `comprobar-salidas.txt` y `medir-salidas.txt` están extraídos del historial de la consola, con su hora: son las comprobaciones de aquel momento, con lotes de prueba. `comprobar-final.txt` es la misma comprobación repetida a las 18:23 UTC con los pesos definitivos. Al final dice «FALLOS: 3», uno por lote: el programa pide que el gradiente de cada matriz tenga un coseno mayor de 0,999 con el de PyTorch en 32 bits y, con la red ya entrenada y los gradientes muy pequeños, la peor de las 60 se queda en 0,9975, 0,9987 y 0,9985. La mediana es 0,9999 y el error relativo mediano (2 %) es menor que el de PyTorch en bf16 (3 %). Las pérdidas coinciden con diferencias relativas de 3 por 100.000. Con los pesos de prueba de las 16:07 y 16:14 pasaba entero («TODO CUADRA»).

`aprende/` es una **repetición** hecha después (18:26 UTC), con el mismo programa y las mismas órdenes que la primera parte, solo para guardar fotos de la red al principio, que en la primera no se guardaron. No es la misma tirada.

`aprende/aprende_crudo.json`: el mismo encargo a la red en ocho momentos, al primer intento y con la misma semilla (`primera-red/programas/aprende.js`). Seis salen de la repetición; los dos últimos, de la primera red.

### PyTorch contra el programa propio (`entrenamiento/ritmo/`)

**La que vale: `ritmo/2/`, 22:02 a 22:15 UTC.** `mide2.sh` pasa los mismos 80 lotes (19.707 dibujos, lotes de 11.000 puntos) por el programa en C++ y por PyTorch, uno detrás de otro y tres vueltas alternas. Fuente en `fuente/entrenador/pytorch/`.

| quién | dibujos por segundo, tres vueltas | mediana |
|---|---|---|
| programa propio (59.121 dibujos en 33,5, 25,9 y 28,9 s) | 1.765, 2.283, 2.046 | 2.046 |
| PyTorch, 4 procesos, atención a mano, compilado | 813, 709, 915 | 813 |
| PyTorch, 4 procesos, `scaled_dot_product_attention`, compilado | 445, 584, 506 | 506 |
| PyTorch, 1 proceso de 4 hilos, como `entrena.py` | 482 (una vuelta) | |
| PyTorch, 1 proceso de 4 hilos, `scaled_dot_product_attention` | 289 (una vuelta) | |

- Son 2,5 veces, tanto con las medianas como con las mejores vueltas (2.283 contra 915). La máquina es compartida y las vueltas varían: por eso se dan las tres. Durante las dos primeras hubo lecturas de ficheros a la vez.
- A PyTorch no se le cuentan ni la compilación ni la primera pasada por los lotes. Al programa propio no se le quita nada.
- PyTorch no usa `scaled_dot_product_attention` porque aquí va más despacio: secuencias cortas (unas 43 fichas) en las que su vuelta atrás no aprovecha AMX. La misma primera pérdida en las variantes de cuatro procesos: 11,97662.
- Durante el entrenamiento de verdad el ritmo medio fue menor (6,2 millones de dibujos en 78 minutos, 1.325 por segundo) porque la máquina hacía otras cosas a la vez.

**Medida anterior, retirada (`mide.sh`, `torch.log`, `propio.log`, 18:45 UTC):** 2.533 contra 463, con los datos de verdad y cuatro minutos cada uno. No era justa: PyTorch iba con `entrena.py`, en un solo proceso y sin afinar.

## Examen (`examen/`)

`examen.json`: 5.120 dibujos, 20 de cada una de las 256 cosas, sacados con semilla fija de los 1.000 últimos de cada clase, que nunca se entrenan (`fuente/datos/examen.py`). Son dibujos de Quick, Draw! (Google, CC BY 4.0). Formato: `[clase, [[x, y, empieza_trazo], …]]`.

`ex0.txt`, `ex1.txt`, `ex2.txt`: salida en bruto de los tres procesos (`examen.js`): por cada fracción del dibujo, cuántos acierta a la primera, entre tres y entre diez. `examen.txt`: la suma, en tanto por ciento.

### El examen grande (`examen/25600/`)

A las 18:32 UTC se repitió con 25.600 dibujos, 100 por clase (los 20 primeros de cada una son los de antes), con los mismos pesos de 6 bits y el mismo motor. Es el que se cita desde entonces: a la primera, 19,4 %, 30,6 %, 54,5 %, 74,2 % y 80,8 % con el 15, 25, 50, 75 y 100 % del dibujo.

- `examen25600.bin`: los dibujos. Por cada uno, un byte de clase, un byte con el número de puntos L, 2L bytes de x e y, y L bytes de pluma (1 = empieza trazo). Quick, Draw!, Google, CC BY 4.0.
- `ex0.json` a `ex3.json`: `[número, clase, (puesto de la buena, clase que dijo, seguridad) × 5 cortes]`. Puesto 0 es acierto a la primera.
- `junta.py` hace las cuentas. Los programas están en `fuente/datos/respaldo/`.

Solo entran dibujos que el juego de Google había reconocido, porque los demás se quitaron al preparar los datos.

### Los que Google descartó (`examen/descartados/`)

El juego no reconoció 7,3 de cada 100 dibujos (contados en 338.951 del principio de los ficheros). Se quitaron al preparar los datos, así que la red no ha visto ninguno. `desc.bin`: 20 de cada cosa, en el formato de `examen25600.bin` (`respaldo/bajades.py`). `exdesc.json`: respuestas (`respaldo/exdesc.js`). A la primera, 7,1 %, 10,5 %, 19,1 %, 25,2 % y 26,6 % con el 15, 25, 50, 75 y 100 % del dibujo.

### Buscar el dibujo más parecido (`examen/rival/`)

`respaldo/rival.py`: 1.024.000 dibujos de entrenamiento guardados como fotos de 28x28, y 5.120 del examen (20 por clase). Se busca por coseno y se vota entre los 1, 20 o 50 más parecidos, siempre con la misma parte del dibujo a los dos lados. Lo mejor de las tres maneras: 6,9 %, 13,2 %, 29,2 %, 42,5 % y 48,8 %. La red, con los mismos 5.120: 19,1 %, 30,9 %, 53,8 %, 74,5 % y 80,9 %.

## Terminar dibujos: el juez distinto (`juez/`)

Todo lo anterior mide adivinar. Esto mide terminar.

1. `primera-red/programas/intentos.js` (19:00 UTC): a 1.024 dibujos no vistos, cuatro por clase, se les deja la primera cuarta parte y la red los termina 64 veces, sabiendo qué tienen que ser. Los ficheros en bruto pesan 21 MB y no se incluyen: por dibujo, `[nota al releerlo, soltura, puntos]` de cada intento.
2. `respaldo/juez.py 8 8000`: una red convolucional de 1.618.016 números, entrenada 8 minutos con 2.048.000 fotos de dibujos de personas. No comparte nada con la que dibuja. Reconoce el 79,8 % de los 25.600 del examen (`juez.log`). Sus pesos van en `juez.npz`: los mismos números, para abrirlos sin PyTorch.
3. `primera-red/programas/juzga.py` (`juzga.txt`, `juez_crudo.json`): el juez reconoce el 43,7 % de los primeros intentos y, eligiendo el mejor de 4, 16, 32 y 64, el 66,7 %, 80,5 %, 82,3 % y 86,4 %. De los originales de las personas, el 80,1 %. Uno al azar de los 64, el 46,2 %.

El juez encontró un fallo. Hasta las 19:12 UTC, al elegir se premiaba también que el dibujo le saliera natural a la red (`exp(0,3 · soltura)`). Con esa regla se quedaba en el 75,4 % con 32 intentos y el 75,7 % con 64. `primera-red/programas/barre.py` prueba seis pesos con dos mitades de los casos por separado (`barre.txt`): en las dos, cuanto más pesa, peor. Se quitó de la página.

`raster.py` necesita `pinta.so`: `gcc -O3 -march=native -shared -fPIC raster.c -o pinta.so -lm`. Los programas con PyTorch (`juzga.py`, `barre.py` y `regla_vieja.py`) buscan además `juez.pt` donde se lancen. Sale de `registros/juez/juez.npz`: `python3 -c "import numpy as np, torch; torch.save({k: torch.from_numpy(np.asarray(v)) for k, v in np.load('dibujo/registros/juez/juez.npz').items()}, 'juez.pt')"`. Los de `primera-red/programas/` necesitan también `PYTHONPATH=dibujo/fuente/datos/respaldo`. Sin PyTorch, `juez_np.py`.

## El examen en la página

`examen()` de `dibujo.js` usa `dibujo-examen.js` (`respaldo/hazexamen.py`): 512 dibujos, los dos primeros de cada clase del examen grande. Con la mitad de cada uno, el examen grande acierta 288 de 512. En la página, al completar los 512, salen los mismos 288 (comprobado a las 19:17 UTC).

`mira()` da las tres apuestas para un dibujo a medias. En 1.200 casos (240 dibujos de `datos.js`, cinco cortes) coincide siempre con la respuesta guardada.

## Motor (`motor/`)

Extraído del historial de la consola, con su orden y su hora:

| fichero | qué es |
|---|---|
| `cuant-salidas.txt` | cuánto se pierde con 8, 7, 6 y 5 bits por número, con redondeo simple y fino. Medido con fotos intermedias de la red, no con la final |
| `compara-salidas.txt` | el motor en C contra PyTorch, y las cuatro versiones entre sí. `compara-final.txt`: lo mismo con los pesos definitivos |
| `compara-final.txt` | motor contra PyTorch con los pesos definitivos: en coma flotante coinciden hasta la quinta cifra; con 6 bits, las cuatro versiones dan los mismos bits |
| `velocidad-salidas.txt` | puntos por segundo de cada versión. Medido mientras se entrenaba en la misma máquina, así que son cifras por debajo de lo real |
| `muestreo-salidas.txt` | dibujos de prueba |
| `memoria.txt` | con y sin memoria: mismos bits, primera medida |
| `memoria5.txt` | la medida que se cita: cinco tandas alternadas en un núcleo, con la máquina sola (`mide_memoria.js`). Mediana de 325 dibujos por segundo con memoria y 7,7 sin ella |

Los programas que las producen están en `fuente/motor/pruebas/`.
