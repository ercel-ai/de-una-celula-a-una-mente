# Órdenes del entrenamiento

Aviso: lo que sigue, hasta el apartado «La red de ahora», cuenta la primera versión. Sus programas, pesos y medidas están en `../version1/` (`hitos/` y `medidas_nuevas/`, también). La red de la página se explica al final.

Todo ocurrió el 23 de diciembre de 2026. Las horas son UTC. Las órdenes están copiadas del historial de la consola y se lanzan dentro de `motor/`, salvo que se diga otra cosa. Solo se ha quitado lo que no cambia el resultado: `nohup`, el `&` final, los filtros de errores y las esperas de menos de un segundo.

Máquina: cuatro núcleos, sin tarjeta gráfica (`lscpu.txt`). Compilador: Ubuntu clang 18.1.3. Con g++ no compila (`fallidos/entrena_r_con_gpp.txt`).

## Cómo leer las cifras

- **Tic**: una criatura viviendo 1/30 de segundo. El registro suma los de todas.
- Practican 1536 criaturas a la vez (`-lotes 96`, de 16 en 16). Cada iteración son 36 864 tics.
- 64,9 millones de tics son 25 días de vida **sumando las 1536 criaturas**. A cada una le tocan unos 23 minutos y medio.
- Columnas del registro: iteración, millones de tics, miles de tics por segundo, `patas N` (qué parte de la velocidad pedida alcanzan las de N patas, 1 es toda), `suelta` (metros por segundo a los que una pata suelta va hacia su meta), `alt` (altura del cuerpo), `dif` (dificultad de 0 a 1), `min` (minutos de reloj de esa fase).

## Cadena que lleva a la página

Cada fase parte de los pesos de la anterior. Se paraban a mano (las órdenes `kill` y `pkill`); por eso el tope `-tics` casi nunca se alcanza. El fichero que se usa después es el último guardado (`_ult.bin`, uno cada 20 iteraciones).

### f, desde cero

```
clang++ -O3 -march=native -ffast-math -std=c++20 -pthread entrena.cpp -o entrena2
./entrena2 -h 4 -lotes 96 -tics 4e8 -mb 16 -ent .004 -ep 2 -lsm -1.4 -suave .03 -kl .016 -lrmax .006 -cur 6e7 -cur0 5e6 -o run/f > run/f.log 2>&1
pkill -x entrena2
```

### g

```
clang++ -O3 -march=native -ffast-math -std=c++20 -pthread -Wno-deprecated-enum-float-conversion entrena.cpp -o entrena4
cp run/f_ult.bin run/g_ini.bin; for x in run/f_[0-9]*.bin; do cp $x ${x/f_/g_}; done
./entrena4 -h 4 -lotes 96 -tics 6e8 -mb 16 -ent .004 -ep 2 -lsm -1.4 -suave .03 -kl .016 -lrmax .006 -lr .003 -cur 5e7 -cur0 7e6 -i run/g_ini.bin -o run/g > run/g.log 2>&1
pkill -x entrena4
```

### h

```
clang++ -O3 -march=native -ffast-math -std=c++20 -pthread -Wno-deprecated-enum-float-conversion entrena.cpp -o entrena5
cp run/g_ult.bin run/h_ini.bin; for x in run/g_[0-9]*.bin; do cp $x ${x/g_/h_}; done
./entrena5 -h 4 -lotes 96 -tics 6e8 -mb 16 -ent .004 -ep 2 -lsm -1.4 -suave .03 -kl .016 -lrmax .006 -lr .003 -cur 5e7 -cur0 7e6 -i run/h_ini.bin -o run/h > run/h.log 2>&1
cp run/h_ult.bin run/maestra_anda.bin
```

Se dejó en pausa a las 16:10:13 y se cerró a las 16:11:58 con `kill` y su número de proceso. k2 se cerró igual.

### k, de donde sale k_fase1

