# Cómo está hecho

Cuatro redes pequeñas y, alrededor de cada una, las decisiones que hacen que baste con tan poco. Este documento cuenta esas decisiones y dónde están en el código. Las cifras, en [RESULTADOS.md](RESULTADOS.md).

## Lo común

- **Sin bibliotecas de aprendizaje automático.** Las redes y sus derivadas están escritas a mano en C++. PyTorch solo aparece para comprobar, para redondear a 6 bits los pesos de la que dibuja y en un intento abandonado. JAX, en otro.
- **El mismo código aprende y se enseña.** `cuerpo/entrenamiento/` y `decide/entrenamiento/` se compilan de dos maneras: con AVX-512 para entrenar y a WebAssembly para la página. No hay una segunda versión que pueda decir otra cosa.
- **Las derivadas se comprueban.** Un error en una derivada no da un fallo: da una red que aprende peor, y es muy difícil de ver. Por eso se comparan con diferencias finitas. En la que caza se hace en 64 bits, porque en 32 el redondeo tapa las derivadas pequeñas y la comprobación engaña. Ver `pruebas/gradientes.test.mjs`.
- **Se mide jugando, no por la pérdida.** En la que caza hubo redes que calculaban mejor cuánto faltaba y cazaban peor. Cada pieza tiene su examen. En tres son casos que no ha visto; en la que escribe, las mismas letras que aprendió, con otro azar y otras averías.

## La que escribe

`entrenamiento/nca.cpp`. Un autómata celular neuronal. La hoja son 40 × 40 células. Cada una guarda 16 números y en cada paso mira los suyos y los de sus ocho vecinas, los pasa por la misma red y se cambia un poco. Todas llevan el gen de su letra, pero ninguna sabe en qué sitio de la hoja está ni ve más allá de sus vecinas.

- **Un gen por letra.** La red es común (8.320 números). Lo que cambia de una letra a otra son 128 números que se suman a la capa del medio (`Par::G`). Por eso todas las formas caben en tan poco, y por eso se pueden mezclar dos letras. Dar a una sola red un código por imagen no es idea nuestra: ver Hernandez Ruiz y otros (2021), en [AVISOS.md](../AVISOS.md).
- **Memoria larga.** No se entrena siempre desde la semilla. Pasado el principio, hay 16 hojas por forma que siguen vivas de una vuelta a la siguiente, así que la red aprende a mantener la letra, no solo a hacerla (`X`, el depósito). En el paso 2.000, sin tocarla, coincide en un 80 %; sin memoria larga, en un 34 %.
- **Averías.** A las hojas que mejor van se les borra un círculo antes de seguir. Así aprende a repararse. Las 5.000 primeras vueltas van sin averías ni memoria larga: si se rompe una hoja que aún no hace nada, la letra puede quedarse muerta para siempre (ver [LO-QUE-SALIO-MAL.md](LO-QUE-SALIO-MAL.md)). Desde ese punto se entrenaron otras dos redes, para quitar una cosa cada vez. Cien pasos después de arrancarle un trozo, la letra coincide en un 79 % en la red de la página, en un 69 % sin averías y en un 53 % sin averías ni memoria larga. Si nadie la toca, la de la página se conserva peor en el paso 2.000 que la que no vio averías, 73 % frente a 80 %. Pero no se puede achacar a las averías: las dos repetidas desde cero, que también las vieron, se quedan en el 80 y el 84 %.
- **El símbolo, en nueve placas** (`placas/`). De una pieza, la red no sacaba limpio el logotipo: un parecido de 0,83 recién crecido, y ninguna de 64 veces llegaba a 0,90. Seguir entrenándola no lo arregló. Se partió en sus nueve placas, cada una con su célula, sus 128 números y su parcela, sin tocar la red común ni las demás formas. Recién crecidas llegan las 64 veces. Con una herida, 1.900 pasos después, 55. La parcela es una ayuda grande: ninguna placa puede salir de la suya, y juntas forman la silueta del logotipo, un poco más ancha. Quitándoles ese borde de fuera, con el que siempre practicaron, no llega ninguna de las 64.
- **Solo se calcula lo vivo.** En cada paso se apunta qué células cambian y la ida y la vuelta trabajan solo con esas (`Tape::idx`).
- **Paso normalizado por bloque.** Los cuatro bloques de números tienen gradientes de tamaños muy distintos tras 66 pasos. Cada uno se normaliza por separado antes de Adam.

## La que anda

`cuerpo/entrenamiento/`. Un núcleo y hasta seis patas de tres tramos, en una física propia.

