# La prueba de la variedad, paso a paso

Las reglas están en [`../PROTOCOLO.md`](../PROTOCOLO.md); la red que se cerró, en [`../CIERRE.md`](../CIERRE.md), y lo que salió, en [`../LEEME.md`](../LEEME.md). Se hizo el 25 de diciembre de 2026 en cuatro núcleos, sin tarjeta gráfica. Estos programas se reescribieron después para que se puedan leer; dibujan, reparten y cuentan lo mismo que los de aquel día.

Lo que ya estaba hecho para [la prueba anterior](../../primer-intento/programas/ORDENES.md) se usa de allí. Aquí hay solo lo que cambia. Los programas de allí leen los datos de aquí si se les dice con `DATOS`; los de aquí ya lo saben.

Todos leen lo que necesitan de la carpeta donde se lanzan y, si ahí no está, de los datos guardados. Escriben siempre en la carpeta donde se lanzan. Lo mejor es una carpeta vacía:

```
V=/ruta/al/repositorio/resultados/variedad
P=$V/programas
A=$V/../primer-intento/programas
S=$V/../sketch-rnn/programas
export DATOS=$V
mkdir trabajo && cd trabajo
```

## Volver a contar

Hacen falta Python 3.9 o más nuevo y numpy. `distancias.py` pide además un compilador de C: vuelve a pintar las fotos de los dibujos guardados.

```
python3 $P/juzga.py                      # juez.json, con los aciertos guardados
python3 $P/distancias.py                 # variedad.json
python3 $P/cuenta_nombres.py             # nombres.json, lo que dijeron ver los revisores
python3 $P/grupos.py cuenta              # grupos-votos.json, cuál de los dos grupos varía más
python3 $A/cuenta.py $V/a-ciegas/claves/parejas.json $V/a-ciegas/respuestas/parejas.json parejas.json
python3 $A/contra_google.py cuenta       # contra-google/votos.json y contra-google/revisores.json
python3 $A/examen.py $V/../primer-intento/examen      # condicion-5.json, contra la tercera red
python3 $P/pantallas.py                  # datos-google.js y datos-mejora.js, los de la página
```

Y para ver que son los mismos. No dice nada si lo son:

```
for n in juez variedad nombres; do cmp $n.json $V/$n.json; done
cmp grupos-votos.json $V/a-ciegas/votos/variedad.json
cmp parejas.json $V/a-ciegas/votos/parejas.json
for n in votos revisores; do cmp contra-google/$n.json $V/contra-google/$n.json; done
cmp condicion-5.json $V/examen/condicion-5.json
```

Que `datos-google.js` y `datos-mejora.js` dicen lo mismo que los de `web/` lo mira `pruebas/variedad.test.mjs`: pueden ir escritos en otro orden.

## Que el juez vuelva a mirar los dibujos

```
python3 $P/juzga.py --juez numpy         # hace falta un compilador de C
python3 $P/juzga.py --juez pytorch       # como se midió. Pide pinta.so
```