```
clang++ -O3 -march=native -ffast-math -std=c++20 -pthread -DSUELTAS=.33f -Wno-deprecated-enum-float-conversion entrena.cpp -o entrena8
for f in run/h_000*.bin; do cp $f ${f/h_/k_}; done
./entrena8 -h 4 -lotes 96 -tics 6e8 -mb 16 -ent .004 -ep 2 -lsm -1.2 -suave .02 -kl .016 -lrmax .005 -lr .003 -ps 1.6 -cur 6e7 -cur0 7e6 -i run/maestra_anda.bin -o run/k > run/k.log 2>&1
kill $(pgrep -x entrena8)
cp run/k_ult.bin run/k_fase1.bin
```

### k2, de donde sale k_fase2 (la base de la página)

```
clang++ -O3 -march=native -ffast-math -std=c++20 -pthread -DSUELTAS=.22f -DTOPE_SUELTA=.35f -Wno-deprecated-enum-float-conversion entrena.cpp -o entrena9
./entrena9 -h 4 -lotes 96 -tics 6e8 -mb 16 -ent .001 -ep 2 -lsm -1.9 -suave .05 -kl .014 -lrmax .004 -lr .002 -ps 1.3 -cur 5e7 -cur0 7e6 -i run/k_fase1.bin -o run/k > run/k2.log 2>&1
cp run/k_ult.bin run/k_fase2.bin
```

### r, rodillas cruzadas, de donde sale r_fase1

```
clang++ -O3 -march=native -ffast-math -std=c++20 -DW=16 -DROD0=-1.f -Wno-everything entrena.cpp -o entrena_r2 -lpthread
./entrena_r2 -h 4 -lotes 96 -tics 6e8 -mb 16 -ent .001 -ep 2 -ls -.8 -lsm -1.3 -suave .05 -kl .016 -lrmax .004 -lr .003 -ps 1.2 -cur 1.4e7 -cur0 6.49e7 -cable 1e12 -guarda 1e6 -i run/k_fase2.bin -o run/r > run/r.log 2>&1
pkill -x entrena_r2
cp run/r_ult.bin run/r_fase1.bin
```

### s1, s2, s3 y s4

Se lanzaron seguidas con `bash etapas.sh`, que hace esto:

```
./entrena_r2 -h 4 -lotes 96 -tics 8.2e7 -mb 16 -ent .0008 -ep 2 -lsm -1.3 -suave .05 -kl .014 -lrmax .003 -lr .0015 -ps 1.2 -cur 1e9 -cur0 -4.28e8 -cable 1e12 -guarda 1e8 -i run/r_fase1.bin -o run/s1 > run/s1.log 2>&1
./entrena_r2 -h 4 -lotes 96 -tics 8.9e7 -mb 16 -ent .0008 -ep 2 -lsm -1.55 -suave .05 -kl .014 -lrmax .003 -lr .0015 -ps 1.2 -cur 1e9 -cur0 -4.28e8 -cable 1e12 -guarda 1e8 -i run/s1_ult.bin -o run/s2 > run/s2.log 2>&1
./entrena_r2 -h 4 -lotes 96 -tics 9.6e7 -mb 16 -ent .0008 -ep 2 -lsm -1.8 -suave .05 -kl .014 -lrmax .0025 -lr .0015 -ps 1.2 -cur 1e9 -cur0 -4.28e8 -cable 1e12 -guarda 1e8 -i run/s2_ult.bin -o run/s3 > run/s3.log 2>&1
./entrena_r2 -h 4 -lotes 96 -tics 1.04e8 -mb 16 -ent .0008 -ep 2 -lsm -2.0 -suave .05 -kl .014 -lrmax .002 -lr .0015 -ps 1.2 -cur 1e9 -cur0 -4.28e8 -cable 1e12 -guarda 1e8 -i run/s3_ult.bin -o run/s4 > run/s4.log 2>&1
```

s1, s2 y s3 llegaron a su tope. s4 se cortó a los 12 segundos y no se usa.

## Tics y tiempo de cada fase

Los tics están leídos dentro de cada fichero de pesos. Los minutos son los de la última línea de cada registro.

