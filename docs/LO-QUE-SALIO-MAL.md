# Lo que salió mal

Está todo en los registros. Aquí va lo que más enseñó.

## La que caza se rompió a los nueve minutos

El primer arranque ganaba el 88 % de las partidas de práctica en el minuto 8. En el 10, el 4 %. La pérdida de la jugada pasó de 1,9 a 11. Se volvió a los pesos del minuto 6 y se puso un tope al tamaño del gradiente. El segundo arranque también acabó torciéndose y se volvió atrás otra vez. Hicieron falta topes en el gradiente, en el error y en cada paso.

Registros: `decide/entrenamiento/registros/desde-cero/`.

## Entrenar más la empeoraba

Con una red que ya cazaba bien, se probó siete veces a seguir entrenándola entera. En algunas la pérdida bajaba y jugaba peor. Lo que funcionó fue congelar casi toda la red y afinar solo sus salidas, en dos fases.

Registros: `decide/entrenamiento/registros/lo-que-salio-mal/`.

## Se quedaba dando vueltas

La búsqueda no distinguía entre acercarse y pasar otra vez por el mismo sitio. Bastó una regla: repetir situación cuenta como no avanzar. Con los mismos pesos y los mismos 24 mundos, contra sí misma pasó de cazar el 54 % a cazar el 96 %.

## Creímos saber qué arregló la pata suelta

Durante doce minutos una pata suelta avanzaba a 6 milímetros por segundo. Se cambió cómo se puntuaba, aparte de los cuerpos que andan, y llegó a 0,33 metros por segundo. Parecía la causa. Pero en ese minuto habían cambiado cuatro ajustes a la vez. Al repetirlo desde cero cambiando solo ese, la pata también aprendía. No sabemos cuál de los cuatro lo arregló.

La lección es cambiar una cosa cada vez, y repetir desde cero antes de contar una causa.

Registros: `cuerpo/entrenamiento/registros/fallidos/` (x, i, j), `k.log` y `ensayos/junta.log`.

## Aprender en directo en el navegador

La idea era que la criatura volviera a aprender a andar delante de ti al cruzarle las rodillas. En el navegador, en un minuto no mejoraba: de 0,70 bajaba a 0,2. Se graba el entrenamiento de verdad y la página lo reproduce, y así se dice.

Registros: `cuerpo/entrenamiento/registros/fallidos/vivo*`.

## Los mensajes no eran imprescindibles

Al cortar los mensajes entre piezas, la red que anda se cae. Parecía la prueba de que hacían falta. Se entrenaron otras redes desde cero, con mensajes y sin ellos, y la que nunca los tuvo anda igual. La conclusión correcta es más modesta: esta red aprendió a coordinarse así. Están las dos medidas en [RESULTADOS.md](RESULTADOS.md#la-que-anda).

## PyTorch se quedaba corto

En cuatro núcleos, el primer intento hacía entre 255 y 349 dibujos por segundo y se dejó al minuto 17. El entrenador propio llegó a 1.939. No es una comparación limpia: no se midieron con la máquina igual de cargada.

## La máquina se apagó

El entrenamiento de los dibujos se cortó en el minuto 68. Se siguió desde el último punto guardado, el del 65, con el optimizador vacío. Los tres minutos perdidos no se cuentan.

## Letras que se morían para siempre

Entrenar con averías desde la primera vuelta puede matar una letra: si se borra antes de saber crecer, no queda nada de lo que aprender. Primero se aprende a crecer y luego a repararse.
