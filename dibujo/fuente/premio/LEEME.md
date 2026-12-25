# La práctica con premio: programas y órdenes

Cómo se pasó, la tarde del 24 de diciembre de 2026, de la segunda red a [la tercera](../../registros/tercera-red/LEEME.md). Es una red del mismo tamaño, 4.427.020 números en la página. No se le enseñaron dibujos nuevos: practicó. Cuánto mejoró y qué empeoró, en [`resultados/primer-intento/`](../../../resultados/primer-intento/LEEME.md). Los registros, en [`dibujo/registros/premio/`](../../registros/premio/LEEME.md). La de ahora, la cuarta, es esta después de practicar también [por no repetirse](../variedad/LEEME.md), con estos mismos programas.

En cada vuelta la red termina 16 veces cada uno de 4.000 comienzos. Cada final recibe un premio, y ella aprende a repetir los que salen por encima de la media de sus 16 y a evitar los que salen por debajo, con un freno para no alejarse de golpe. Mientras, sigue viendo dibujos de personas: el 40 % de los lotes de premio-2 a premio-6, el 50 % en premio-7 y el 15 % en las de solo bicicletas. Es la receta de PPO y GRPO, y está escrita en [`fuente/entrenador/premio.h`](../entrenador/premio.h).

## El premio

```
premio = (nota - 1,319) / 0,721 + 0,5 ln(reconoce + 0,05) + 0,5 ln(foto + 0,05)
```

- **nota**: la que pone el maestro, una red que aprendió a puntuar de revisores de IA, no de personas. Al principio es `m4`, la de la noche anterior. Los dos números son la media y la desviación de lo que ponía a los dibujos con los que se practicó aquella noche.
- **reconoce**: la segunda red vuelve a leer el dibujo acabado sin que se le diga qué era, y esta es la probabilidad que da a la cosa pedida. Siempre es la segunda, no la que está practicando.
- **foto**: lo mismo, según un segundo juez que solo ve la foto (`juezb.py`). Acierta el 81,24 % de los 25.600 dibujos del examen. Las fotos del premio llevan el mismo grosor de trazo que las del examen. El juez que examina es otro y no da premios, pero aprendió de la misma colección de dibujos de personas: uno de cada diez de los de este salió también en su sorteo, y de los que este vio, él vio uno de cada veinte.

Del premio sale el mérito, que es lo que empuja a repetir un final o a evitarlo:

```
mérito = (premio - media de los suyos) / (desviación de los suyos + 0,25), entre -2,5 y 2,5
```

- **El que no acaba** en 100 puntos no recibe el premio de arriba: se lleva uno menos que el peor de los que sí acabaron. Al empezar eran 7 de cada 100. Desde la segunda vuelta de premio-2, 2 de cada 1.000 como mucho.
- **De los que quedan casi en la media**, con un mérito de 0,02 o menos en cualquiera de los dos sentidos, no se aprende.

## Qué hay

| fichero | qué hace |
|---|---|
| `carpeta.sh` | prepara la carpeta donde se trabaja |
| `juezb.py`, `sirve_fotos.py` | el segundo juez de fotos: se entrena, y se queda a la espera de que el entrenador le pregunte. Con la variable `FINALES`, `sirve_fotos.py` dice además cuánto se apartan unos finales de otros: es para [la práctica siguiente](../variedad/LEEME.md) |
| `figuras.py`, `listas/` | los comienzos hechos a regla y qué cosas se practican de más en cada tanda |
| `lanza.sh` | una tanda de práctica |
| `mide.py`, `flojas_cosas.py`, `mira.py` | cómo va una red con los comienzos de desarrollo, qué cosas dibuja peor y una hoja para verlo |
| `comienzos_de_valorar.py`, `dibuja.js` | los dibujos de la quinta tanda de valoraciones y de las rondas de bicicletas |
| `mezcla.py`, `repuntua.py` | mezcla dos maestros, y vuelve a puntuar con ellos los dibujos de aprender |
| `uno16.js`, `nota_bicis.py` | 16 intentos de cada bicicleta, ordenados por la nota del maestro. Así se vieron los trucos |
| `ronda_bicis.sh`, `junta_bicis.py`, `lab_bicis.py`, `entrena_maestro_bicis.sh` | una ronda de bicicletas: hojas para los revisores, sus notas, y a enseñar otra vez al maestro |
| `media.py` | la media de los pesos de dos redes |
| `comun.py` | dónde está cada cosa |

