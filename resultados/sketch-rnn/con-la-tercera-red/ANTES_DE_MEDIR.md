# Con la red de ahora, ¿gana por dibujar o por saber elegir? (escrito antes de medir, 25-dic-2026, 05:08 UTC)

> Escrito cuando «la red de ahora» era la tercera. Aquel `dibujo/pesos.js` es hoy `dibujo/registros/tercera-red/pesos.js`. Lo demás está como se escribió.

Con la segunda red, si la nuestra elegía entre los 48 dibujos de Google, el juez de fotos reconocía 90,2 de cada 100, y la página entera, 80,3. Ganar entre 48 era de saber elegir. Aquí se repite con la red de ahora, la de `dibujo/pesos.js`, sin cambiarle nada.

## Con qué

- **La cuenta principal: los 752 comienzos de esta carpeta**, ocho de cada una de las 94 cosas. De ellos están enteros los 48 finales de Google de aquel día, a 0,4 de temperatura. Se ha mirado que, eligiendo como elige ella, salen los 752 dibujos guardados.
- **La segunda: 368 de los comienzos de [`primer-intento`](../../primer-intento/LEEME.md)**, los de las 46 cosas cuyas redes de Google tenemos. De los 752 de allí no se guardaron los 48, y las otras 48 redes ya no están aquí. Los 48 de esos 368 se volvieron a dibujar ayer: el elegido sale igual, punto por punto, en 203 y casi igual en otros 160.
- La red de ahora no ha aprendido de ninguno de esos comienzos. Los 752 son dibujos del examen, y nuestras redes anteriores ya se midieron con ellos.

## Cómo

La nuestra lee los 48 finales de Google, les pone su nota y mira si los reconoce, con el mismo programa de la otra vez (`programas/quien_elige.js`). Hace también 48 suyos sin abandonar ninguno. Se elige de las mismas maneras: uno cualquiera, el más probable, el de mejor nota, como la página y el que mejor reconoce. Y aparte, la página entera, con su búsqueda.

Juzga el juez de fotos de siempre, en PyTorch, como todo lo publicado. Después se repite en numpy y se dice si cambia algo. El margen es del 95 % y sale de sortear las cosas enteras 10.000 veces.

## Qué contará como qué

La cifra que manda es una: **los dibujos de Google elegidos por la nuestra, como en la página, menos la página entera**, en los 752.

- Todo el margen por encima de cero: ganar entre 48 sigue siendo de saber elegir, y los dibujos de Google son mejor materia que los nuestros.
- El margen toca el cero: empate. Con la misma forma de elegir da igual quién dibuje, así que la victoria entre 48 es de elegir.
- Todo por debajo de cero: la nuestra gana también por lo que dibuja, según este juez.

En los dos últimos casos hay que contar con que este juez le pone de más a la nuestra. Con revisores que dicen qué ven se midió cuánto, entre 48: 10,9 puntos a la nuestra y 2,7 a la de Google. O sea, una ventaja de los nuestros de menos de 8,2 puntos puede ser cosa del juez, y se dirá.

Se cuenta además, sin que mande: cuánto sube la de Google con nuestra forma de elegir, uno cualquiera de los 48 de cada una (la media de los 48, que tiene menos azar que coger el primero) y lo mismo en los 368.

Se mide una vez y se publica lo que salga.

## Añadido después de ver lo que salió, 06:34 UTC

Salió empate: 89,9 los de Google elegidos por la nuestra y 89,1 la página entera, 0,8 (−3,2 a 4,5). Pero la nuestra, sin abandonar ninguno, saca 93,2. Son cuatro puntos más que la página con las mismas notas, y eso no pasaba ni con la segunda red ni en los 368. Puede ser la suerte de una búsqueda o puede ser que abandonar cueste.

Para saberlo se hacen otras cuatro búsquedas de la página en los mismos 752 comienzos, y cuatro sin abandonar ninguno, con otro azar. **La cifra que manda sigue siendo la de arriba.** De esto se contará cuánto reconoce el juez de media en las cinco de cada manera, y la diferencia de esas medias con los de Google elegidos por la nuestra. Se escribe antes de hacerlas.

## Añadido a las 06:52 UTC: esas búsquedas no se hicieron

Se pararon a los once minutos, sin que hubieran dejado ningún resultado. Faltaban unas dos horas de máquina, y hacían falta para otra cosa. Además, ese mismo día se midió lo mismo para la página en otros 752 comienzos, y ahí abandonar no cuesta: 93,0 la página y 92,7 sin abandonar ninguno. Está en [`primer-intento/mismo-elector/`](../../primer-intento/mismo-elector/LEEME.md).