- **Una red por pieza, la misma en todas** (`red.h`). 8.690 números. Lee 32 sentidos, su memoria de 24 números y la memoria de las piezas que toca. Saca su memoria nueva y dos ángulos. Con dos patas o con seis, la red no cambia de tamaño.
- **El rumbo, solo en el centro** (`mundo.h`, `sabe`). A las patas no se les dice hacia dónde ir. Se lo tiene que contar el centro, de pieza en pieza, 30 veces por segundo. En una pata suelta lo sabe su primer tramo.
- **Aprender a contárselo imitándose** (`entrena.cpp`, `-maestro`). Primero practica con el rumbo dicho a todas y sin hablarse. Luego se quita el rumbo a las patas, y durante un rato la red imita a la que era antes: los movimientos ya los sabía, le faltaba el mensaje. Con las mismas decisiones y sin imitarse, va a 0,00 metros por segundo en vez de 0,95.
- **Física en coordenadas máximas** (`cuerpo.h`). Cada pieza es un sólido suelto y las articulaciones son fuerzas que las juntan. Es más caro que lo habitual, pero arrancar una pata es solo dejar de aplicar una unión, y volver a ponerla, aplicarla otra vez.
- **Dieciséis mundos a la vez en cada instrucción** (`vec.h`). Los datos van ordenados por mundo, así que física, red y derivadas avanzan en tandas de 16. En el navegador, en tandas de 4 con el mismo código.
- **Aprender hacia atrás en el tiempo** (`entrena.cpp`). PPO con memoria: el gradiente cruza varias decisiones y también las piezas vecinas.
- **Red con memoria, y premios repartidos.** Premia avanzar hacia donde se pide y castiga caer, arrastrar las rodillas y los gestos bruscos. Las patas sueltas practican en sus propios mundos y se puntúan aparte.
- **Dificultad que sube.** Empieza en llano y sin empujones, que llegan poco a poco. Patas rotas hay desde el principio, y cada vez más.
- **Dos marchas escritas a mano, para comparar** (`controles/marcha-18/`). Una onda por pata y 18 números cada una, con el mismo examen. Una manda de pie y la otra mientras el cuerpo está volcado. En llano van a 1,04 metros por segundo, y la red, a 0,90. De 192 cuerpos volcados dejan de pie y andando a 189, y la red, a 184 (`controles/volcada/`). Y con una fórmula de 14 números en cada pata suelta se vuelven a montar 100 de 100 veces, en 9,6 segundos de mediana; la red, 100 en 6,7 (`controles/montarse/`). Así que andar, levantarse y volver a montarse no son el mérito. Lo que la red resuelve es hacerlo todo con los mismos números en cada pieza, sin un reloj común y sin que las patas sepan adónde van ni cuáles faltan.
- **Rodillas cruzadas.** El mismo programa parte de la red que anda, hace que todas las rodillas doblen al revés de lo que se les pide y sigue. La página reproduce ese entrenamiento, porque practicando en directo, con el motor de la página, no llegaba a mejorar (ver [LO-QUE-SALIO-MAL.md](LO-QUE-SALIO-MAL.md)).

## La que dibuja

`dibujo/fuente/`. Un transformer de 6 capas y 256 de ancho que lee un dibujo punto a punto y decide el siguiente.