Lo que ya estaba hecho se usa de su sitio: `maestro.py`, `saca_maestro.py`, `hojas.py`, `junta_notas.py` y `arranques.py`, de `fuente/noche/`; y los que terminan los comienzos de desarrollo y hacen la prueba, de `resultados/primer-intento/programas/`.

## Los pasos

Todo se lanza desde una carpeta de trabajo. Hacen falta PyTorch, Node, un compilador de C y otro de C++, Pillow con las letras DejaVu, los dibujos de aprender preparados (`fuente/datos/prep.py` y `fuente/entrenador/a_bin.py`), sus marcas (`fuente/noche/haz_notas.py`) y, para ir a su velocidad, un procesador con AMX.

```
P=/ruta/al/repositorio/dibujo/fuente/premio ; N=$P/../noche
E=$P/../entrenador/e256x6                                   # $P/../entrenador/compila.sh e256x6 256 6
ANTES=$P/../../registros/segunda-red/pesos-completos.bin    # la segunda red
R=$P/../datos/respaldo ; gcc -O3 -march=native -shared -fPIC $R/raster.c -o $R/pinta.so -lm
mkdir practica && cd practica && $P/carpeta.sh
```

### 1. El juez que da premios y los comienzos

```
python3 $P/juezb.py 22 3
python3 $P/figuras.py
for f in figuras6 solobici; do cp figuras.bin $f.bin ; cp $P/listas/$f.bin.mas . ; done
```

De cada 100 comienzos, 12 son figuras a regla, 26 salen de la lista `.mas` y los demás, de cualquiera de las 256 cosas. A las figuras, y a uno de cada cuatro de los demás, no se les pide la cosa de su dibujo, sino una que a la red le parezca que es. No quedó el programa que hizo `figuras6.bin` y `solobici.bin`: los registros dicen que también eran 40.000 figuras, y se da por hecho que son las mismas. La lista de `solobici.bin` es solo la bicicleta. La de `figuras6.bin` es la de premio-7, con 80 números: quita la bicicleta y el coche de las cosas corrientes, y añade las 16 peores de `flojas_cosas.json`, siete veces la bicicleta, cuatro el dragón y tres el coche. La de premio-6 llevaba 87, según su registro, y no se guardó.

### 2. Practicar

```
T="--grupos 4000 --veces 16 --tokp 16000"
$P/lanza.sh g2 $ANTES 20 .003 .6 $T                                                             # premio-2
$P/lanza.sh g3 corre/g2.bin 75 .004 .6 $T --copia 5                                             # premio-3, parada a mano
$P/lanza.sh g4 corre/g2.bin 60 .0015 .6 $T --copia 5 --media .997 --meseta .35                  # premio-4
$P/lanza.sh g5 corre/g4.bin 60 .0015 .6 $T --copia 5 --media .997 --meseta .35                  # premio-5, parada a mano
```

La orden de premio-1 no quedó apuntada, ni cuál fue el fallo que la rompió. Su registro es el único de los nueve sin la cuenta del freno (`frenado`), pero eso no dice que el fallo estuviera ahí. Entre tanda y tanda se medía así:

```
Q=$P/../../../resultados/primer-intento/programas
python3 $P/../motor/exporta.py corre/g4.bin p-g4.js ; $Q/termina.sh g4 p-g4.js desarrollo
python3 $P/mide.py g4-desarrollo
python3 $P/flojas_cosas.py g4
```

### 3. La quinta tanda de valoraciones

Tras premio-4 fallaban las bicicletas, y el maestro no lo veía. Se valoraron 4.672 dibujos más, con muchas bicicletas, coches, dragones y las 40 cosas peores.

```
python3 $P/comienzos_de_valorar.py quinta ar5.json
node $P/dibuja.js p-g4.js g4 te-g4.json ar5.json 7000        # y lo mismo con g2 y con n3, que es la segunda red
```

Las notas, en `registros/premio/valoraciones/lab5.json.gz`; el encargo, en `registros/premio/encargo/valora-dibujos-5.js`. De esta tanda no quedaron los programas que añadieron los finales de las personas y juntaron las notas. Hacían lo que `hojas.py` y `junta_notas.py`. A todas las notas se les sumó lo que faltaba, unos 0,249, para que los dibujos de personas de cosas al azar tuvieran la misma media que en las cuatro tandas de antes: 1,682. Contado con lo guardado, coinciden.

