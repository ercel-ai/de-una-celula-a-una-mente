# Lo que salió mal

Aquí va lo que más enseñó, con sus registros.

## La que caza se rompió a los nueve minutos

El primer arranque ganaba el 88 % de las partidas de práctica en el minuto 8. En el 10, el 4 %. La pérdida de la jugada pasó de 1,9 a 11. Ya había un tope al tamaño del gradiente. Se volvió a los pesos del minuto 6, se puso otro más estricto y se bajó el ritmo a la mitad. El segundo arranque también acabó torciéndose y se volvió atrás otra vez, con topes nuevos en el error y en cada paso. Retrasaron el problema, no lo quitaron: los tres arranques se pararon a mano.

Registros: `decide/entrenamiento/registros/desde-cero/`.

## Entrenar más la empeoraba

Con una red que ya cazaba bien, se probó siete veces a seguir entrenándola entera y ninguna la mejoró. Tres se midieron jugando: calculaban mejor cuánto faltaba para cazar y, aun así, cazaban igual o peor. Las otras cuatro se pararon al ver que su registro se torcía.

Lo que funcionó fue congelar casi toda la red y afinar solo sus salidas, en dos fases. A la vez se imaginaron más futuros por jugada (210 y 250 en vez de 126), cambió el ritmo y se entrenó más rato. No probamos cada cambio por separado.

Registros: `decide/entrenamiento/registros/lo-que-salio-mal/`.

## Se quedaba dando vueltas

La búsqueda no distinguía entre acercarse y pasar otra vez por el mismo sitio. Bastó una regla: repetir situación cuenta como no avanzar. Con los mismos pesos y los mismos 24 mundos, contra sí misma pasó de cazar el 54 % a cazar el 96 %.

## «La fuerza bruta no gana ninguna» no era verdad

La primera versión de este repositorio decía que buscar sin la red no ganaba nada. Lo que se había medido era buscar con una red de números al azar, que solo mete ruido. Con una regla escrita a mano en su lugar, la misma búsqueda gana 440 de las 480 partidas. La red sigue ganando más, 479, y más deprisa. Pero la diferencia es esa, no todo o nada.

En bruto: `decide/entrenamiento/medidas/mano/`.

## Creímos saber qué arregló la pata suelta

Durante doce minutos una pata suelta avanzaba a 6 milímetros por segundo. Se puntuó a las patas sueltas aparte de los cuerpos que andan y llegó a 0,33 metros por segundo. Parecía la causa. Pero a la vez habían cambiado el premio y los castigos de la pata, cuántos mundos había solo con patas sueltas y cinco ajustes más. Al repetirlo desde cero quitando solo la puntuación aparte, la pata también aprendía. No sabemos qué lo arregló, ni si bastaba con más tiempo.

La lección es cambiar una cosa cada vez, y repetir desde cero antes de contar una causa.

Registros: `cuerpo/entrenamiento/registros/fallidos/` (x, i, j), `k.log` y `ensayos/junta.log`.

## Aprender en directo en el navegador

La idea era que la criatura volviera a aprender a andar delante de ti al cruzarle las rodillas. Probado con el mismo motor de la página: al cruzárselas caía de 0,70 a 0,3 metros por segundo, y en un minuto de práctica no remontaba, acababa en 0,2. Así que se grabó el entrenamiento de verdad y la página lo reproduce, y así se dice.

Registros: `cuerpo/entrenamiento/registros/fallidos/vivo*`.

## Los mensajes no eran imprescindibles

Al cortar los mensajes entre piezas, la red que anda casi se para. Parecía la prueba de que hacían falta. Se entrenaron otras redes desde cero, con mensajes y sin ellos, y la que nunca los tuvo también aprende a andar: en llano va algo más despacio (0,82 metros por segundo contra 0,93) y aguanta mejor perder una pata (0,82 contra 0,58). La conclusión correcta es más modesta: esta red aprendió a coordinarse así. Están todas las medidas en [RESULTADOS.md](RESULTADOS.md#la-que-anda).

## PyTorch se quedaba corto

El primer intento con PyTorch se dejó al minuto 17. Con las dos versiones solas en la misma máquina, los mismos datos y los mismos lotes, PyTorch lee 463 dibujos por segundo y el programa propio, 2.533. Antes habíamos comparado mal: PyTorch se había medido compartiendo la máquina.

Registros: `dibujo/registros/entrenamiento/ritmo/`.

## Premiar lo natural empeoraba los dibujos

La que dibuja hace varios intentos y enseña el mejor. Al elegir se premiaba también que el dibujo le hubiera salido natural. Parecía sensato. Una red aparte, que solo ve el dibujo acabado, dijo lo contrario: con esa regla reconocía el 75 %, y sin ella, el 82 %. Se quitó.

Registros: `dibujo/registros/juez/`.

## La máquina se apagó

El entrenamiento de los dibujos se cortó en el minuto 68. Se siguió desde el último punto guardado, el del 65, con el optimizador vacío. Los tres minutos perdidos no se cuentan.
