# La práctica por no repetirse: programas y órdenes

Cómo se pasó, la madrugada del 25 de diciembre de 2026, de [la tercera red](../../registros/tercera-red/LEEME.md) a la de ahora, la cuarta. La tercera había practicado con premio y se la entendía muy bien, pero dibujaba siempre casi lo mismo: nada en su premio pedía otra cosa. A esta se le pidió también no repetirse. Tiene el mismo tamaño, 4.427.020 números en la página, y no se le enseñaron dibujos nuevos. Cuánto mejoró y qué empeoró, en [`resultados/variedad/`](../../../resultados/variedad/LEEME.md). Los registros, en [`dibujo/registros/variedad/`](../../registros/variedad/LEEME.md).

Es la misma receta de [la práctica con premio](../premio/LEEME.md), con los mismos comienzos, los mismos jueces y el mismo freno. Cambian dos cosas: el premio y el punto de partida.

## El premio

Al de antes, que mide la calidad, se le suma otro:

```
variedad = (a · en la foto + b · en los rasgos) · foto
```

- **en la foto**: lo que se aparta la foto de ese final de las de los otros 15 de su comienzo, de media. Es uno menos el coseno: 0, la misma foto; 1, nada en común.
- **en los rasgos**: lo mismo, con los 512 números en que se fija el segundo juez de fotos justo antes de decir qué es. A dos casas dibujadas en otro sitio de la hoja las separa la foto, y a dos casas de forma distinta, los rasgos.
- **foto**: la probabilidad que da ese juez a la cosa pedida. Un garabato distinto no cobra.
- **a** y **b** son `--pdist` y `--prasgo`. En las bicicletas, `--var2` multiplica este premio, y `--suave2`, el de la calidad.

El final de la persona que empezó el dibujo cobra por lo que se aparta de los de la red. Lo demás no cambia: el mérito sale de comparar cada final con la media de los suyos. Este premio no tiene derivada propia. Entra solo en el mérito, así que las derivadas del entrenador son las de antes.

El entrenador trae otras tres opciones de aquella noche. `--ref`, `--pref` y `--tref` cobran por alejarse de lo que haría otra red. En las cuatro tandas valen cero: lo dicen sus registros (`referencia 0.000`). `--mp` cambia cuánto se descarta de lo poco probable al dibujar, y los registros no dicen si se usó.

## Qué hay

| fichero | qué hace |
|---|---|
| `lanza.sh` | una tanda de práctica. Es `../premio/lanza.sh` con lo que aquí no cambió |
| `lista.js` | los comienzos de desarrollo, en un fichero para el entrenador |
| `tanda.sh` | 16 finales de cada uno de esos comienzos con una red, con sus notas |
| `finales.py`, `por_cosa.py`, `mira_finales.py` | leer lo que deja `tanda.sh`: cuánto varía y cuánto se le entiende, cosa a cosa, y una hoja para verlo |
| `suelta.py` | soltarle la mano a una red en los pesos, para ver si bastaba con eso |

De `../premio/` se usan `media.py`, la media de los pesos de dos redes, y `sirve_fotos.py`, el juez de fotos. Con la variable `FINALES`, este dice también las distancias en los rasgos. Los revisores que nombraron dibujos de variedad-3 antes de seguir están con la prueba: es la tanda «desarrollo» de `resultados/variedad/`.

## Los pasos

Desde la misma carpeta de trabajo de la práctica con premio, con todo lo que se dejó allí: los dibujos de aprender, sus marcas (`notas5.u8`, `puntos5.u8`), los maestros `mm` y `m8`, el juez `juezb.pt` y `figuras6.bin`.

**Las órdenes exactas no se guardaron.** Del guion de aquel día sí queda la parte fija, que está en `lanza.sh`. Los minutos se sacan de cómo baja el ritmo en cada registro, y `parte`, de cuántos dibujos de personas se vieron por paso, comparando con premio-4 y premio-7. No se sabe el ritmo (`--lr`), ni `--pdist`, `--prasgo` o la semilla. Aquí van como RITMO, A y B.

