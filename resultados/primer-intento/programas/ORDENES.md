# La prueba del primer intento, paso a paso

Las reglas están en [`../PROTOCOLO.md`](../PROTOCOLO.md); la red que se cerró, en [`../CIERRE.md`](../CIERRE.md), y lo que salió, en [`../LEEME.md`](../LEEME.md). Se hizo el 24 de diciembre de 2026 en cuatro núcleos, sin tarjeta gráfica. Estos programas se reescribieron después para que se puedan leer; dibujan y cuentan lo mismo que los de aquel día. Con ellos se hizo también buena parte de [la prueba siguiente](../../variedad/programas/ORDENES.md), con otros datos.

Todos leen lo que necesitan de la carpeta donde se lanzan y, si ahí no está, de los datos guardados (`resultados/primer-intento/`). Escriben siempre en la carpeta donde se lanzan. Lo mejor es una carpeta vacía:

```
P=/ruta/al/repositorio/resultados/primer-intento/programas
S=$P/../../sketch-rnn/programas
R=$P/../../../dibujo/fuente/datos/respaldo
mkdir trabajo && cd trabajo
```

Lo que ya estaba hecho para la comparación con sketch-rnn se usa de allí. Aquí hay solo lo que cambia.

## Volver a contar

Hacen falta Python 3.9 o más nuevo y numpy.

```
python3 $P/prueba.py                     # juez.json, con los aciertos guardados
python3 $P/detalles.py                   # detalles.json, lo demás que cuenta el LEEME
python3 $P/examen.py                     # condicion-5.json, con las respuestas del examen
A=$P/../a-ciegas
for n in final flojas desarrollo; do python3 $P/cuenta.py $A/claves/$n.json $A/respuestas/$n.json $n.json; done
python3 $P/contra_google.py cuenta       # contra-google/votos.json y contra-google/revisores.json
```

Y para ver que son los mismos. No dice nada si lo son:

```
for n in juez detalles; do cmp $n.json $P/../$n.json; done
cmp condicion-5.json $P/../examen/condicion-5.json
for n in final flojas desarrollo; do cmp $n.json $A/votos/$n.json; done
for n in votos revisores; do cmp contra-google/$n.json $P/../contra-google/$n.json; done
```

Los datos que enseña la página ya no son los de esta prueba: los hace [`pantallas.py`](../../variedad/programas/pantallas.py), con los de la siguiente.

## Que el juez vuelva a mirar los dibujos

```
python3 $P/prueba.py --juez numpy        # hace falta un compilador de C
```

En numpy trabaja con 32 bits y cambia algún dibujo dudoso: está en `LEEME.md`. En PyTorch lo hace con 16, como el día de la prueba, y salen los mismos aciertos, uno por uno. Necesita `pinta.so`, que pinta las fotos y se compila una vez:

```
gcc -O3 -march=native -shared -fPIC $R/raster.c -o $R/pinta.so -lm
python3 $P/prueba.py --juez pytorch
```

Con `--juez`, `aciertos.json` se escribe de nuevo en la carpeta de trabajo. Si luego se lanza ahí `prueba.py` sin nada, cuenta con ese y no con el guardado: dice en la primera línea de cuál lo lee.

## Volver a dibujar

Los dibujos de las dos redes nuestras salen iguales en todos los procesadores. Bastan Node y el repositorio:

```
$P/prueba.sh dibuja                      # todos los comienzos, con las dos redes, a la primera y con 48
python3 $P/prueba.py compara             # cuántos son iguales, punto por punto, que los guardados
```

`node --test pruebas/primer-intento.test.mjs`, desde la raíz del repositorio, hace una muestra en menos de un minuto. Para ver solo unos pocos, `node $P/termina.js pesos.js prueba 0 100 unos.json` hace uno de cada cien.

## Repetir la prueba entera

`prueba.sh` da todos los pasos seguidos: dibuja, google, juez, examen, variedad, intentos y descartados. También uno a uno, con su nombre. Para otra red, `NUEVA=otra.js $P/prueba.sh`. Un `pesos.js` se saca de un `pesos-completos.bin` con `dibujo/fuente/motor/exporta.py`; los que se guardan aquí se redondearon con un fichero que no se incluye, `calib.pt`, y sin él no salen iguales. **Estos comienzos ya están gastados**: para decidir algo sobre otra red hacen falta otros.

