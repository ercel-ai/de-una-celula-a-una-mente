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

La primera versión de este repositorio decía que buscar sin la red no ganaba nada. Lo que se había medido era buscar con una red de números al azar, que solo mete ruido. Con una regla escrita a mano en su lugar, la misma búsqueda gana 440 de las 480 partidas. Y a esa regla le faltaba algo que la red sí tenía: decir qué jugadas mirar primero. Estaba programado y no contamos lo que daba hasta que lo encontró un juez de IA, otra sesión que solo revisaba: 462.

Y tampoco era ese el mejor rival. Una regla parecida pero sin búsqueda, que elige de golpe la jugada de los tres que más terreno le quita a la presa, gana 464. Buscar con ella no la mejora. La red sigue ganando más, 479, y más deprisa. Pero la diferencia es esa, no todo o nada.

Ni siquiera esa era la última. La que escribimos luego para el mundo grande, que mira qué contestará la presa, gana aquí 476 con el mejor de cuatro ajustes. En este examen se queda a 3 partidas de la red, que es un empate. En otros 30 mundos, a 13: 464 contra 477.

Al repartir el mérito entre las dos partes de la red volvimos a correr. Con sus preferencias y el valor de la regla gana 474, y con su valor y ninguna preferencia, 446. Escribimos que lo que más ponía eran sus preferencias. Faltaba una mezcla, su valor con las preferencias de la regla, y la midió un revisor de IA: 478. No se puede decir cuál de las dos pone más.

La lección: antes de decir que algo es imprescindible, poner en su lugar el mejor sustituto barato que se nos ocurra, no ruido.

En bruto: `decide/entrenamiento/medidas/` y `resultados/rivales/`.

## El reloj engañó a una comparación

A la que caza se le da calculado el terreno que le queda a la presa. Para saber cuánto pesa ese dato se entrenó otra igual sin él, con los mismos minutos. Ganó 266 partidas de 480 y se publicó que el dato decidía mucho. Pero la máquina iba cargada: en dos de las cinco fases esa red dio 270 y 130 pasos, y la de la página, 1.090 y 480. Repetida con los mismos pasos gana 409. Otras dos, solas en la máquina, ganan 415 y 398, y la última practicó más partidas que la de la página. Las cuatro que sí reciben el dato, contando la de la página, ganan 473 o más. Unos dos tercios de aquella diferencia eran entrenamiento de menos.

La lección: al comparar se igualan los pasos, no los minutos. Y un solo entrenamiento de cada clase no basta para decir cuánto pesa algo.

Registros: `decide/entrenamiento/registros/medir/sin-terreno-igual.txt` y `resultados/desde-cero/`. La medida que no valía: `decide/entrenamiento/medidas/sinterreno/`.

## Creímos saber qué arregló la pata suelta

En la primera versión, durante doce minutos una pata suelta avanzaba a 6 milímetros por segundo. Se puntuó a las patas sueltas aparte de los cuerpos que andan y llegó a 0,33 metros por segundo. Parecía la causa. Pero a la vez habían cambiado el premio y los castigos de la pata, cuántos mundos había solo con patas sueltas y cinco ajustes más. Al repetirlo desde cero quitando solo la puntuación aparte, la pata también aprendía. No sabemos qué lo arregló, ni si bastaba con más tiempo.

La lección es cambiar una cosa cada vez, y repetir desde cero antes de contar una causa.

Registros: `cuerpo/entrenamiento/registros/fallidos/` (x, i, j), `k.log` y `ensayos/junta.log`.

## Aprender en directo en el navegador

La idea era que la criatura volviera a aprender a andar delante de ti al cruzarle las rodillas. Probado con el mismo motor de la página: al cruzárselas a la primera versión caía de 0,70 a 0,3 metros por segundo, y en un minuto de práctica no remontaba, acababa en 0,2. Así que se grabó el entrenamiento de verdad y la página lo reproduce, y así se dice.

Registros: `cuerpo/entrenamiento/registros/fallidos/vivo*`.

## Los mensajes sobraban