| fase | empieza en | acaba en | minutos | horas |
|---|---|---|---|---|
| f | 0 | 8 110 080 | 5,7 | 15:57 a 16:03 |
| g | 8 110 080 | 16 957 440 | 4,3 | 16:03 a 16:08 |
| h | 16 957 440 | 20 643 840 | 2,0 | 16:08 a 16:10 |
| k (k_fase1) | 20 643 840 | 36 864 000 | 6,0 | 16:15 a 16:21 |
| k2 (k_fase2) | 36 864 000 | 64 880 640 | 14,2 | 16:21 a 16:36 |
| **hasta la base** | 0 | **64 880 640** | **32,2** | |
| r (r_fase1) | 64 880 640 | 72 253 440 | 2,7 | 16:41 a 16:44 |
| s1 | 72 253 440 | 81 838 080 | 3,9 | 16:45 a 16:49 |
| s2 | 81 838 080 | 88 473 600 | 3,6 | 16:49 a 16:53 |
| s3 | 88 473 600 | 95 846 400 | 3,3 | 16:53 a 16:56 |
| **rodillas cruzadas** | 64 880 640 | **95 846 400** | **13,5** | |
| s4 | 95 846 400 | 96 583 680 | 0,2 | 16:56, no se usa |

- La base son 25,0 días de vida sumada. Las rodillas cruzadas añaden 30 965 760 tics, 11,95 días.
- k2 incluye unos dos minutos y medio en pausa, mientras corrían las pruebas ra, rb y vivo.
- Los 32,2 minutos no cuentan las pruebas descartadas. De la primera orden a la base pasaron 46 minutos de reloj, de 15:50 a 16:36.
- s1, s2 y s3 guardaron además un `_fin.bin` al llegar al tope (82 022 400, 89 026 560 y 96 030 720 tics). La fase siguiente partía de `_ult.bin`, no de ese.

## Pesos que lleva la página

Última exportación, a las 17:20:28:

```
node ../cuerpo/exporta.mjs run/k ../cuerpo/red.js 14 k_fase2.bin r_00065101824,r_00065470464,r_00066207744,r_00067608576,r_fase1,s1_00074280960,s1_00078999552,s2_ult,s3_ult
```

- **Base**: `k_fase2.bin`, 64 880 640 tics. Delante van 13 momentos anteriores: `k_` con 36864, 147456, 258048, 442368, 700416, 1105920, 2211840, 3465216, 5455872, 10137600, 15851520, 32256000 y 57618432 tics. Los once primeros son copias de los que guardaron f y g.
- **Rodillas cruzadas**: `s3_ult.bin`, 95 846 400 tics, precedido de los otros ocho de la orden. s3 anda con un ruido de 0,165.
- Comprobado: los 14 y los 9 que hay en `fuentes/red.js` y en `cuerpo.js` son los de esos ficheros, redondeados a 16 bits. Viajan 8690 números de los 10 805 que se entrenan; el resto es el evaluador, que solo hace falta para aprender.

## Opciones

- `-h` hilos; `-lotes` grupos de 16 criaturas; `-tics` tope; `-i` pesos de partida; `-o` nombre de salida.
- `-mb` en cuántos puñados se parte cada tanda; `-ep` pasadas por tanda; `-kl` cuánto puede cambiar en cada una; `-lr` y `-lrmax` tamaño del paso, inicial y máximo.
- `-ls` ruido al empezar y `-lsm` ruido mínimo, los dos en logaritmo; `-ent` cuánto se premia seguir probando; `-suave` castigo a los gestos bruscos.
- `-ps` peso de las patas sueltas frente al resto.
- `-cur0` tic en el que empieza a subir la dificultad y `-cur` cuántos tarda en llegar al máximo; `-cable` tic en el que empiezan a cruzarse cables al azar (con 1e12, nunca).
- `-guarda` cada cuánto guarda un momento, con huecos cada vez mayores; sin ella, cada vez que los tics crecen un 25 %.
- `-DSUELTAS` parte de los mundos en los que solo hay patas sueltas; `-DTOPE_SUELTA` velocidad máxima que se les pide; `-DROD0=-1.f` todas las rodillas cruzadas; `-DW=16` criaturas por grupo.

## Las fuentes cambiaron por el camino