```
P=/ruta/al/repositorio/dibujo/fuente/premio ; V=$P/../variedad
SEGUNDA=$P/../../registros/segunda-red/pesos-completos.bin
TERCERA=$P/../../registros/tercera-red/pesos-completos.bin

$V/lanza.sh a1 $TERCERA 16 RITMO .5 --pdist A --prasgo B --temp .9                       # variedad-1, tirada

python3 $P/media.py $SEGUNDA $TERCERA .5 corre/mezcla-2.bin                              # mitad y mitad
$V/lanza.sh c1 corre/mezcla-2.bin 32 RITMO .6 --pdist A --prasgo B                       # variedad-2
python3 $P/media.py $SEGUNDA corre/c1.bin .75 corre/mezcla-3.bin                         # tres cuartos de variedad-2
$V/lanza.sh c2 corre/mezcla-3.bin 55 RITMO .6 --pdist A --prasgo B --var2 2              # variedad-3
python3 $P/media.py corre/c2.bin $TERCERA .35 corre/mezcla-4.bin                         # 65 partes de variedad-3 y 35 de la tercera
$V/lanza.sh c3 corre/mezcla-4.bin 32 RITMO .6 --pdist A --prasgo B                       # variedad-4: la que se cerró
```

`A` y `B` no fueron los mismos en las cuatro. Lo dice el cuaderno de la página («más premio por no repetirse» en variedad-4) y se puede calcular. Se repitió la primera vuelta de cada tanda, sin aprender nada, y se buscó el peso que da el premio que dice su registro. Si los dos pesaran lo mismo, valdrían 3,1 en variedad-1, 2,2 en variedad-2, 2,7 en variedad-3 y 4,1 en variedad-4, dos décimas arriba o abajo. Es una estimación, y no dice cuánto iba a cada uno. La cuenta está en [`registros/variedad/cuanto-pesaba.txt`](../../registros/variedad/cuanto-pesaba.txt).

Así que variedad-1, la que se tiró, no llevaba el mismo premio que las otras: pesaba más que en las dos que vinieron después.

De variedad-3 se sabe que en las bicicletas el premio por variar contaba el doble; en variedad-4 no consta.

Entre tanda y tanda se medía así, con los 1.024 comienzos de desarrollo de [`resultados/variedad/PROTOCOLO.md`](../../../resultados/variedad/PROTOCOLO.md):

```
gcc -O3 -march=native -shared -fPIC $P/../datos/respaldo/raster.c -o $P/../datos/respaldo/pinta.so -lm
node $V/lista.js desarrollo des.bin
$V/tanda.sh $TERCERA tercera.bin .62 ; $V/tanda.sh corre/c1.bin c1.bin .62
python3 $V/por_cosa.py tercera.bin c1.bin
python3 $V/mira_finales.py hoja.png c1.bin 11,23,154                  # bicicleta, coche y dragón
python3 $V/suelta.py $TERCERA 1 suelta.bin                            # la tercera, a temperatura 1 en la página
```

## Qué salió de cada tanda

`nota`, `foto` y `distintos` son la media del primer grupo de finales y la del último, según los que dan el premio. No es el juez que examina, ni son los comienzos de desarrollo.

| tanda | desde | minutos | comienzos | finales suyos | nota | foto | distintos | qué pasó |
|---|---|---|---|---|---|---|---|---|
| variedad-1 | la tercera, a temperatura 0,9 | 17,1 | 20.000 | 306.779 | 2,274 a 2,324 | 0,736 a 0,777 | 0,393 a 0,392 | variaba más y se la entendía menos. Tirada |
| variedad-2 | la segunda y la tercera, a medias | 32,0 | 32.000 | 490.926 | 2,118 a 2,305 | 0,719 a 0,797 | 0,373 a 0,379 | sigue |
| variedad-3 | tres cuartos de variedad-2 y uno de la segunda | 55,0 | 64.000 | 981.701 | 2,211 a 2,358 | 0,757 a 0,814 | 0,386 a 0,392 | sigue |
| variedad-4 | 65 partes de variedad-3 y 35 de la tercera | 32,0 | 36.000 | 552.265 | 2,423 a 2,401 | 0,823 a 0,824 | 0,363 a 0,397 | la de la página, tal cual |

En las tres que valen hay 119 minutos, 132.000 comienzos, 2.024.892 finales suyos y 1.070.200 dibujos de personas. Con las 5 h 56 min de la tercera red, 7 h 55 min. Los minutos van con todo: terminar los dibujos, ponerles nota y aprender. `pruebas/premio.test.mjs` lo vuelve a sumar de los registros.