En la primera versión, al cortar los mensajes entre piezas la red casi se paraba. Parecía la prueba de que hacían falta. Se entrenaron otras dos redes desde cero, 64,9 millones de decisiones cada una, una con mensajes y otra sin ellos. La que nunca se habló andaba igual, 0,97 metros por segundo contra 0,95, y aguantaba mejor perder una pata, 0,83 contra 0,78. A cada pieza se le decía hacia dónde ir, así que hablarse no servía de nada.

En vez de contarlo de otra manera se cambió el problema: el rumbo solo lo sabe el centro. Ahora otra red que nunca pudo hablarse no va a ninguna parte, y la que sí puede, con las mismas decisiones, va a 0,95. Es un entrenamiento de cada tipo.

La primera versión, entera: `cuerpo/entrenamiento/version1/`. Las medidas: `cuerpo/entrenamiento/registros/medidas_nuevas/d_primera.json`.

## Para andar no hacía falta una red, ni para levantarse, ni para volver a montarse

Un crítico de IA propuso comparar a la que anda con una marcha escrita a mano. La primera, de 13 números, andaba en llano tan bien como la red, pero la mitad de los cuerpos se paraban al perder una pata, y parecía que ahí ganaba la red. No era justo: esa marcha nunca había practicado sin una pata, y la red sí. Dejándola practicar lo mismo, aguanta igual o mejor. Con 18 números y pidiéndole que vaya erguida, anda a 1,04 metros por segundo contra 0,90 en llano, y a 1,00 contra 0,76 recién perdida una pata.

Entonces dijimos que lo suyo era levantarse, y nos equivocamos dos veces más. La primera, al medir: contando solo la velocidad, una marcha que había practicado volcada empataba con la red, 186 contra 187 de 192, porque avanzaba de espaldas. Exigiendo además estar de pie, eran 8 contra 184, y la mejor de las marchas, 27. La segunda, al comparar: otro revisor de IA vio que esas 27 empezaban solo inclinadas y que la marcha erguida nunca había practicado volcada. Dejándola practicar lo mismo, con sus 18 números se levanta 171 veces de 192, aunque entonces se atasca en las cuestas. Y con dos marchas que se turnan, una de pie y otra mientras el cuerpo está volcado, son 189, sin perder nada de lo que ya andaba. La red, 184.

Quedaba volver a montarse, y escribimos que con una fórmula no lo habíamos intentado. Lo intentó un juez de IA: 98 de 100. Buscando bien sus números, son 100 de 100, igual que la red. Tarda más, 9,6 segundos de mediana contra 6,7.

Lo que queda de la red es cómo lo hace. A las fórmulas se les da un reloj común, el rumbo en todas las patas y cuáles faltan. La red no tiene ni el reloj ni la lista, y el rumbo solo se le dice al centro. Se le dice también cuántas patas le quedan, sin decirle cuáles, y al primer tramo de una pata suelta, dónde está su cuerpo. Lo demás se lo cuentan las piezas entre ellas, con los mismos números en cada una. Eso es lo que decimos de ella.

Los programas y las medidas: `cuerpo/entrenamiento/controles/`.

## Repetida tres veces, salió peor

La que anda se volvió a entrenar desde cero tres veces en otra máquina, con las mismas órdenes; las dos últimas, además, con otra semilla. Van a 0,68, 0,75 y 0,69 metros por segundo. La de la página, a 0,90. También aguantan peor recién perdida una pata: casi se paran 6, 31 y 21 cuerpos de 192, y en la de la página ninguno. A los 40 millones de decisiones las cuatro iban a la par, aunque la tercera repetida venía de muy atrás: entre los 20 y los 25, a 0,41 de lo pedido, y la de la página, a 0,70. Desde ahí la de la página fue casi siempre por delante, y al acabar la primera fase, a los 64,9, la diferencia ya estaba. No sabemos por qué. La red de la página es la mejor de cuatro tiradas, no la que sale siempre.

Hay cosas que sí salen siempre. Las cuatro se paran si se les cortan los mensajes. Y las cuatro se levantan si empiezan volcadas: 184 cuerpos de 192 en la de la página y 177, 160 y 159 en las otras.