`mundo.h` y `entrena.cpp` se fueron editando entre fases. Los que hay en `entrenamiento/` son los de la fase r en adelante. **Con ellos no se repite la base**: tienen rodillas por pata, cables y dos entradas que k_fase2 no tuvo al entrenar.

En `fuentes_por_binario/` están los dos ficheros tal como eran para cada programa, reconstruidos con las ediciones del historial. Al compilarlos con las órdenes de aquí salen los mismos 14 programas, byte a byte. `cuerpo.h` y `vec.h` no cambiaron, y `red.h` hace las mismas cuentas: valen los de `entrenamiento/`.

| programa | se usó en | opciones de compilación (además de `-O3 -march=native -ffast-math -std=c++20`) | qué cambia respecto al anterior |
|---|---|---|---|
| entrena | a, b, c, d | `-pthread` | |
| entrena2 | e, f | `-pthread` | opción `-lrmax` |
| entrena3 | g, 20 segundos | `-pthread` | pata suelta: se le pide menos velocidad y pasarse no resta; patas que se rompen desde el principio |
| entrena4 | g | `-pthread` | más premio por ir derecho, más castigo por apoyar las rodillas y alejarse de la postura |
| entrena5 | h | `-pthread` | un 16 % de los mundos solo con patas sueltas |
| solo1 | x | `-pthread -DSUELTAS=1.f` | premio propio para la pata suelta y castigos rebajados |
| entrena6 | i | `-pthread -DSUELTAS=.4f` | solo la opción |
| entrena7 | j | `-pthread -DSUELTAS=.33f` | solo la opción |
| entrena8 | k | `-pthread -DSUELTAS=.33f` | la ventaja se normaliza por separado para andar y para la pata suelta; opción `-ps` |
| entrena9 | k2 | `-pthread -DSUELTAS=.22f -DTOPE_SUELTA=.35f` | solo las opciones |
| rod1 | ra, rb | `-pthread -DSUELTAS=0.f -DROD0=-1.f`, desde `e10.cpp` | rodillas que se pueden cruzar |
| entrena10 | m | `-pthread -DSUELTAS=.18f -DTOPE_SUELTA=.35f` | cables por pata y dos entradas nuevas: lo que pidió contra lo que pasó |
| entrena_r | r, primer intento | `-DW=16 -DROD0=-1.f -Wno-everything`, y `-lpthread` al final | opción `-guarda` |
| entrena_r2 | r, r2, s1 a s4 | igual que entrena_r | guarda también al empezar |

De entrena3 a entrena10, solo1 y rod1 llevan además `-Wno-deprecated-enum-float-conversion`, que solo calla un aviso.

- **`e10.cpp`**: el `entrena.cpp` de k y k2, pero escribe en el registro cada 10 iteraciones en vez de cada 20. Se hizo para las pruebas cortas ra y rb.
- El motor de la página (`cuerpo.wasm`) se compila con `compila.sh`. El publicado, con el que se hicieron las medidas desde esa hora, es de las 16:36:10. Comprobado: compilando `entrenamiento/` sale el mismo fichero que lleva `fuentes/motor.js`, byte a byte. Las medidas anteriores usaron versiones previas que no se conservan.

Repetir las órdenes no dará los mismos pesos byte a byte: con cuatro hilos cambia el orden de las sumas, y las fases se cortaron a mano. Esto último está leído en el código, no probado.

## Medidas

En `medidas/`. Los `.txt` cuya primera línea empieza por «orden:» salen del historial. Los demás son el fichero original, y se hicieron así, desde la carpeta que contiene `motor/` y `cuerpo/`:

| fichero | hora | orden | resultado |
|---|---|---|---|
| arma.txt | 17:04:03 | `(for k in 0 6 12 18; do node arma.mjs $k 6 & done; wait) \| sed 's/ \| dist.*;/ ;/' \| sort -n \| tee arma.txt` | 24 de 24 enteras; mediana 9,2 s, máximo 13,2 |
| arma95.txt | 17:18:45 | `timeout 100 node arma.mjs 0 6 .95 > arma95.txt` | 6 de 6 |
| arma7.txt | 17:18:45 | `timeout 100 node arma.mjs 6 6 .7 > arma7.txt` | 6 de 6 |
| a1.txt | 17:20:11 | `timeout 100 node arma.mjs 20 9 .95 > a1.txt` | 9 de 9 |
| a2.txt | 17:20:11 | `timeout 100 node arma.mjs 40 9 .95 > a2.txt` | 9 de 9 |