- **La variedad la trajeron las mezclas.** En ninguna de las tres primeras tandas suben mucho los `distintos` mientras practica: 0,006 como mucho. Lo que la práctica devuelve es que se la entienda, sin perder lo que trajo la mezcla. En variedad-4, que partía más cerca de la tercera, sí suben: 0,034.
- **La última vuelta no se aprende entera.** Cada vuelta da para unos 330 pasos. En variedad-4 la última llegó a 83 pasos del final, así que solo se aprendió de una cuarta parte de esos finales; en variedad-2, de unas tres cuartas partes. En las cuentas van enteras.

Con los comienzos de desarrollo, a la temperatura de la página:

| red | variedad | juez de practicar | nota | variedad, bicicleta |
|---|---|---|---|---|
| la segunda | 0,466 | 0,571 | 1,718 | 0,50 |
| la tercera | 0,354 | 0,813 | 2,507 | 0,26 |
| la tercera, a temperatura 1 | 0,431 | 0,747 | 2,280 | 0,36 |
| variedad-1 | 0,409 | 0,783 | 2,375 | 0,29 |
| variedad-2 | 0,418 | 0,789 | 2,300 | 0,36 |
| variedad-3 | 0,425 | 0,818 | 2,369 | 0,48 |
| variedad-4 | 0,427 | 0,826 | 2,408 | 0,53 |

«Juez de practicar» es la probabilidad media que da el segundo juez a la cosa pedida. No es cuántos dibujos acierta. Es el mismo que da el premio: por eso no decide nada, y la prueba la pasa otro.

Soltarle la mano a la tercera daba la misma variedad sin entrenar nada, pero se la entendía bastante menos. Por eso se siguió.

## Qué no se puede repetir desde aquí

- **Las órdenes**: faltan el ritmo, los pesos del premio y las semillas, como se dice arriba.
- **Las redes de en medio.** variedad-1 no se guardó. variedad-2 y variedad-3 sí, fuera del repositorio: 17,7 MB cada una, sha256 `703c89a63be86b95…` y `d2c2f80dff8b3937…`. Sin ellas no se puede comprobar aquí de qué mezcla sale cada tanda.
- **Lo que tampoco se puede de la práctica con premio**: los 20 millones de dibujos no están, los maestros `mm` y `m8` y el juez `juezb.pt` tampoco, y con varios hilos no sale dos veces lo mismo.

## Qué se comprobó al traerlos

- **El entrenador.** El de la obra y el del repositorio, con la misma semilla y un solo hilo, en tandas de cuatro o cinco pasos: sin las opciones nuevas, con `--pdist`, `--prasgo`, `--suave2` y `--var2`, y con todas. Los pesos, las notas, las distancias, las fotos y el registro salen iguales, byte a byte, tanto compilado con `-ffast-math` como sin él. También los finales que se guardan con `--lista` y `--saca`. Para poder compararlos se tocó lo mismo en los dos: el reloj cuenta pasos y no minutos, y los lotes con que se examina son más cortos. En el de la obra, además, el sorteo de los comienzos sale de `--sem` y no de la hora.
- **El premio.** `pruebas/premio.test.mjs` lo calcula por su cuenta, en JavaScript, desde la definición de arriba, y compara el mérito de 400 comienzos con el que da `premio.h`: se separan menos de 0,00002.
- **Las derivadas.** No cambian, porque este premio no tiene. Con los pesos de la cuarta red se volvieron a comparar con PyTorch, y se separan de las de 32 bits un 7 % como mucho. En uno de los cuatro lotes el programa dice que no cuadra: los tres sesgos de la pluma se separan un 34 %, porque ahí casi se anulan. Con la tercera red pasan los cuatro. Lo que salió, en [`registros/variedad/comprobar-premio.txt`](../../registros/variedad/comprobar-premio.txt).
- **El juez de fotos.** `sirve_fotos.py` y el de la obra dan las mismas probabilidades y las mismas distancias con 4.096 fotos, byte a byte.
- **Los demás programas.** `lista.js`, `suelta.py` y `mira_finales.py` dejan los mismos ficheros que los de la obra, byte a byte, y `por_cosa.py`, las mismas cifras.
- **Las mezclas.** Los pesos de variedad-2, de variedad-3 y de la primera vuelta de las cuatro tandas cuadran con las mezclas que dice el cuaderno. Es un indicio: después de mezclar se siguió entrenando.
- **Lo que no se comprobó.** Una tanda entera: harían falta los 20 millones de dibujos y un procesador con AMX.
