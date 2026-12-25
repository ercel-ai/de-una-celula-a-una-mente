# Registros de la práctica por no repetirse

De la madrugada del 25 de diciembre de 2026. Qué es el premio, los pasos y qué salió de cada tanda, en [`dibujo/fuente/variedad/`](../../fuente/variedad/LEEME.md). La prueba que decidió cambiar de red, en [`resultados/variedad/`](../../../resultados/variedad/LEEME.md). Se hizo en la misma máquina que las prácticas de antes: cuatro núcleos de servidor con AMX, sin tarjeta gráfica.

## Los entrenamientos (`entrenamiento/`)

Son lo que escribió el programa, sin cambiar nada. La hora, en UTC, es la que se apuntó al acabar cada uno: los registros no la llevan.

| fichero | acaba | minutos | qué es | qué fue de él |
|---|---|---|---|---|
| `24-variedad-1.log` | 5:41 | 17,1 | desde la tercera red, terminando a temperatura 0,9 | tirada: variaba más y se la entendía menos |
| `25-variedad-2.log` | 6:10 | 32,0 | desde la media de la segunda y la tercera | en la obra |
| `26-variedad-3.log` | 7:09 | 55,0 | desde variedad-2 con una cuarta parte de la segunda | en la obra |
| `27-variedad-4.log` | 7:44 | 32,0 | desde variedad-3 con un 35 % de la tercera | en la obra: es la red de la página, tal cual |

Se leen como [los de la práctica con premio](../premio/LEEME.md). Traen una línea más por vuelta:

- `reparto dentro del grupo`: cuánto se llevan entre sí los finales de un mismo comienzo en cada parte del premio. `calidad` es el de antes; `variedad`, el de no repetirse, y `referencia`, uno que no se usó y vale siempre cero.
- `rasgos`: cuánto se diferencian los 16 según lo que ve en ellos el segundo juez de fotos, de media.
- `se aleja`: cuánto se aparta de la red de referencia. Aquí, cero, porque no había.
- `premio` incluye ahora los dos premios. No se compara con el de las prácticas de antes.
- `distintos`, como antes: cuánto cambian entre sí las fotos de los 16. Está medido con los comienzos de practicar, y en variedad-1, con otra temperatura. No se compara con el 0,430 de la prueba.

El registro no dice con qué ritmo, qué pesos del premio ni qué semilla se lanzó.

## Lo demás

| fichero | qué es |
|---|---|
| `desarrollo.json` | las siete redes entre las que se eligió, con los 1.024 comienzos de desarrollo y 16 finales de cada uno. Lo que dice de `la de antes` es de la segunda, y `la de ahora`, de la tercera. `juez_de_practicar` es la probabilidad media que da el segundo juez a la cosa pedida, no cuántos acierta |
| `desarrollo.log` | lo que imprimió `tanda.sh` seis veces, sin decir con qué red. Por las cifras, la primera es la segunda red, y la tercera, la tercera a temperatura 1. Las otras cuatro no son de ninguna de `desarrollo.json`: de cinco de sus siete redes no queda registro |
| `cuanto-pesaba.txt` | cuánto pesaba el premio por variar en cada tanda, calculado después, porque las órdenes no se guardaron |
| `cuesta-dibujar.txt` | cuántos puntos pone cada red por dibujo y cuántas multiplicaciones hace, con la memoria y sin ella. Es de después, del repositorio, y sale igual en todas las máquinas: `node ../../fuente/datos/respaldo/cuesta_dibujar.js ../segunda-red/pesos.js ../tercera-red/pesos.js ../../pesos.js`, diez minutos |
| `comprobar-premio.txt` | las derivadas de la práctica con premio, contra PyTorch, con los pesos de la cuarta red. Es de después, del repositorio. Lo escribe [`comprobar_premio.py`](../../fuente/entrenador/comprobar_premio.py), que explica por qué acaba en «no cuadra en 1 de 4 lotes» |