Las que sostienen las cifras de la página:

| qué | resultado | fichero |
|---|---|---|
| 5 patas | 0,90 m/s | medidas_final_k_fase2_s3.txt |
| tras arrancar una | 0,73 los dos primeros segundos y 0,64 del 2 al 10; 9 de 48 casi se paran | rotas_k_fase2.txt |
| tras arrancar dos | 0,70 y después 0,44; 13 de 48 casi se paran | rotas_k_fase2.txt |
| sin mensajes | 0,10 | medidas_final_k_fase2_s3.txt |
| rodillas cruzadas, sin aprender | 0,08 | medidas_final_k_fase2_s3.txt |
| rodillas cruzadas, aprendido | 0,91 con ruido de 0,165; 0,48 sin él | medidas_final_k_fase2_s3.txt |
| la pata suelta vuelve | 24 de 24, mediana 5,5 s | vuelta_k_fase2_24de24.txt |

Se pide 1 metro por segundo en suelo llano y se hace la media de 48 cuerpos. Una revisión aparte repitió las principales y salieron las mismas cifras (`revision_medidas_rotas.txt`).

Lo que conviene decir al lado:

- **Sin mensajes** quiere decir cortarlos de golpe a una red que aprendió con ellos. Las que sí se entrenaron sin mensajes están en `ensayos/`.
- **Rodillas cruzadas sin ruido** depende de las patas: 0,64 con cuatro, 0,48 con cinco y 0,00 con seis.
- **24 de 24** es con el cuerpo quieto o yendo a su encuentro. Si el cuerpo se va tras una luz lejana, vuelven 11 de 24 (`revision_pata_suelta.txt`). Hay además cinco segundos de espera obligada y un imán que engancha la pata cuando llega cerca.
- **Volver a montarse** usa un empujón de la página a la pata que se atasca. Sin él también volvieron 24 de 24, pero la más lenta tardó 20 segundos en vez de 11,9 (`revision_desmontar.txt`).
- **`ella_*.txt`** es la protagonista de la página al cruzarle las rodillas. En la primera, 4 de 18 acababan casi paradas. Después se añadió un empujón a la que se queda atascada, y se ajustó en las dos siguientes.

`arma.mjs`, `vuelta.mjs` y `ella.mjs` miden el código de la página (`cuerpo/obrero.js`) además de los pesos, y se fueron retocando: aquí está su última versión. Las rutas absolutas de los guiones se han cambiado por relativas; es lo único tocado. `tabla.py` escribe los textos de la tabla de la página, no mide nada.

## Lo que no funcionó

En `fallidos/`. Ahí están también sus `.log`.

