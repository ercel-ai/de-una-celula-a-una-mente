# La que anda

| | |
|---|---|
| Qué hace | Mueve un cuerpo de tres a seis patas hacia donde se le pide. Si pierde una pata, cambia el paso, y la pata suelta vuelve |
| Tipo | Una red con memoria, copiada en cada pieza del cuerpo. Cada copia oye a las que toca |
| Tamaño | 8.690 números (17 kB) |
| Aprendió con | Práctica en una física simulada propia: cuerpos, suelos y empujones al azar. No ha visto a nadie andar |
| Entrenamiento | PPO desde cero. 1.536 cuerpos a la vez, 64,9 millones de decisiones, 32 minutos, 4 núcleos. Con las rodillas cruzadas, 31 millones más |
| Examen | [Resultados](../docs/RESULTADOS.md#la-que-anda) |

**Dónde falla.** Con dos patas de nacimiento no sabe andar, y con tres la mitad de los cuerpos casi se paran. En colinas y escalones, la mitad de los cuerpos casi se paran. Con las rodillas cruzadas necesita un punto de azar en los gestos.

**Lo que se le da hecho.** La dirección de la luz, y un empujón del programa si se atasca. A la pata suelta, dónde está su cuerpo y un imán que engancha de cerca.

**Ficheros.** En `entrenamiento/`: `cuerpo.h` (física), `red.h` (red y derivadas), `mundo.h` (mundos y premios), `entrena.cpp` (aprendizaje), `web.cpp` (motor de la página), `desde-cero.sh` (repetirlo). En `fuentes/`, la escena. Registros y órdenes, en [`entrenamiento/registros/ORDENES.md`](entrenamiento/registros/ORDENES.md).