Pesos, registros y exámenes: `resultados/desde-cero/anda-1/`, `anda-2/` y `anda-3/`.

## El entrenador no podía ver un número roto

Al ordenar el código de la que anda apareció un fallo que llevaba ahí desde el principio. La física comprueba si alguna criatura ha acabado con un número imposible (NaN) y, si es así, la aparta. Pero para ir más deprisa se compilaba con una opción, `-ffast-math`, que deja al compilador suponer que esos números no existen, y quitaba la comprobación. Metiendo uno a propósito, 10.803 de los 10.805 números que se entrenan quedaban rotos sin un solo aviso. Con `-fno-finite-math-only`, ninguno, y tarda lo mismo.

No afectó a la red de la página: sus pesos no tienen ninguno, y uno solo los habría roto casi todos. La que escribe ya se compilaba con esa opción. Los tres entrenadores de la que caza tenían el mismo fallo, y tardamos más en verlo: lo encontraron otras sesiones repasando este repositorio. Ya está corregido, y sus pesos tampoco tienen ninguno.

En el código: `cuerpo/entrenamiento/mundo.h` (`acaba`) y `entrena_todo.sh`.

## Quitarles el rumbo a las patas, a la primera, no funcionó

Sin decírselo desde el primer día, a los 5 millones de decisiones no se movía. Quitándoselo de golpe a la que ya andaba, cayó a 0,11 de lo que se le pedía. Imitando a la que era antes funcionó, pero no a la primera: en un intento, por un fallo nuestro, las patas sueltas tampoco sabían el rumbo; en el siguiente, al acabar de imitar empezó a olvidar y bajó de 0,71 a 0,49. Se volvió al punto bueno y se siguió con pasos más cortos, sin dejar nunca de imitar del todo.

Registros: `cuerpo/entrenamiento/registros/centro/` (`desde_cero_con`, `con`, `hab`, `hab2`, `pru`).

## A todos los centros se les decía dónde está la luz

Enseñábamos que la que anda podía con cuerpos de varios centros que nunca había practicado, y era verdad solo a medias: a cada centro se le decía dónde estaba la luz, así que no tenían nada que contarse. Lo señaló un jurado de IA. Con uno solo viéndola, de los 159 cuerpos sorteados con varios centros andaban 5.

Escribimos qué contaría como éxito y volvimos a entrenar. Con cuerpos de hasta tres centros no bastó: el de seis en fila andaba en 130 de 192, y en 152 con mejor receta. Al meter los de cuatro llegó a 190. Lo que creemos es que con tres a ningún centro le toca oír el aviso de otro que tampoco ve la luz y pasárselo a un tercero. Es un entrenamiento de cada tipo, así que no está demostrado.

Tampoco salió todo. Si se la vuelca, la red nueva se levanta 342 veces de 384, y la de siempre, 361. Habíamos escrito que para sustituirla tenía que llegar a 175 de 192, que aquí son 350. Por eso va aparte. El criterio, las seis tandas y sus medidas, en [`cuerpo/entrenamiento/libre/cadena/`](../cuerpo/entrenamiento/libre/cadena/LEEME.md).

## Correr al principio contaba como saber andar en tres

Para el suelo roto se escribió antes qué se iba a medir, y aun así hubo que corregirlo tres veces mientras se practicaba en otros terrenos. Está todo con su hora.

- **El premio pagaba más por moverse poco que por llegar.** Se corrigió esa misma tarde.
- **Los metros se contaban desde la salida.** Al soltarle las patas ya llevaba buena parte del camino hecho, así que se premiaba correr antes, no andar en tres. Ahora el reloj y los metros empiezan cuando se suelta la última. Como a la fórmula se la había puntuado con la cuenta vieja, se volvieron a buscar sus dos juegos para cuando faltan patas. Aun así, los que más cruzaban en otros terrenos eran los de la búsqueda vieja, y son los que se examinaron.
- **La fórmula tenía fallos, y eran nuestros.** Daba el paso de lado mal orientado, y panza arriba movía las patas por su número y no por su orden. Los encontraron otras sesiones que revisaban a la contra, y se arreglaron a su favor.
- **Copiar a la fórmula le quitó las tres patas.** Aprendió de ella a pasar las grietas, pero en tres patas pasó de cruzar 159 de 384 a cruzar 8. Lo recuperó practicándolo. Esto no lo vimos aquel día: salió al examinar otra vez las redes guardadas para este repositorio.
- **Un comentario se comió parte del premio.** En el programa, tres líneas quedaron dentro de un comentario, y a las patas sueltas se las premiaba como si siguieran montadas. Tampoco se vio hasta reescribirlo, y no sabemos si estaba en todas las tandas.