| prueba | qué se probó | qué salió | qué se hizo en su lugar |
|---|---|---|---|
| p0 | primer arranque | falló al empezar (violación de segmento); arreglado, 1,5 minutos de prueba | a y b |
| a, b, c, d | ajustes con 1024 criaturas, desde cero, a pares | con 5 patas, entre 0,15 y 0,26 de lo pedido | e |
| e | mejores ajustes, 1024 criaturas | 0,54 a los 7,9 millones de tics, compartiendo máquina con f | f, igual pero con 1536 criaturas |
| g con entrena3 | cambiar solo el premio de la pata suelta | se paró a los 20 segundos; su registro no se conserva | g con entrena4 |
| x, i, j (y h) | que la pata suelta aprenda con la ventaja normalizada junto con el resto | la suelta se queda en 0,006 m/s en h y en 0,011 en j. En x, solo con patas sueltas, llega a 0,042 y el andar con 5 patas cae de 0,70 a 0,20. En i, que sigue desde x, sube a 0,166 y el andar se queda en 0,27 | normalizar por separado (k): 0,334 sin perder el andar |
| vuelta_iman_corto | lanzar la pata más lejos con un imán de 0,17 m | vuelven 10 de 12 y 5 de 12 | imán de 0,24 m y se engancha por más puntos: 12 de 12 y 12 de 12 |
| ra, rb | reaprender rápido con las rodillas cruzadas, 40 segundos | de 0,31 a 0,58 y de 0,30 a 0,46 con 5 patas | aprender en vivo en el navegador |
| vivo | aprender en vivo en el navegador (`vivo.h`, `vivo.mjs`) | de 0,70 baja a entre 0,17 y 0,27, y no remonta en 35 a 60 segundos; dos de las tres pruebas las cortó el tope de tiempo | grabar el entrenamiento (r, s1 a s3) y reproducirlo en la página |
| m | cruzar cables al azar dentro del entrenamiento normal | estropea el andar normal: con 5 patas baja de 0,69 a entre 0,40 y 0,49 de lo pedido (`m.log`, `cable_m.txt`) | pesos aparte, con todas las rodillas cruzadas |
| entrena_r con g++ | compilar con g++ | no compila | clang |
| r, primer intento | dificultad máxima y poco ruido desde el principio | con 5 patas, de 0,25 a 0,32 en 1,4 minutos | r: más ruido y dificultad que sube poco a poco, 0,58 en 2,7 minutos |
| r2 | bajar el ruido de golpe | de 0,58 cae a entre 0,40 y 0,43 | bajarlo por etapas (s1 a s3) |
| s4 | seguir bajando el ruido | cortada a las 20 iteraciones, sin resultado | la página se queda con s3 |
| arma, tres primeras | desmontarla entera | 11 de 12, 22 de 24 y 14 de 15 se montan a tiempo | empujón a la pata atascada: 24 de 24 |

La comparación de j con k no es limpia: j se paró a los 25,1 millones de tics, cuando k iba aún por 0,019, y entre las dos cambiaron también `-suave`, `-lr`, `-lrmax` y `-ps`.

Órdenes de las que no están en el texto de sus ficheros:

```
./entrena -h 2 -lotes 64 -tics 3e7 -ent .006 -o run/a > run/a.log
./entrena -h 2 -lotes 64 -tics 3e7 -ent .006 -ep 2 -lsm -1.2 -suave .3 -o run/b > run/b.log
./entrena -h 2 -lotes 64 -tics 4e7 -mb 16 -ent .005 -ep 2 -lsm -1.4 -o run/c > run/c.log
./entrena -h 2 -lotes 64 -tics 4e7 -mb 16 -ent .005 -ep 3 -lsm -1.4 -suave .03 -o run/d > run/d.log
./entrena2 -h 2 -lotes 64 -tics 4e7 -mb 16 -ent .004 -ep 2 -lsm -1.4 -suave .03 -kl .016 -lrmax .008 -o run/e > run/e.log
cp run/h_ult.bin run/x_ini.bin
timeout 80 ./solo1 -h 4 -lotes 96 -tics 6e8 -mb 16 -ent .004 -ep 2 -lsm -1.0 -suave .01 -kl .016 -lrmax .006 -lr .003 -cur 5e7 -cur0 7e6 -i run/x_ini.bin -o run/x > run/x.log
cp run/x_ult.bin run/i_ini.bin
./entrena6 -h 4 -lotes 96 -tics 6e8 -mb 16 -ent .004 -ep 2 -lsm -1.2 -suave .02 -kl .016 -lrmax .006 -lr .003 -cur 6e7 -cur0 7e6 -i run/i_ini.bin -o run/i > run/i.log
./entrena7 -h 4 -lotes 96 -tics 6e8 -mb 16 -ent .004 -ep 2 -lsm -1.2 -suave .025 -kl .016 -lrmax .004 -lr .002 -cur 6e7 -cur0 7e6 -i run/maestra_anda.bin -o run/j > run/j.log
cp run/k_ult.bin run/rod_ini.bin
timeout 40 ./rod1 -h 2 -lotes 62 -tics 6e8 -mb 4 -ent .001 -ep 1 -lsm -1.6 -suave .03 -kl .02 -lrmax .008 -lr .004 -cur 1e12 -cur0 0 -i run/rod_ini.bin -o run/ra > run/ra.log
timeout 40 ./rod1 -h 2 -lotes 62 -tics 6e8 -mb 8 -ent .001 -ep 1 -lsm -1.4 -suave .03 -kl .02 -lrmax .008 -lr .005 -cur 1e12 -cur0 0 -i run/rod_ini.bin -o run/rb > run/rb.log
./entrena10 -h 4 -lotes 96 -tics 6e8 -mb 16 -ent .001 -ep 2 -lsm -1.75 -suave .05 -kl .016 -lrmax .004 -lr .002 -ps 1.2 -cur 1e6 -cur0 0 -cable 6.0e7 -i run/k_fase2.bin -o run/m > run/m.log
./entrena_r2 -h 4 -lotes 96 -tics 6e8 -mb 16 -ent .0005 -ep 2 -lsm -2.0 -suave .05 -kl .016 -lrmax .004 -lr .003 -ps 1.2 -cur 1.4e7 -cur0 6.49e7 -cable 1e12 -guarda 1.2e7 -i run/r_fase1.bin -o run/r > run/r2.log
```