### 4. El maestro, otra vez

```
python3 $P/mezcla.py $N/m4 $N/m4 0 m4        # m4.pt, para poder seguir desde él: aquí se guarda como .bin y .cab
python3 $N/maestro.py --de $ANTES --sigue m4.pt --lab lab_m5.json --ep 3 --lr 1e-4 --sal m5 ; python3 $N/saca_maestro.py m5            # maestro-5
python3 $N/maestro.py --de $ANTES --sigue m5.pt --lab lab_m6.json --ep 2 --lr 1.2e-4 --sal m6 --sem 1 ; python3 $N/saca_maestro.py m6   # maestro-6
python3 $P/mezcla.py $N/m4 m5 ; python3 $P/mezcla.py $N/m4 m6
python3 $P/mezcla.py $N/m4 m6 .5 mm ; python3 $N/saca_maestro.py mm       # mm: la que puso nota desde premio-6
python3 $P/repuntua.py saca sub.bin ; $E --de mm.bin --cabeza mm.cab --tren sub.bin --sal sub.f32
python3 $P/repuntua.py saca subb.bin 11 ; $E --de m6.bin --cabeza m6.cab --tren subb.bin --sal subb.f32
python3 $P/repuntua.py mete sub.f32 subb.f32
```

`--de` solo da el tamaño: con `--sigue`, los pesos son los del otro maestro. `lab_m5.json` y `lab_m6.json` mezclaban la quinta tanda con parte de las de antes; no quedó el programa que las juntó. El registro de maestro-5 dice que aprendió de 17.404 dibujos y el de maestro-6 da para unos 12.700.

### 5. Las bicicletas

```
export FIGURAS=figuras6.bin PUNTOS=puntos5.u8 NOTAS=notas5.u8 MAESTRO=mm
$P/lanza.sh g6 corre/g4.bin 60 .0015 .6 $T --copia 4 --media .997 --meseta .35 --guia 1 --maestro2 m6 --cosa2 11    # premio-6, parada a mano

S="--grupos 500 --veces 16 --tokp 16000 --copia 50 --media .99 --meseta .35 --guia 1 --cosa2 11 --pmas 1"
$P/entrena_maestro_bicis.sh m6 m7 lab-b1.json                                    # bicis-1
FIGURAS=solobici.bin $P/lanza.sh b1 corre/g4.bin 6 .0015 .85 $S --maestro2 m7     # solo-bicis-1
python3 $P/../motor/exporta.py corre/b1.bin p-b1.js ; $P/ronda_bicis.sh 2 b1
python3 $P/junta_bicis.py clave-b2.json respuestas.json lab-b2.json 3100000       # respuestas: lo que devuelve el encargo
$P/entrena_maestro_bicis.sh m7 m8 lab-b1.json lab-b2.json                        # bicis-2
FIGURAS=solobici.bin $P/lanza.sh b2 corre/b1.bin 6 .0015 .85 $S --maestro2 m8     # solo-bicis-2
```

`--maestro` pone nota a todo; `--maestro2` con `--cosa2 11`, solo a las bicicletas. Con `--guia 1`, uno de los 16 finales es el de la persona que empezó el dibujo, menos cuando se pide otra cosa. No entra en la media ni en la desviación de los otros 15, y solo se aprende de él si supera esa media. Con `--pmas 1`, los comienzos que no son figuras salen todos de la lista. Aun así, en las tandas de solo bicicletas dos de cada tres comienzos se practicaron como la bicicleta que eran; en los demás se pidió lo que a la red le parecían. Para mirar cómo iban:

```
node $P/uno16.js p-b1.js 11 x-b1.json ; python3 $P/nota_bicis.py m7 hoja.png x-b1.json
```

La primera ronda llevaba otra mezcla: 250 de la red de premio-6, 90 de la de premio-4, 70 de la segunda red y 102 de personas. El programa se cambió para la segunda y solo queda ese.

### 6. Las 256 cosas a la vez y la media

```
$P/lanza.sh g7 corre/b2.bin 55 .0015 .5 $T --copia 5 --media .997 --meseta .4 --guia 1 --maestro2 m8 --cosa2 11      # premio-7
python3 $P/media.py corre/g4.bin corre/g7.bin .75 corre/mg75.bin                  # la que se cerró: registros/tercera-red/pesos-completos.bin
```

## Qué salió de cada tanda

