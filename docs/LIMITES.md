# Límites

## Lo que no decimos

- Que sean las primeras ni las únicas. Las cuatro ideas de base son de otros ([AVISOS.md](../AVISOS.md)).
- Que «entiendan» o «quieran» algo. Son redes de entre 8.000 y 4,4 millones de números, buenas en una sola cosa.
- Que la que anda sea un robot. Vive en una física simulada.
- Que para andar o para levantarse haga falta una red. Dos marchas escritas a mano que se turnan, con 18 números cada una, lo hacen mejor ([RESULTADOS.md](RESULTADOS.md#contra-una-marcha-escrita-a-mano)).
- Que la que dibuja guste más que antes a las personas. Lo dicen revisores de IA, del mismo tipo que los que la guiaron. Tampoco que se la reconozca más: una red que solo ve la foto da un 90,6 % a la primera versión y un 92,2 % a la de ahora, un empate con 128 dibujos.
- Que PyTorch sea 2,5 veces más lento en general. Vale para la mejor versión de nuestra primera red de dibujos que conseguimos en PyTorch, en ese procesador y con esos lotes; con la de ahora, que es mayor, no se ha medido. Alguien que lo conozca mejor quizá le saque más.
- Que nuestro entrenador de letras sea más rápido que JAX. Hay una prueba con las dos versiones, pero no en igualdad de condiciones.

## Lo que se les da hecho

- **La que escribe**: qué forma toca (sus 128 números) y dónde empieza la primera célula. A las nueve placas del símbolo, además, una parcela de la que no pueden salir. Quitándoles el borde de fuera, sin volver a entrenarlas, el logotipo no sale ninguna de 64 veces; con él, las 64. Nunca practicaron sin ese borde, así que no sabemos si aprenderían a hacerlo ([`placas/`](../entrenamiento/placas/LEEME.md)).
- **La que anda**: al centro, la dirección de la luz; y un empujón del programa si se atasca. A la pata suelta, además, dónde está su cuerpo y un imán que engancha de cerca, y desde más lejos pasados 9 segundos.
- **La que caza**: las reglas, las distancias entre sitios, quién llega antes a cada uno, el terreno que le queda a la presa, la forma del mundo alrededor de cada sitio y que volver a una situación ya vista es perder el tiempo. Con esos datos, una regla escrita a mano ya gana 464 de 480.
- **La que dibuja**: dibujos que el juego de Google ya había dado por buenos. Los garabatos que nadie reconocería no están ni en la práctica ni en el examen; con los que Google descartó, a medio dibujo, acierta el 20 % en vez del 55,7 % (ver [RESULTADOS.md](RESULTADOS.md#la-que-dibuja)). Tampoco están los más complicados: los de más de 100 puntos o 24 trazos se quitaron al preparar los datos.

## Lo que no se ha probado

- En teléfonos ni tarjetas gráficas reales. Solo en los motores de Chrome, Firefox y Safari sin tarjeta gráfica.
- La que caza, contra personas.
- El motor de la que escribe, que en la página corre en la tarjeta gráfica (GLSL), solo se ha comparado con la red en un navegador sin tarjeta gráfica (`pruebas/navegador.test.mjs`).
- Entrenar otras redes de la que dibuja sin cada una de sus partes, como se ha hecho con las otras tres. En ella solo se han quitado la memoria y el ponerse nota, con la red ya entrenada. Entre la primera y la de ahora cambiaron a la vez el tamaño, las notas y la práctica, y no sabemos cuánto pone cada cosa. Sí que la red y la regla de elegir aportan las dos: con la regla de antes, a la red nueva la prefieren 308 veces de 383.
- Repetir casi todos los controles. Solo el del terreno, en la que caza, se ha entrenado varias veces. En los demás, cada red de comparación es un solo entrenamiento.
- Compararlas con los resultados publicados de otros. La que dibuja solo se compara con buscar el dibujo más parecido; la que escribe, con ella misma sin alguna de sus partes; la que anda y la que caza, además, con reglas escritas a mano por nosotros.

## Lo que no se puede repetir igual

- **Los entrenamientos.** En la que dibuja y en la que caza las semillas salieron del reloj. En la que escribe, los números de partida salieron del reloj y el azar de la práctica tenía semilla fija. En la que anda eran fijas. Y en todas, con varios hilos, cambia el orden de las sumas. Repetirlos da otra red parecida, no la misma. La que anda, repetida entera tres veces, salió peor: 0,68, 0,75 y 0,69 metros por segundo en vez de 0,90 ([qué cambia y qué no](LO-QUE-SALIO-MAL.md#repetida-tres-veces-salió-peor)). La que escribe, repetida dos veces, se cura parecido de media: a los 100 pasos, un 77 % las dos, y un 79 % la de la página. Pero llegan a 0,90 menos heridas, 432 y 406 de 2.304 en vez de 714, y al final aguanta mejor, un 70 y un 71 % en vez de un 63 %. La que caza, repetida tres veces, sale casi igual ([RESULTADOS.md](RESULTADOS.md#entrenadas-otra-vez-desde-cero)). La que dibuja no se ha repetido. Los exámenes sí se repiten igual, con dos salvedades. El de la que caza solo sale idéntico con el mismo compilador y el mismo tipo de procesador: compilado de otras dos maneras gana 474 y 476 de 480, en vez de 479. En el de la que escribe los casos empiezan iguales y se separan pasados unos cientos de pasos; las medias no cambian (ver [`entrenamiento/examen/`](../entrenamiento/examen/LEEME.md)).
- **El entrenador de los dibujos** necesita un procesador con AMX y bf16 (Intel Sapphire Rapids o posterior). El examen y el motor, no.
- **La base de la que caza** salió de tres arranques entre los que cambió el código. `desde-cero.sh` sigue la misma receta con el código final.
- **Las derivadas del entrenador de los dibujos** se compararon con la primera red ya entrenada, y no pasan la comprobación más estricta. El peor de los 60 bloques de números tiene un coseno de 0,9975 con PyTorch en 32 bits, y se pedía 0,999; la mediana es 0,9999. Casi todo parece redondeo de 16 bits: el error mediano, un 2 %, es menor que el de PyTorch con los mismos bits, un 3 %. Pero queda la derivada de un solo número, uno de los seis que ajustan la atención (hay uno por capa), con un 59 % de error en uno de los tres lotes, y no sabemos por qué.