## Lo que no se conserva

- El registro de p0 y el de los 20 segundos de g con entrena3. De p0 queda su salida en el historial.
- El registro del primer intento de r: lo sobrescribió el segundo. Quedan sus líneas recortadas.
- El final de varias salidas de `cable.mjs`, `levanta.mjs` y `vuelta.mjs`: se grabaron ya recortadas.
- Las salidas completas de las tres primeras pruebas de `arma.mjs` que pasaron por `sed`: les faltan las distancias intermedias, igual que a `arma.txt`.
- El programa `entrena` de p0: se volvió a compilar encima.
- El `cuerpo.wasm` de las medidas anteriores a las 16:36:10.
- Por qué se eligió cada ajuste: el historial guarda las órdenes, no las razones. Aquí solo se cuenta qué cambió y qué salió.


## Añadido a las 18:50 (hora universal)

- `red.h` se reescribió a las 18:29 para poder enseñarlo en la página: líneas cortas y dos funciones separadas (`escucha`, lo que oye una pieza, y `piensa`, lo que decide). Hace las mismas cuentas: `sin.mjs` da la misma salida, línea a línea, con el motor de antes y con el de ahora. El de entonces no se conserva.
- `entrena.cpp` tiene dos opciones nuevas para los ensayos: `-nervio 0` (entrena sin mensajes entre piezas) y `-junta 1` (puntúa a las patas sueltas junto a las demás).
- `medidas_nuevas/`: salida completa de `datos.mjs`, `arma.mjs`, `vuelta.mjs`, `controles/ajeno.sh` y `cuentas/cuenta.sh`. De ahí salen todas las cifras de `datos.js` y del panel. Los cuerpos se sortean con semillas fijas dentro de los márgenes con los que practicó la red; están escritos en `datos.mjs`.
- `ensayos/`: cuadernos de las redes entrenadas desde cero para comparar. Orden común en `orden.txt`; programa: `clang++ -O3 -march=native -ffast-math -std=c++20 -pthread -DSUELTAS=.33f -DTOPE_SUELTA=.35f entrena.cpp -o entrena_n`. `con`: con todo. `sin`: `-nervio 0`. `junta`: `-junta 1`. Un 2 al final es otra semilla. L y M son los tramos largos de `largo.sh`.
- Resultado que no esperábamos: desde cero y con el mismo tiempo, la red sin mensajes no anda peor en llano, y la que puntúa a todas juntas también aprende a mover las patas sueltas.
- `hitos/`: los pesos de cada momento guardado de los que salen las curvas.

## Añadido a las 19:25 (hora universal)

