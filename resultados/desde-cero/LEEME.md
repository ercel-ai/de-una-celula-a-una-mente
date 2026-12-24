# Entrenadas otra vez desde cero

Las recetas de este repositorio, lanzadas otra vez en otra máquina. De cada red están los pesos, el registro y el examen, caso a caso. Las tablas, en [Resultados](../../docs/RESULTADOS.md#entrenadas-otra-vez-desde-cero).

| Carpeta | Qué es | Con qué azar | Cómo se lanza |
|---|---|---|---|
| `anda-1` | la que anda, entera, y con las rodillas cruzadas | semilla 1, la misma que la de la página | `HILOS=4 ./entrena_todo.sh` |
| `anda-2`, `anda-3` | la que anda, sin las rodillas cruzadas | semillas 2 y 3 | `SEMILLA=2 ./entrena_todo.sh`, con dos hilos en la primera fase y cuatro en la segunda, como la de la página |
| `escribe-1`, `escribe-2` | la que escribe, con averías y memoria larga | 2223 y 3223 hasta la vuelta 5.000, y 2224 y 3224 desde ahí. La de la página, 1223 y 1224 | `SERIE=222 ./corre46.sh` y `SERIE=322 ./corre46.sh`. Aquí se entrenó sola, con cuatro hilos |
| `caza-con-1`, `-2` y `-3` | la que caza, con el dato del terreno | el reloj | `./desde-cero.sh` |
| `caza-sin-0`, `-1` y `-2` | la que caza, sin él. `caza-sin-0` da los mismos pasos que la de la página, o casi, y está en `decide/entrenamiento/registros/` | el reloj | con `i[10] = 0;` en `cerebro.h` (ver [`ORDENES.md`](../../decide/entrenamiento/registros/ORDENES.md)) |

La que anda se lanza desde `cuerpo/entrenamiento/`; la que escribe, desde `entrenamiento/`; la que caza, desde `decide/entrenamiento/`. Con la misma semilla tampoco sale la misma red: con varios hilos cambia el orden de las sumas y, en la que escribe, los números de partida salen del reloj.

`resume-letras.py` saca `examen.json` de los casos de la que escribe. La que dibuja no se ha repetido.