| Qué hay que tener | Para qué | De dónde |
|---|---|---|
| Las redes de sketch-rnn, unos 1,4 GB, en `grandes/`, `m2/` y `v3/` | el paso `google` | `python3 $S/baja.py redes`. Licencia Apache 2.0 |
| Los dibujos que publicó para entrenarlas | `vistos.json` | `python3 $S/baja.py dibujos`. Licencia CC BY 4.0 |
| Los dibujos con que aprendió «La que dibuja», ya preparados, 2,5 GB | `comienzos.py` y la distancia entre dibujos de personas de `variedad.py` | `baja.sh` y `prep.py`, en `dibujo/fuente/datos/`. Licencia CC BY 4.0 |
| PyTorch y, para el juez, `pinta.so`, que se compila como se dice arriba | los pasos `google`, `juez` e `intentos`. Con `JUEZ=numpy`, solo `google` | |
| Pillow y las letras DejaVu | las hojas a ciegas | |

**1. Apartar los comienzos.** Antes de entrenar. Sale el mismo fichero, con la huella del protocolo.

```
python3 $P/comienzos.py                  # comienzos.json
```

**2. Dibujar, pasar el juez y el examen, y medir la variedad.**

```
$P/prueba.sh dibuja google juez examen variedad
python3 $P/variedad_distintos.py          # entre comienzos distintos, con los dibujos guardados. Segundos
```

Aquel día fueron dos guiones y no uno. El primero se paró después de dibujar las nuestras y dos de las tandas de Google: el programa de sketch-rnn no sabía qué hacer con las cosas sin comienzos, y en el grupo de las flojas solo hay tres cosas. Se arregló eso y el segundo siguió desde ahí. El juez aún no había mirado ningún dibujo, y el azar de cada uno es fijo.

Los dibujos de sketch-rnn se hacen con PyTorch: con otra versión, otro procesador u otro número de hilos cambian los últimos decimales, y de vez en cuando, un dibujo.

**3. Las hojas a ciegas.** El número es la semilla del reparto: decide el orden de las parejas y quién va a cada lado.

```
python3 $P/parejas.py final 2412 \
  "nueva1-ahora1;terminados/prueba:nueva1;terminados/prueba:ahora1;1" \
  "nueva48-ahora48;terminados/prueba:nueva48;terminados/prueba:ahora48;1"
python3 $P/parejas.py flojas 2413 \
  "flojas a 1;terminados/flojas:nueva1;terminados/flojas:ahora1;40" \
  "flojas a 48;terminados/flojas:nueva48;terminados/flojas:ahora48;40"
python3 $P/contra_google.py hojas        # contra-google/ciego/ y contra-google/claves/
```

Las dos semillas y estas órdenes no se apuntaron aquel día. Se sacaron después probando semillas hasta dar con las claves guardadas: salen iguales byte a byte.

**4. Los revisores.** Cada uno recibe sus hojas y las instrucciones de [`../a-ciegas/encargos/parejas-a-ciegas.js`](../a-ciegas/encargos/parejas-a-ciegas.js), que también dice cómo se reparten. No sabían qué programas eran ni cuál iba a cada lado.

| Prueba | Hojas | Casillas en la última | Revisores | Votos por pareja |
|---|---|---|---|---|
| `final` | 29 | 8 | 6 | 2 |
| `flojas` | 14 | 6 | 3 | 2 |
| `desarrollo` | 29 | 8 | 6 | 1 |

Las hojas contra Google se repartieron como la otra vez, con las mismas instrucciones y a ocho revisores, seis para las parejas y dos para las notas: [`revisores.md`](../../sketch-rnn/programas/revisores.md). Del encargo de las notas de esta vez no quedó copia; el de las parejas es, palabra por palabra, el mismo.

Lo que devuelven se guarda en `a-ciegas/respuestas/` y en `contra-google/respuestas.json`, y se cuenta con `cuenta.py` y `contra_google.py cuenta`.

**5. Cuántos dibujos había visto sketch-rnn.**

```
gunzip -c $P/../comienzos.json.gz > comienzos.json
python3 $S/vistos.py                     # vistos.json
```

**6. Lo que se midió después, para la página de entonces.** No es de la prueba ni decide nada.

```
$P/prueba.sh intentos descartados        # intentos.json y descartados-0.json a descartados-3.json
```

Los resúmenes `descartados.json` y `rival.json`, de `examen/`, los hace un programa de la página, `hazde.py`. Pide también lo de la memoria y lo del juez, que son de la segunda red y no cambian:

```
G=$R/../../../registros
mkdir -p desc sin_mirar
for k in 0 1 2 3; do cp descartados-$k.json desc/exd$k.json; done
cp $G/noche/motor/memoria5.txt $G/noche/juez/juez_crudo.json $G/examen/rival/rival_crudo.json .
cp $G/noche/juez/sin-mirar.json sin_mirar/juez_crudo.json
python3 $R/hazde.py                      # necesita junta.npz, que lo deja el paso examen
```