- `medidas_nuevas/montaje/`: cuánto tarda en rehacerse, medido con `montaje.mjs` andando tras una luz que pasea, con y sin las ayudas del programa. Sustituye a `d_arma*.txt` y `d_vuelta*.txt`: en aquellas pruebas el cuerpo estaba casi siempre parado, los empujones no estaban puestos en las de la pata y una de las de control se lanzó con más fuerza. Los ficheros viejos se quedan para que conste, pero sus cifras no valen.
- Las pruebas de cuestas al azar se repitieron: antes, los cuerpos empezaban a una altura que no era la de su suelo.
- Los grados de mensajes y el corte en marcha se repitieron con 192 cuerpos sorteados (antes, 48 copias del mismo).
- `d_ensayos_l.json`: las dos redes entrenadas desde cero hasta 64,9 millones de decisiones, con mensajes (`conM`) y sin ellos (`sinM`). La que nunca tuvo mensajes anda casi igual en llano y aguanta mejor perder una pata.

## La red de ahora (desde las 20:10, hora universal)

La red de la página ya no es la de arriba. La anterior, con sus programas, sus pesos y sus medidas, está entera en `version1/`.

**Por qué se cambió.** Al comparar dos redes entrenadas desde cero, una con mensajes entre piezas y otra sin ellos, la que nunca se habló andaba igual. A cada pieza se le decía hacia dónde ir, así que hablarse sobraba. En la nueva, el rumbo solo lo sabe el centro (y, en una pata suelta, su primer tramo). Las demás tienen que enterarse por los mensajes.

**Cómo se entrenó.** Todas las órdenes, seguidas, en `entrena_todo.sh`. Los nombres de los pesos que se usaron aquí:

| Tramo | Decisiones | Pesos | Cuaderno | Qué cambia |
|---|---|---|---|---|
| 1 | 0 a 64,9 M | `ensayos/run/sin`, `sinL`, `sinM` | `registros/ensayos/` | a cada pieza se le dice el rumbo, sin mensajes |
| 2 | 64,9 a 72,9 M | `centro/run2/hab2` | `registros/centro/hab2.log` | el rumbo, solo al centro; imita a la red del tramo 1 |
| 2 | 72,9 a 86 M | `centro/run2/pru` | `registros/centro/pru.log` | lo mismo, corrigiéndose a pasos más cortos |
| 2 | 86 a 96 M | `centro/run2/fin` | `registros/centro/fin.log` | menos azar en los gestos. Es la red de la página |
| 3 | 96 a 137 M | `centro/run2/cz`, `cz1`, `cz2`, `cz3`, `cz4` | `registros/centro/cz*.log` | rodillas cruzadas |

`hab2` se lanzó hasta 85 M, pero al acabar de imitar empezó a olvidar (de 0,71 a 0,49 en el cuaderno). Se volvió al punto de 72,9 M y de ahí sale `pru`. Lo de después de ese punto está descartado y sigue en el cuaderno.

**Lo que se probó y no valió**, en `registros/centro/`: `desde_cero_con.log`, sin decirle el rumbo a las patas desde el primer día (a los 5 millones de decisiones no se movía); `con.log`, quitárselo de golpe sin imitar (cayó a 0,11); `hab.log`, imitar con un fallo nuestro (a las patas sueltas no se les daba el rumbo ni en su primer tramo); `cs.log`, practicar con las rodillas cruzadas sin subirle el azar (a los 12 millones de decisiones se quedó en 0,32 metros por segundo, por debajo de donde empezó).

`registros/centro/lanza.sh` y `sigue2.sh` son los guiones de aquel día, tal como se lanzaron. Para repetirlo, `entrena_todo.sh`.

**Con qué se compara.** `calla`: el tramo 2 hasta 72,9 M, sin poder hablarse. `sola`: el mismo tramo, hablándose, sin imitar. Las dos salen de `sinM` y se miden contra `hab2` en 72,9 M (`centro/primera.sh`).

**Cómo se mide.** `mide_todo.sh` repite todas las medidas y vuelve a escribir `tabla.json`, `red.js` y `datos.js`. Las cifras de la página salen de `registros/medidas_nuevas/`. Se mide con el azar en los gestos con el que acabó de practicar (0,15), que es el que lleva la página; sin nada de azar va más despacio y está medido aparte (`sorteados_seco`).

**Compilar.** `compila.sh` da el mismo `cuerpo.wasm`, byte a byte, que lleva dentro `../fuentes/motor.js`.
