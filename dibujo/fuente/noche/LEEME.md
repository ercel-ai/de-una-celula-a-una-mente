# La noche del 23 al 24: programas y órdenes

Cómo se pasó de la primera red a la segunda, la que después practicó con premio ([`../premio/`](../premio/LEEME.md)), y también por no repetirse ([`../variedad/`](../variedad/LEEME.md)), hasta ser la de ahora. Las rutas son las de la máquina donde se hizo (`trabajo/mejora`, con el entrenador en `../cpp2` y los puntos guardados en `../corre`). `mejora` es esta carpeta; `datosweb` y `datosweb2`, `fuente/datos/respaldo` (`datosweb` llevaba el motor de la primera red: ahora hay que dárselo con `MOTOR=`, o dibuja mal sin avisar); `motor2`, `fuente/motor`; `motor_ok`, el motor de la primera red (el de `registros/primera-red/motor.js`); `ab`, donde se guardaban los comienzos y los finales de las comparaciones. Los registros, con la hora de cada entrenamiento, en `registros/noche/entrenamiento/`.

Aquella noche el entrenador tomaba su semilla del reloj, así que repetirlo da una red parecida, no la misma. Ahora la semilla es siempre 0 si no se pide otra: en la segunda y la tercera etapa conviene cambiarla (`--sem 2`, `--sem 3`) para no volver a ver los mismos dibujos. Las semillas de los comienzos y de las hojas son fijas y van en cada orden.

## 1. Valorar

```
python3 arranques.py ar1.json 1 3400 1300 300      # salida, semilla, cuántos de cada tipo
MOTOR=<repositorio>/dibujo/registros/primera-red/motor.js node termina.js ar1.json te$k.json pesos-primera.js 4 $k 4        # k de 0 a 3, a la vez
python3 hojas.py hojas1 11 ar1.json te0.json te1.json te2.json te3.json   # 11: semilla del reparto
python3 junta_notas.py votos.jsonl hojas1 lab1.json
python3 arranques.py ar2.json 2 4900 560 260 ; MOTOR=<repositorio>/dibujo/registros/primera-red/motor.js node termina.js ar2.json tf$k.json pesos-primera.js 6 $k 4 ; python3 hojas.py hojas2 22 ar2.json tf?.json
python3 arranques.py ar3.json 4243 1500 1400 640 ; node termina2.js ar3.json tg$k.json red-a-medias.js $k 2 .62 24 ; python3 hojas.py hojas3 33 tg0.json tg1.json ar3.json
python3 arranques.py ar4.json 5151 1000 1250 850 ; node termina2.js ar4.json th$k.json red-a-medias.js $k 2 .62 24 ; SOLOB=1 node termina2.js ar4.json ti$k.json red-a-medias.js $k 2 .62 24
python3 hojas.py hojas4 44 th0.json th1.json ti0.json ti1.json ar4.json ; python3 une4.py
```

Los 39.552 dibujos valorados, con sus notas: `registros/noche/valoraciones.json.gz`. Es `lab1234.json`. Sus primeros 9.408, 18.944 y 28.352 elementos son `lab1.json`, `lab12.json` y `lab123.json`, con la corrección de las tandas 3 y 4 ya sumada. Cada hoja la miran revisores de IA: quiénes eran, a qué hora y las instrucciones que recibieron, palabra por palabra, en [`registros/noche/encargo/`](../../registros/noche/encargo/LEEME.md).

## 2. La red que pone nota

```
python3 maestro.py --de primera.bin --lab lab1.json --ep 5 --sal m1       # primera.bin: registros/primera-red/pesos-completos.bin
python3 maestro.py --de primera.bin --lab lab12.json --ep 5 --sal m2
python3 maestro.py --de base_m3.bin --lab lab123.json --ep 5 --sal m3 ; python3 saca_maestro.py m3   # base_m3: n1.bin, copiado en el minuto 80
python3 maestro.py --de ../corre/n2-fin.bin --sigue m3.pt --lab lab1234.json --ep 2.2 --lr 1e-4 --sal m4 ; python3 saca_maestro.py m4   # lo lanza noche2.sh
```

`maestro.py` mide además cada versión con 384 dibujos que había valorado antes un jurado de IA. No entrena con ellos. Están en `registros/noche/jueces/` y los busca en `jueces/`, donde se lance.