Cómo se compila `pinta.so` está en [las órdenes de la prueba anterior](../../primer-intento/programas/ORDENES.md#que-el-juez-vuelva-a-mirar-los-dibujos). En PyTorch salen los mismos aciertos, uno por uno. En numpy, que trabaja con 32 bits, cambia algún dibujo dudoso: está en `LEEME.md`.

## Volver a dibujar

Bastan Node y el repositorio. Los nuestros salen iguales en todos los procesadores:

```
$P/prueba.sh variedad dibuja             # dieciséis intentos, y todos los comienzos con las tres redes
python3 $P/juzga.py compara              # cuántos son iguales, punto por punto, que los guardados
```

`node --test pruebas/variedad.test.mjs`, desde la raíz del repositorio, hace una muestra en menos de un minuto.

## Repetir la prueba entera

`prueba.sh` da todos los pasos seguidos: variedad, dibuja, google, elector, juez, examen, entre48 e intentos. También uno a uno, con su nombre. Para otra red, `NUEVA=otra.js $P/prueba.sh`. **Estos comienzos ya están gastados**: para decidir algo sobre otra red hacen falta otros.

Lo que hay que tener y de dónde sale es lo mismo que [la otra vez](../../primer-intento/programas/ORDENES.md#repetir-la-prueba-entera).

**1. Apartar los comienzos.** Antes de entrenar. Sale el mismo fichero, con la huella del protocolo.

```
python3 $P/comienzos_nuevos.py           # comienzos.json
```

**2. Dibujar, pasar el juez y el examen, y medir la variedad.**

```
$P/prueba.sh
```

- `variedad` y `dibuja` hacen los finales de las tres redes: la segunda (`antes`), la tercera (`ahora`) y la cuarta (`nueva`).
- `google` necesita las redes de sketch-rnn en la carpeta de trabajo y PyTorch. Con otra versión u otro procesador cambian los últimos decimales y, de vez en cuando, un dibujo.
- `elector` hace que la nuestra elija entre los 48 de cada red. Tarda más que lo demás junto.
- `entre48` pide ocho veces lo mismo, eligiendo cada vez entre 48. `intentos` elige entre 4, 16, 32, 48 y 64. Ninguna de las dos estaba en las condiciones.

**3. Las hojas a ciegas.** El número es la semilla del reparto.

```
python3 $P/hojas_nombres.py "las 256 cosas"           # hojas/ y claves.json. Semilla 2512251
python3 $P/grupos.py hojas                            # grupos/ y grupos-clave.json. Semilla 2512252
python3 $A/parejas.py parejas 2512254 \
  "nueva1-antes1;terminados/prueba:nueva1;terminados/prueba:antes1;1" \
  "nueva48-antes48;terminados/prueba:nueva48;terminados/prueba:antes48;1" \
  "nueva1-ahora1;terminados/prueba:nueva1;terminados/prueba:ahora1;1" \
  "nueva48-ahora48;terminados/prueba:nueva48;terminados/prueba:ahora48;1"
python3 $A/contra_google.py hojas 2712                # contra-google/ciego/ y contra-google/claves/
mkdir google && cd google && python3 $P/hojas_nombres.py "contra Google"      # semilla 2512253
```

La semilla de las parejas no se apuntó. Se sacó después probando hasta dar con la clave guardada: salen iguales el orden de las 1.024 y el lado de cada una.

**4. Los revisores.** Cada uno recibe sus hojas y lo que hay en [`../a-ciegas/encargos/`](../a-ciegas/encargos/), que también dice cómo se reparten. No sabían de quién era cada dibujo.

| Qué se les pregunta | Encargo | Dibujos o parejas | Revisores | Cuántos miran cada uno |
|---|---|---|---|---|
| Qué es cada dibujo, 256 cosas | `nombres.js` | 3.584 | 19 | 1 |
| Qué es cada dibujo, contra Google | `nombres.js` | 4.512 | 24 | 1 |
| Qué es cada dibujo, en desarrollo | `nombres.js` | 1.504 | 8 | 1 |
| En cuál de los dos grupos de doce hay dibujos más distintos | `variedad.js` | 256 | 6 | 2 |
| Cuál está mejor terminado, contra las otras dos redes nuestras | `parejas-y-notas.js` | 1.024 | 10 | 2 |
| Cuál está mejor terminado, contra Google | `parejas-y-notas.js` | 376 | 6 | 3 |
| Nota de 0 a 3, contra Google | `parejas-y-notas.js` | 470 | 2 | 2 |

Lo que devuelven se guarda en `a-ciegas/respuestas/` y en `contra-google/respuestas.json`.

**5. Cuántos dibujos había visto sketch-rnn.** Con los dibujos que Google publicó para entrenarla, bajados con `python3 $S/baja.py dibujos`:

```
gunzip -c $V/comienzos.json.gz > comienzos.json
python3 $S/vistos.py                     # vistos.json
```