- **Una sola red para mirar y para dibujar.** Unas veces entrena sabiendo qué es el dibujo y otras no. A ciegas, adivina. Con una idea dada, la dibuja. Tu trazo se lee una vez y los cientos de finales parten de esa misma lectura.
- **Entrenador propio** (`entrenador/`). C++ para una red y un procesador concretos: matrices con AMX en 16 bits, el resto en AVX-512, los dibujos seguidos y sin relleno. Las derivadas se compararon con las de PyTorch en 32 bits (ver [LIMITES.md](LIMITES.md)).
- **Aprender qué es un buen dibujo** (`noche/`). Los garabatos de internet son buenos y malos, y la primera red los imitaba a todos. Revisores de IA, no personas, pusieron nota a ciegas a 39.552 dibujos, en cuatro tandas. Una red aparte aprendió a puntuar como ellos. Con las dos primeras tandas (18.944 dibujos) llegó a una correlación de 0,70 con notas que no había visto, y así puntuó los 20,2 millones de aprender. Dentro de cada cosa, el 25 % mejor se marca como bueno, el 35 % siguiente como regular y el resto como flojo. La que dibuja ve esa marca en tres de cada cuatro dibujos, y así después se le puede pedir uno bueno.
- **Practicar con lo suyo** (`noche/ronda.sh`). Termina miles de comienzos muchas veces. Los puntúa otra red mayor, que parte de la propia red que dibuja y aprendió a poner nota con tres tandas (0,73) y luego con las cuatro (0,74). La que dibuja sigue aprendiendo con sus finales, los mejores marcados como buenos, mezclados con dibujos de personas. De sus finales solo cuenta lo que añadió ella, no el comienzo. Son dos vueltas y 1.252.361 finales.
- **Seis bits por número** (`motor/exporta.py`). Al redondear cada número se corrigen los que faltan de la fila, según lo que de verdad entra en cada capa. La red baja de 17,7 MB a 4,6, contando que la página la lleva como texto.
- **Motor en C** (`motor/motor.c`). Aritmética de 8 bits en WebAssembly, con cuatro versiones según lo que tenga el procesador. Las cuatro dan los mismos bits de salida, así que un dibujo con la misma semilla sale igual en todas partes.
- **Se juzga antes de enseñar** (`motor/trabajador.js`, `Busca`). En cada punto dice qué nota espera que tenga el dibujo cuando lo acabe. Con eso empieza 48 de su idea favorita, a medias abandona los que prometen menos y sigue por varios caminos los que prometen más. Los ocho con mejor nota los vuelve a leer enteros sin saber qué eran, y suma a la nota lo que los reconoce. Solo con la nota, algunos salían bonitos y no se entendían. No es la manera con la que más se la reconoce: con la misma red, hacer 32 y quedarse con el que mejor reconoce da un 89,6 %, y esta, un 82,1 %. A los revisores de IA de la prueba a ciegas les gusta más esta, 309 veces de 380.

## La que caza

`decide/entrenamiento/`. Tres cuerpos a la mitad de velocidad que su presa, en un mundo de hexágonos que cambia cada vez.

- **La red valora y la búsqueda decide** (`cerebro.h`, `arbol.h`). La red mira el mundo y dice qué jugada le gusta y cuántos turnos faltan (cada uno son 0,2 segundos). La búsqueda usa eso para imaginar 1.200 futuros y elegir. La red sola gana 38 partidas de 480 si cada cuerpo elige por su cuenta y 447 si valora de golpe todas las jugadas de las tres, a un solo movimiento. Con la búsqueda, 479. La misma búsqueda con una regla escrita a mano en vez de la red gana 440, y 462 si la regla dice también qué jugadas mirar primero. Mezclándolas, las preferencias de la red con el valor de la regla ganan 470, y al revés, el valor de la red sin preferencias, 446 (`resultados/rivales/`). Una regla que elige de golpe la mejor jugada de las tres, sin búsqueda, gana 464 y tarda más en cazar (`mano.h`).
- **Elegir qué se le enseña** (`cerebro.h`, `mira`). La red no ve el mundo en bruto: para cada sitio recibe las distancias, quién llega antes y el terreno que le queda a la presa. Ese último dato ayuda. <!--terreno-->Las que reciben el dato ganan 479, 473, 480 y 480 partidas de 480; las que no, 409, 415 y 398.<!--/terreno-->
- **Tres que mueven a la vez, buscadas de una en una.** Si las tres eligen a la vez hay hasta 343 jugadas. Decididas una detrás de otra dentro del árbol, cada paso tiene como mucho 7.
- **Promediar lo que queda, no los turnos.** El valor es 0,965 elevado a los turnos que faltan. Un futuro que acaba en captura cuenta aunque otros muchos no acaben.
- **No repetir.** Quien caza bien nunca necesita pasar dos veces por la misma situación. Con esa regla en la búsqueda gana 479 partidas de 480; sin ella, 396.
- **Un examen con la respuesta exacta** (`exacto2.h`). El juego se resuelve entero hacia atrás, unos 140 millones de situaciones por mundo. Esa solución mueve a la presa en el examen y dice cuánto se tardaría jugando perfecto. No se usó para entrenar esta red. Sí en una prueba anterior, para saber si le cabía el juego y qué información darle. De ahí salió darle el terreno. Esos pesos se tiraron.
- **Afinar sin estropear.** Seguir con la red entera no la mejoró en ninguno de los siete intentos. Congelar el tronco y afinar primero la salida que elige jugada, y luego la que calcula el tiempo, la mejoró (`SOLO=1`, `SOLO=2`).

## La obra

`web/`. Una sola página, sin más dependencia que la tipografía, que se carga de Google Fonts. Las células de la portada las calcula la tarjeta gráfica con la misma red (WebGL2). Los otros tres motores corren en hilos aparte. `obra.js` pasa las mismas células de una pieza a la siguiente sin cortes. `calma.js` trocea lo pesado y lo hace en los huecos que deja el navegador, para que preparar una pieza no dé un tirón en la que se está viendo.