`nota` y `foto` son la media del primer grupo de finales de cada tanda y la del último, según los que dan el premio. El juez que examina no entra aquí. No se pueden comparar todas entre sí: cambian la mezcla de cosas y, desde premio-6, el maestro.

| tanda | desde | minutos | comienzos | finales suyos | nota | foto | qué pasó |
|---|---|---|---|---|---|---|---|
| premio-1 | la segunda red | 5,2 | 8.000 | 128.000 | 1,755 a 0,643 | 0,592 a 0,141 | un fallo del programa la rompió, no se apuntó cuál. Tirada |
| premio-2 | la segunda red | 20,6 | 36.000 | 576.000 | 1,778 a 2,157 | 0,603 a 0,741 | sigue |
| premio-3 | premio-2 | 13,5 | 24.000 | 384.000 | 2,163 a 2,183 | 0,744 a 0,733 | pasos demasiado grandes. Tirada |
| premio-4 | premio-2 | 60,1 | 88.000 | 1.408.000 | 2,178 a 2,478 | 0,744 a 0,811 | arregla los coches y los dragones; las bicicletas, no |
| premio-5 | premio-4 | 6,6 | 8.000 | 128.000 | 2,478 a 2,463 | 0,815 a 0,800 | el maestro no entendía de bicicletas. Tirada |
| premio-6 | premio-4 | 13,4 | 16.000 | 245.437 | 2,385 a 2,417 | 0,811 a 0,801 | encontró la caja vacía. Tirada |
| solo-bicis-1 | premio-4 | 6,0 | 6.000 | 92.043 | 1,640 a 2,731 | 0,815 a 0,841 | manillar y sillín, y a veces tres manillares |
| solo-bicis-2 | solo-bicis-1 | 6,3 | 6.500 | 99.685 | 2,228 a 2,842 | 0,851 a 0,881 | bicicletas enteras |
| premio-7 | solo-bicis-2 | 55,7 | 56.000 | 859.033 | 2,371 a 2,514 | 0,778 a 0,811 | las 256 cosas a la vez |

La tercera red es la media de los pesos de premio-7, tres cuartos, y premio-4, un cuarto. En las cinco tandas de las que sale hay 148,8 minutos, 192.500 comienzos y 3.034.761 finales suyos. En cuatro de ellas la última vuelta se hizo cuando se acababa el tiempo, y no enseñó nada: practicó de verdad con 180.000 comienzos y 2.837.762 finales. Contando las cuatro tiradas son 187,5 minutos. En esos minutos va todo: terminar los dibujos, ponerles nota y aprender. Con las 3 h 27 min que se entrenó la segunda red, 5 h 56 min. `pruebas/premio.test.mjs` lo vuelve a sumar de los registros.

Aparte están las redes que dan el premio: el juez de fotos, 22 minutos, y el maestro. De maestro-5 el registro dice 9,3 minutos. De maestro-6, bicis-1 y bicis-2 solo se guardaron las últimas líneas, sin tiempo; el cuaderno de la página les pone 4,3, 2,3 y 3,0.

## Los trucos

Practicar con premio es buscar lo que sube el premio, y eso no siempre es dibujar mejor.

- **La caja vacía.** En premio-6 las bicicletas empezaron a salir con una caja en medio, que no es ni manillar ni sillín, y el maestro les daba buena nota.
- **Los tres manillares.** Tapado el primero, en solo-bicis-1 algunas llevaban tres.

Los dos se taparon igual: se paró, se dieron a los revisores 512 bicicletas, unas cuantas con el truco dentro, y el maestro aprendió con esas notas antes de seguir. En el encargo ya se dice que una caja suelta no es un manillar. No consta que se buscaran otros trucos en las demás cosas. Uno que sí se ve en los registros: los 16 finales de cada comienzo se parecen cada vez más entre ellos (`distintos`, de 0,410 a 0,326). Nada en este premio pide variedad. Se le pidió en [la práctica siguiente](../variedad/LEEME.md).

## Qué no se puede repetir desde aquí

- **Los 20 millones de dibujos** no están en el repositorio. Se bajan con `fuente/datos/baja.sh`.
- **La misma red.** La semilla de cada tanda fue cualquiera y no quedó apuntada. Aunque se elija, con varios hilos no sale dos veces lo mismo. Sale una red parecida.
- **Las redes intermedias.** De las tandas solo se guardaron la 4 y la 7, y de los maestros nuevos, `mm` y `m8`; con el juez de fotos, 76 MB. Están fuera del repositorio. De las demás solo queda el registro.
- **Las notas de los revisores.** Son agentes de Claude, y pedidas otra vez saldrían otras. Por eso están guardadas.

