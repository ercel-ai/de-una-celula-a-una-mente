# La que anda

| | |
|---|---|
| Qué hace | Mueve un cuerpo hacia donde se le pide. Practicó con un centro y de tres a seis patas iguales, y anda también con muchos otros, de hasta seis centros y doce patas. Si pierde una pata, cambia el paso, y la pata suelta vuelve |
| Tipo | Una red con memoria, copiada en cada pieza del cuerpo. Cada copia oye a las que toca, y solo a la del centro se le dice hacia dónde ir |
| Tamaño | 8.690 números (17 kB) |
| Aprendió con | Práctica en una física simulada propia: cuerpos, suelos y empujones al azar. No ha visto a nadie andar |
| Entrenamiento | PPO desde cero. 1.536 cuerpos a la vez, 96 millones de decisiones, 44 minutos. Los 35 primeros usó dos de los cuatro núcleos. Con las rodillas cruzadas (todas doblan al revés de lo que se les pide), 41 millones más, en 16 minutos. Para los cuerpos de varios centros, de los que solo uno ve la luz, 28 minutos más: es otra red |
| Examen | [Resultados](../docs/resultados/la-que-anda.md) |

**Dónde falla.** Con tres patas de nacimiento, aunque las practicó, solo 52 cuerpos de 192 van de pie y a medio metro por segundo o más; con cuatro, 180; con cinco y con seis, todos. Con dos no sabe andar, ni con todas al mismo lado del cuerpo: 1 de 192. En cuerpos sorteados, de uno a cuatro centros y con uno solo viendo la luz, anda en 167 de 192; le cuestan las patas del revés y las que cuelgan de otra. Si pierde dos de golpe, un tercio de los cuerpos casi se paran; si pierde tres, la mayoría. En colinas y escalones, un tercio o más. Sin nada de azar en los gestos va más despacio. Y al aprender a andar con las rodillas cruzadas olvida buena parte de lo anterior: son dos redes. Es la mejor de cuatro entrenamientos: los otros tres van a 0,68, 0,75 y 0,69 metros por segundo. También se levantan si empiezan volcados, aunque dos de ellos bastante menos: 177, 160 y 159 cuerpos de 192, y con este, 184 ([Lo que salió mal](../docs/LO-QUE-SALIO-MAL.md#repetida-tres-veces-salió-peor)).

**Lo que se le da hecho.** Al centro, la dirección de la luz, cuántas patas le quedan, aunque no cuáles, y un empujón del programa si se atasca. Con varios centros, a cada uno se le dice si ve la luz y cuántos centros toca. A la pata suelta, dónde está su cuerpo y un imán que engancha de cerca.

**Ficheros.** En `entrenamiento/`: `cuerpo.h` (física), `red.h` (red y derivadas), `mundo.h` (mundos y premios), `entrena.cpp` (aprendizaje), `web.cpp` (el motor que mueve a la manada en la página), `entrena_todo.sh` (repetirlo), `mide_todo.sh` (repetir las medidas), `RED.json` (qué fichero de pesos es cada cosa). `libre/` es el motor de la criatura que se toca, que admite cuerpos de cualquier forma, y los exámenes con otros cuerpos; en `libre/cadena/`, el entrenamiento para que solo un centro vea la luz. `version1/` es la red anterior, con su motor y sus medidas. En `fuentes/`, la escena de antes de añadirle esos cuerpos; la de ahora está en `../web/cuerpo.js`. Registros y órdenes, en [`entrenamiento/registros/ORDENES.md`](entrenamiento/registros/ORDENES.md).
