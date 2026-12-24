# Que la letra dure 2.000 pasos

No ha salido. En la página la letra crece hasta un parecido medio de 0,91. Herida, vuelve en cien pasos hasta 0,79 y luego se va perdiendo: a los 2.000 está en 0,64. Al practicar casi ninguna llegaba a esa edad: tenían 279 pasos de media, y más de 1.000, solo el 2 % ([`edades.json`](../../examen/edades.json)).

La idea era practicar con letras mucho más viejas, de hasta 2.600 pasos, partiendo de la red de la página. Cuatro intentos. Tres se dejaron al ver el error de su registro, que se mide con letras más viejas y no se puede comparar con el de la red de la página. Solo el que llegó más lejos, `l3`, pasó el examen, y no la mejora: la red de la página sigue siendo la misma.

| Intento | Qué se movía | Qué pasó |
|---|---|---|
| `l1.log` | todos los números, a pasos de 0,001, hasta la vuelta 33.800 | peor |
| `l2.log` | todos, a pasos de 0,0002, hasta la 35.300 | el error se queda en 0,046; parado |
| `l3.log` | sigue desde `l1`, a pasos de 0,0016 y bajando, hasta la 56.000, 39 minutos | el que menos error acaba teniendo, 0,026, y sale peor en el examen |
| `g1.log` | solo los 128 números de cada forma, a pasos de 0,003 | el error de las recién nacidas sube a 0,043; parado |

El examen, con las 36 formas, ocho heridas cada una y la misma semilla para las dos redes. En cada casilla, el parecido medio:

| Red | Paso 100, recién crecida | Paso 2.000, herida en el 100 | Paso 2.000, sin herida | Se lee, herida, en el 1.000 | Y en el 2.000 |
|---|---|---|---|---|---|
| la de la página | **0,913** | **0,637** | **0,721** | 253 de 288 | 235 de 288 |
| la de `l3` | 0,840 | 0,607 | 0,668 | **265** de 288 | 236 de 288 |

Practicar de vieja le cuesta crecer bien. A media edad se la lee algo más, pero al final ya no. Puede que 8.320 números comunes no den para las dos cosas. Lo siguiente sería una red el doble de ancha: otras dos horas de entrenamiento, y el doble de cuentas en el móvil de quien mira. No se ha hecho.

- El entrenador es el de siempre, `../../nca.cpp`, con dos opciones. `--vida-larga 2600`: ocho ejemplares guardados de cada forma en vez de dieciséis, una letra nueva cada cuatro vueltas y esa edad máxima. `--solo-genes`: solo se mueven los 128 números de cada forma. Aquel día eran una copia aparte del programa; al juntarlos comprobamos que da los mismos números.
- `e_*.csv.gz`: los casos del examen de estas dos redes, hecho con `../../examen/examen.cpp`; `python3 res.py` los resume.

De la red de `l3` no guardamos los números, y tampoco las órdenes con las que se lanzó cada intento. El examen de la red de la página sí se puede repetir, desde `entrenamiento/`:

```
T=$(mktemp -d); O="-O3 -march=native -ffast-math -fno-finite-math-only -fopenmp"
g++ $O examen/examen.cpp -o $T/examen
python3 targets.py && $T/examen red-ercel-30000.bin 8 $T/e.csv AB 5 --datos .    # las medias salen iguales o cambian en milésimas
```