## Qué se comprobó al traerlos

Los programas se han vuelto a escribir para que se lean, y los que eran copias con un número cambiado son ahora uno con argumentos. Se compararon con los que se usaron, con la misma entrada:

- **Byte a byte lo mismo**: `media.py`, `figuras.py`, `comienzos_de_valorar.py`, `dibuja.js`, `ronda_bicis.sh`, `junta_bicis.py`, `lab_bicis.py`, `repuntua.py`, `uno16.js`, `nota_bicis.py` y `mira.py`. En `repuntua.py`, con 102.669 dibujos y notas inventadas; en `junta_bicis.py`, con respuestas inventadas, porque las de verdad no se guardaron.
- **Las mismas cifras**: `mide.py`, con 32 comienzos; `flojas_cosas.py`, con uno de cada cosa; `mezcla.py`, con `m4` entera, que es la primera de las cinco mezclas que prueba; y `sirve_fotos.py`, al que preguntó un entrenador de mentira.
- **Los mismos pesos**: `juezb.py`, entrenado 40 pasos con cada uno.
- **El entrenador** (`../entrenador/premio.h` y lo que usa), con un banco pequeño, un solo hilo y un juez de fotos de mentira. En una tirada de dos pasos, los pesos y el registro salen byte a byte. En otra de 32, compilados los dos como siempre, son idénticos hasta el paso 16; en el 17 un redondeo cambia y desde ahí se separan. Si se compilan sin `-ffast-math`, que deja al compilador cambiar el orden de las sumas, salen iguales los 32. Sin premio hace lo mismo que el de antes. Además, `comprobar_genera.py` compara lo que calcula al dibujar punto a punto con lo que calcula al leer el dibujo entero, y con el motor de la página.
- **Del premio al mérito**: `pruebas/premio.test.mjs` inventa 48.000 finales, se los da a `premio.h` y rehace la cuenta aparte, con las reglas de [arriba](#el-premio) y con el final de la persona. No se separan ni en 0,00001. Se hizo después de entrenar.
- **Las derivadas del premio**, que también están escritas a mano. `comprobar_premio.py` las compara con las que saca PyTorch de la definición de PPO, con números de 32 bits: 785 dibujos, con el mérito y la temperatura sorteados, y 63.680 decisiones, de las que el freno para 24.651. Se separan un 8 % como mucho, y PyTorch con números de 16 bits, como los nuestros, un 16 %. Quitando a propósito el signo del mérito, la temperatura, el freno o su tope, el programa se entera. Lo que salió, en [`registros/premio/comprobar-premio.txt`](../../registros/premio/comprobar-premio.txt). Se hizo después de entrenar.
- **Con lo que se guardó**: `media.py` con premio-4 y premio-7 da `registros/tercera-red/pesos-completos.bin`. El segundo juez acierta el 81,24 % del examen, como dice su registro. Con `dibuja.js` y la segunda red salen iguales sus 1.422 dibujos de la quinta tanda. La nota de `m8` a las 189 bicicletas apartadas tiene una correlación de 0,741 con la de los revisores, la de su registro. Era de 0,430 con `m4`. Que `mm` es mitad `m4` y mitad maestro-6 también se ve: quitándole la parte de `m4`, lo que queda da 0,818 en la quinta tanda, y el registro de maestro-6 dice 0,817.

Lo que no se ha podido comprobar:

- **Una tanda entera**, ni de práctica ni de los maestros: hacen falta los 20 millones de dibujos y horas de un procesador con AMX. `lanza.sh` y `entrena_maestro_bicis.sh` solo se han leído.
- **Con las instrucciones de 16 bits de verdad** (AMX). Donde se comprobó no las hay: [`sin_amx.h`](../entrenador/sin_amx.h) las imita, con las mismas cuentas y el mismo redondeo, según el manual de Intel.
- **Los dibujos de premio-4 de las valoraciones.** Salen parecidos, no iguales: `exporta.py` redondea mejor si tiene un fichero que no se guardó, `calib.pt`.

No se trajo lo que era de andar por casa o no llegó a servir: `falso.py`, `frases.py`, `saca.js`, `saca_j.py` y `espera.sh`.