La última, la que puntuó la segunda práctica, está aquí entera: `m4.bin`, la red, y `m4.cab`, la cabeza. Para ponerle nota a algo no hacen falta PyTorch ni un procesador con AMX:

```
python3 puntua.py              # los 384 del jurado: correlación 0,729. Son 12 comienzos con 32 finales cada uno;
                               # al elegir uno en cada comienzo, 2,31 de 3 de media, contra 0,78 al azar
python3 puntua.py apartados    # los 4.029 que no se usaron para aprender: correlación 0,739, como en su registro
```

De las tres anteriores no se guardaron los pesos. La segunda puntuó los dibujos de aprender y la tercera, la primera práctica: para tenerlas hay que volver a entrenarlas con las órdenes de arriba.

## 3. Puntuar los dibujos de aprender

```
python3 saca_maestro.py m2 ; ../cpp2/e192x6 --de m2.bin --cabeza m2.cab --sal notas20M.f32   # e192x6: compila.sh e192x6 192 6
python3 haz_notas.py        # por clase: 25 % bueno, 35 % regular, el resto flojo
```

## 4. Entrenar y practicar

Los dos se compilan con `./compila.sh nombre 256 6`. `e256x6b` es `fuente/entrenador/`, que ahora sabe además practicar con premio; sin esas opciones hace lo mismo que entonces. `e256x6` es la versión de antes de la práctica: la misma, deshaciendo `practica.diff` en una copia hecha a su lado (la orden está en el propio fichero). Los cambios: de lo practicado solo cuenta lo que añadió la red, y seis cosas que llevan letras o números, como el reloj, ya no se ponen del revés.

```
../cpp2/e256x6 --min 300 --notas notas.u8 --puntos puntos.u8 --flojos .5 --sal ../corre/n1        # parado a mano; vale el minuto 80
python3 arranques.py pr1.json 9001 0 42000 20000 ; ./ronda.sh 1 ../corre/n1-fin.bin pr1.json 12 m3
python3 banca.py elige r1.bin r1.f32 1.333 .726
../cpp2/e256x6b --de ../corre/n1-fin.bin --min 62 --lr .015 --meseta .5 --notas notas.u8 --puntos puntos.u8 --flojos .5 --otros r1.bin --parte .35 --sal ../corre/n2
python3 arranques.py pr2.json 9102 0 22000 23000 ; NB=16 ./ronda.sh 2 ../corre/n2-fin.bin pr2.json 6 m4
python3 banca.py elige r2.bin r2.f32 1.319 .721
../cpp2/e256x6b --de ../corre/n2-fin.bin --min 65 --lr .012 --decae --notas notas.u8 --puntos puntos.u8 --flojos .5 --otros r2.bin --parte .4 --sal ../corre/n3
```

`n1-fin.bin` es `n1.bin` copiado en el minuto 80; `n2-fin.bin` y `n3-fin.bin`, los finales de su etapa. `n3-fin.bin` es `registros/segunda-red/pesos-completos.bin`.

## 5. Fijar la regla de elegir

`candidatos.js` guarda los finales de cada búsqueda sobre 256 comienzos de desarrollo y `mide_k.py` prueba cuánto debe pesar que se reconozca. Sus datos y sus salidas, en `registros/noche/regla/`. La regla está en `fuente/motor/trabajador.js`, clase `Busca`.

## 6. Comparar a ciegas con la primera

```
python3 arranques_ab.py                                               # los 256 con los que se fijó la regla, para apartarlos
python3 arranques_ab2.py                                              # otros 256, semilla 2412240400
node visitante.js <carpeta de la primera> arr2.json vieja2.json 1 ; node visitante.js <carpeta de la segunda> arr2.json n3b.json 1
python3 hojas_ab.py final vieja2.json n3b.json ; python3 cuenta.py final votos.json arr2.json
```

`votos.json` es `rfinal.json`. La cuenta sale desde la raíz del repositorio, sin rehacer nada:

```
A=dibujo/registros/noche/a-ciegas ; python3 dibujo/fuente/noche/cuenta.py $A $A/rfinal.json $A/arr2.json
```

`plazo.js` mide en la página de verdad si las búsquedas acaban a tiempo y `pagina.js`, que todo lo demás siga funcionando, con el examen entero.