Practicando con tres patas, a la red se le olvidaron las grietas: con todas las patas cruzaba 18 de 192, y la fórmula, 80. Se le pusieron de guía dos de sus versiones anteriores, una para cuando está entera y otra para cuando le falta alguna pata. No se reparten por el suelo, porque ella no sabe cuál es hasta que lo pisa. Volvió a 83.

Y al elegir se saltó una regla propia. La red que se quedó falla una de las tres condiciones escritas: 17 cuerpos menos en la segunda pregunta, cuando el tope eran 10. (Con los pesos sin redondear es uno: tan poco dice esa cuenta.) Por eso el examen midió también a la otra. La segunda pregunta la ganaban las dos. La primera, con la otra, la habría ganado la fórmula, 24 a 2, y con la elegida es un empate, 24 a 11 ([las cifras](resultados/la-que-anda.md#por-suelo-roto)).

Todo, en [`cuerpo/entrenamiento/terreno/`](../cuerpo/entrenamiento/terreno/LEEME.md).

## Una sola red para todo no salió

Doce entrenamientos intentaron que una misma red cruzara el suelo roto, llevara cuerpos de varios centros y siguiera levantándose. La que más cerca se quedó hace las tres cosas peor. En la carrera de la película, con sorteos de prueba, llegaba a la meta 56 veces de 80, y la que lleva la página, 86 de 96. Con seis centros en fila andaba en 37 cuerpos de 48; la que practicó solo eso, en 190 de 192. Por eso la que anda lleva varias versiones de la misma red.

## Fuera de su mundo se hundía

La red que caza 479 de 480 aprendió en mundos de unas 150 casillas. Al llevarla a otros mayores, con más cazadoras, se hundió: contra sí misma cazaba 2 partidas de 16, y la regla escrita a mano, 16 de 16. No había aprendido a cazar, sino a cazar ahí.

Se entrenó otra desde cero, y la primera, de 24 minutos, aprendió a huir mejor que a cazar: 1 de 16. Aprendió de verdad al darle 32 medidas del conjunto y buscar a fondo solo en una de cada tres jugadas. Cuando ya ganaba a nuestra regla, antes de presumir buscamos una regla mejor, que mira qué contestará la presa. Contra la misma presa cazaba 143 de 240, y la de antes, 99. Tampoco bastó: un jurado de IA vio que no la habíamos afinado como a lo nuestro. Comparando 256 jugadas en vez de 16, y con otro peso, caza 173. Se buscó dos veces por separado, en otros mundos, y salió el mismo ajuste. Es la que se cita. Las cinco tandas y lo que dio cada una, en [`decide/entrenamiento/grande/`](../decide/entrenamiento/grande/LEEME.md).

## Nadie había intentado ganarle de verdad

En el mundo grande, a la presa la movía la misma red que la persigue. Lo señalaron tres jueces de IA: así no se sabe si alguien que solo quisiera escaparse le encontraría el punto flaco. Se entrenó a una presa solo para eso, y lo encontró: de 240, la red caza 177 en vez de 211. A la regla le pasó lo mismo con la suya, 132 en vez de 173.

La primera receta no sirvió. La presa imaginaba lo que harían las cazadoras, y ellas pensaban siempre a fondo: en 20 minutos no aprendió nada. Funcionó buscar lo peor que le podía pasar y dejar a las cazadoras pensar la cuarta parte en ocho de cada diez partidas, porque así caben más partidas.

Y no todo lo que salió nos conviene. Contra la presa que estudió a la red, la red y la regla empatan. La red no ha vuelto a practicar contra ella.

En [`decide/entrenamiento/grande/presa/`](../decide/entrenamiento/grande/presa/LEEME.md).

## La ventaja sobre PyTorch era la mitad

El primer intento con PyTorch se dejó al minuto 17 y se escribió un entrenador a medida. Luego se comparó con aquel intento: 2.533 dibujos por segundo contra 463, cinco veces más. Las dos versiones iban solas en la máquina y con los mismos lotes, y aun así no era justo: uno estaba afinado a fondo y el otro era un primer borrador.

Se le dio a PyTorch lo mismo que al nuestro: cuatro procesos, compilación, 16 bits y páginas grandes. Subió a 813, y el programa propio, medido en las mismas vueltas, dio 2.046. Son 2,5 veces, y es lo que se dice ahora. Todo eso es con la primera red. Con las siguientes, que son mayores, no se ha repetido.

La lección es la misma que con la que caza y con la que anda: el rival hay que afinarlo tanto como lo propio.

Registros: `dibujo/registros/entrenamiento/ritmo/2/`. Los programas: `dibujo/fuente/entrenador/pytorch/`.

## Adivinaba bien y dibujaba flojo

La primera red de los dibujos acertaba con medio dibujo el 54,5 % entre 256 cosas, y con eso la dábamos por buena. Pero lo que se ve en la página es lo que dibuja. Mirados sin decir de quién eran, seis de cada diez finales suyos salían flojos: las piezas mal puestas, las ruedas cruzadas. El examen medía adivinar, que es lo fácil de medir.

Había aprendido de todos los garabatos por igual, los buenos y los malos, y nadie le había dicho cuál era cuál. Revisores de IA, no personas, pusieron nota a 39.552 dibujos en cuatro tandas. Otra red aprendió a puntuar como ellos y, con las dos primeras, puntuó los 20,2 millones de dibujos de aprender. La segunda red se entrenó desde cero sabiendo cuáles eran buenos, y luego practicó con sus propios finales. Adivina casi igual, un 55,7 %, pero en una prueba a ciegas, preparada antes de que existiera por otra sesión que no la entrenó, los flojos bajan del 60 al 7 %. En la comparación que hizo quien la entrenó, con 256 comienzos de personas, bajan menos, del 57 al 16 %, y siete de los 87 que salían bien pasaron a salir flojos.

Tres cosas no las arregló. Que se la reconociera siguió empatado, un 90,6 y un 92,2 %. Las bicicletas siguieron saliendo mal. Y los que la guiaron y los que la juzgan son revisores de IA del mismo tipo: puede que les guste por parecerse.

En bruto: `resultados/a-ciegas/` y `dibujo/registros/noche/`.

## Bonitos, pero no se entendían

La segunda red se pone nota. Al principio la página enseñaba sin más el dibujo con mejor nota, y la red que solo ve la foto reconocía el 75,1 %, menos que con la primera, el 82,3 %. A veces elegía dibujos bien hechos que no parecían lo que tenían que ser. Ahora los ocho con mejor nota los vuelve a mirar sin saber qué eran, y cuenta también si los reconoce: 82,1 %.

Después, con la regla ya cerrada, hicimos la prueba que faltaba: la misma red, eligiendo como la primera, sin nota y quedándose con el que mejor reconoce de 32. Llega al 89,6 %. Con la nota se la reconoce menos que con esa regla. Lo que mejora es lo que dicen los revisores de IA: en la prueba a ciegas, que son otros dibujos, prefieren los de la regla nueva 309 veces de 380. Son dos cosas distintas, y en una versión anterior de este repositorio las contamos como una.

Registros: `dibujo/registros/noche/juez/`.

## Buscando el premio, hacía trampas

La segunda red elegía bien y dibujaba regular: a la primera se le reconocían 65 de cada 100 dibujos. Para arreglarlo practicó con premio. Terminaba 16 veces cada comienzo, otras redes puntuaban los 16, y ella aprendía a repetir los mejores y a evitar los peores.

La primera tanda la rompió en cinco minutos un fallo del programa, y no quedó apuntado cuál: la nota media cayó de 1,8 a 0,6. Con el fallo arreglado, los coches y los dragones mejoraron, pero las bicicletas no. Una red que busca premio encuentra lo que sube el premio, y eso no siempre es dibujar mejor. Le puso a las bicicletas una caja vacía en medio, ni manillar ni sillín, y la red que puntúa le daba buena nota. Tapado ese truco, algunas salieron con tres manillares.

Los dos se vieron mirando los dibujos, no las cifras: la nota y el premio subían. Se paró, revisores de IA pusieron nota a 512 bicicletas cada vez, con el truco dentro, y la que puntúa aprendió de esas notas antes de seguir. De nueve tandas se tiraron cuatro. Después, el juez de fotos reconocía 36 bicicletas de 40 al primer intento, y antes, 17.

Quedó un precio, que se cuenta en el apartado siguiente. Y no hemos buscado si hay más trucos en otras cosas.

Registros: `dibujo/registros/premio/`. Los programas: `dibujo/fuente/premio/`.

## Se entendía mejor y dibujaba siempre lo mismo

Nada en el premio pedía variedad. La red que salió de practicar con él, la tercera, se entendía mucho mejor, y si se le pedían doce bicicletas, hacía doce casi iguales. Lo sabíamos, y estaba escrito en letra pequeña. Un jurado de IA pidió doce bicicletas, las vio iguales y lo apuntó entre los fallos.

Arreglarlo costó cuatro tandas. Practicar un poco más dejándola suelta la hizo variar más y entenderse menos: se tiró. Partiendo de la mitad de sus números y la mitad de los de la segunda red, con premio por variar, volvió la variedad en casi todo menos en las bicicletas, que eran nuevas y todas iguales entre sí. Se siguió con el premio por variar contando el doble en ellas, y luego se mezcló otra vez con la tercera. Así recupera casi dos tercios de lo perdido al primer intento, y un tercio eligiendo entre 48. No está arreglado del todo.

En bruto: `dibujo/registros/variedad/` y `resultados/variedad/`.

## El juez decía que ganábamos a Google

Con la tercera red, al primer intento, el juez de fotos reconocía 84 de cada 100 dibujos nuestros y 76 de los de sketch-rnn, la red de Google. Los revisores que eligen entre dos dibujos decían lo mismo. En una versión de la obra se llegó a poner que ganaba también a la primera.

Pero la red había practicado con el premio de otro juez de fotos, que aprendió de la misma colección de dibujos, y con las notas de revisores como esos. Además, las fotos con las que se premiaba llevaban el mismo grosor de trazo que las del examen, y el protocolo pedía otro. Así que se hizo otra pregunta, a revisores nuevos: qué ves aquí, sin decirles de quién era ni qué tenía que ser. Aciertan 77 de cada 100 nuestros y 75 de los suyos. Es un empate, y es lo que se dice. Eligiendo entre 48 sí gana, también así: 82 a 71. Con la cuarta red pasa lo mismo: el juez dice 89 a 76, y los revisores que dicen qué ven, 79 a 75, otro empate.

No sabemos si la ventaja que da ese juez viene del premio. También le pone de más a la red anterior, que no practicó con él, y a los dibujos de las personas.

En bruto: `resultados/primer-intento/nombres-a-ciegas/`.

## Premiar lo natural empeoraba los dibujos

Con la primera red pasó algo parecido. Hacía varios intentos y enseñaba el mejor, y al elegir se premiaba también que el dibujo le hubiera salido natural. Parecía sensato. Una red aparte, que solo ve el dibujo acabado, dijo lo contrario: con esa regla reconocía el 75 %, y sin ella, el 82 %. Se quitó.

Registros: `dibujo/registros/juez/`.

## Seguir reconociéndose no es curarse

A los 1.900 pasos de arrancarle un trozo se reconocían 81 letras de cada 100, y lo contábamos como prueba de que se rehacen. Faltaba preguntar cuántas se reconocían recién heridas, antes de que la red hiciera nada: 89. Con esa medida la letra aguantaba, no mejoraba. Lo que sí volvía era la forma: en cien pasos el parecido subía de 0,60 a 0,79, y luego se iba perdiendo. En las dos repetidas desde cero, las que se reconocen ni suben ni bajan: 88 de cada 100 recién heridas y 88 al final.

La red de ahora se duerme al acabar, así que no lo pierde: 91 recién heridas y 94 al final. La subida es pequeña, y se sigue diciendo con las dos cifras al lado.

Los casos: `entrenamiento/examen/base_con.csv.gz` y `entrenamiento/sueno/oficial/`.

## Romper las letras antes de tiempo las mata

La primera red con el logotipo se entrenó con averías desde el principio. Algunas letras se apagaron y no volvieron a encenderse: borrarle un trozo a una hoja que aún no sabe crecer no enseña nada. Tras 2.800 vueltas el error seguía en 0,085. Se empezó otra vez, con 5.000 vueltas sin averías antes de la primera, y en la misma vuelta iba ya por 0,02.

Es una tirada de cada una. La red anterior, con menos formas y sin el logotipo, sí arrancó con averías desde el principio, aunque más despacio.

Registros: `entrenamiento/registros/intento-fallido/` y `entrenamiento/examen/orden_*.csv.gz`.

## Practicar de vieja no la hizo durar más

La letra crecía hasta un parecido medio de 0,91. Herida, en cien pasos volvía hasta 0,79, no del todo, y luego se iba deformando: a los 2.000 pasos estaba en 0,64. Sin herirla también bajaba, hasta 0,72. Al practicar casi nunca llega a esa edad, así que se probó a hacerla practicar con letras mucho más viejas, de hasta 2.600 pasos. Cuatro intentos. Tres se dejaron porque el error al practicar no bajaba, y solo se examinó el que llegó más lejos. Crece peor, 0,84 en vez de 0,91. Herida, a los 1.000 pasos se lee algo más, 265 veces de 288 contra 253, pero a los 2.000 ya no, y se parece menos, 0,61. Se tiraron los cuatro. Puede que la red sea pequeña para las dos cosas; no lo hemos comprobado con una mayor.

Lo que funcionó no lo aprende la red: es una regla escrita a mano. A los 90 pasos de nacer, o de que su luz dé un salto, la célula se duerme y deja de cambiar. En el examen, con otras heridas, a los 1.900 pasos la letra sigue en 0,80. Se dice siempre que es una regla. Y también tuvo su intento fallido: que la red practicara durmiéndose, con las letras de antes, no daba más que ponerle la regla sin practicar.

Registros, programa y examen: `entrenamiento/registros/intento-larga-vida/` y, de la regla, `entrenamiento/sueno/`.

## Las letras nuevas se curaban peor

Para escribir «ercel» con las letras del logotipo se enseñaron cuatro formas más a la red ya entrenada, moviendo solo los 128 números de cada una. Así no se toca lo que ya sabía. Las escribía bien, pero al romperlas la e, la r y la c volvían a 0,72 o 0,73, y la A, a 0,82. Hubo que practicar otra vez las 36 formas juntas, 12.000 vueltas más. Ahora vuelven entre 0,78 y 0,81.

Los casos: `entrenamiento/sueno/cuatro/` y, los de ahora, `entrenamiento/sueno/oficial/`.

## La página recortaba lo que el entrenador no

Al comparar célula a célula el programa de la tarjeta gráfica con la red, no salía igual. La página recortaba a más o menos 9 los números que guarda cada célula y el entrenador no, y al crecer pasan de ahí. No se notaba en la calidad de las letras, pero la página no hacía exactamente lo que se había entrenado. Se subió el tope a 64, que no se alcanza nunca, y ahora una prueba compara los dos.

En las pruebas: `pruebas/navegador.test.mjs`.

## La máquina se apagó

El entrenamiento de la primera red de los dibujos se cortó en el minuto 68. Se siguió desde el último punto guardado, el del 65, con el optimizador vacío. Los tres minutos perdidos no se cuentan.
