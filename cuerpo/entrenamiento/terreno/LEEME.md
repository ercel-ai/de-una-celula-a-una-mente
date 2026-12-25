# Por suelo roto

Cuando el suelo se rompe en bloques, a «La que anda» la mueve otra versión de su red, que siguió practicando en suelos así. A su lado corre una fórmula, buscada en esos mismos suelos. Aquí están los suelos, la fórmula, el entrenamiento y el examen que las compara. Lo que se iba a medir y qué contaba como ganar se escribió antes: es [`ANTES_DE_MEDIR.md`](ANTES_DE_MEDIR.md), con la hora de cada cambio.

## La tarea

- Cruza quien avanza 6 metros en 15 segundos y va de pie cuatro de cada cinco instantes. Si pierde patas, los metros y los segundos se cuentan desde que se suelta la última.
- Hay cuatro suelos: bloques, grietas, piedras y todo a la vez. Cada uno, con cinco durezas, de 0,2 a 1. Los hace `terreno.h`, el mismo programa para practicar, para el examen y para la página.
- Hay cuatro maneras de perder patas: ninguna, una, dos, o las que hagan falta para quedarse en tres. Nadie se queda con menos. Por eso, para los cuerpos de cuatro patas las tres últimas son la misma.
- En cada casilla hay 192 cuerpos de medidas sorteadas, un tercio de cuatro patas, otro de cinco y otro de seis. Cada uno, en un terreno que es solo suyo.
- Nadie ve lo que tiene delante. La red y la fórmula notan a qué altura queda el suelo bajo los extremos de cada pieza, y si lo tocan.

## Quién se examina

Todos pasan por los mismos cuerpos, los mismos terrenos y las mismas patas de menos.

- **La red** (`examen/ex_red.bin`): `s12`, con los números ya redondeados que lleva la página. Se le piden 1,9 metros por segundo y lleva un azar de 0,05 en los gestos.
- **La otra candidata** (`examen/ex_s10.bin`): `s10`. Más abajo se cuenta por qué está.
- **La fórmula** (`examen/ex_regla.txt`): tres juegos de 45 números, según las patas que le queden. Va sin azar, que es como mejor va.
- **La red de siempre** (`../libre/pub.bin`): la que anda en el resto de la obra.
- **La marcha de antes**: la fórmula sin reflejos de [`../controles/marcha-18/`](../controles/marcha-18/LEEME.md).
- **La red, sin mensajes**: la misma, con los mensajes entre piezas cortados.

Iba a haber otra fórmula, una que ve el mapa entero y elige cada pisada. No dio tiempo a buscarla otra vez con las últimas reglas y no se publica, como estaba escrito que se haría.

## Qué salió

El examen se pasó una sola vez, el 25 de diciembre de 2026. Son 96.768 intentos de cruzar, y a ningún cuerpo se le dispararon las cuentas.

- **Primera pregunta**: todo a la vez, dureza 0,6, con todas las patas. Para ganar había que cruzar 20 más. La fórmula cruza 13 más: **empate**, pero del lado de la fórmula. La prueba de los signos sola se la daría a ella (p = 0,019).
- **Segunda pregunta**: bloques y piedras, dureza 0,6, hasta quedarse en tres patas. Había que cruzar 40 más y pasar la prueba de los signos. **Gana la red**, con 66 más.

| | Primera, de 192 | Segunda, de 384 | Segunda, llegan aunque sea a rastras |
|---|---|---|---|
| La red | 11 | 197 | 214 |
| La fórmula | 24 | 131 | 169 |
| La red de siempre | 0 | 12 | 57 |
| La marcha de antes | 0 | 15 | 17 |
| La red, sin mensajes | 0 | 0 | 0 |
| La otra candidata | 2 | 201 | 216 |

**La ventaja está en cómo quedan las tres patas.** Si rodean el cuerpo, la red cruza 158 de 180 y la fórmula 94. Si quedan todas a un lado, empatan: 39 y 37 de 204.

**La carrera de la película** es otro examen, con el obrero de la página, que es el programa que la mueve, y sin dibujar nada. Bloques de hasta 34 centímetros, después de desmontarse y volverse a montar. Ella se queda quieta mientras pierde dos patas; entonces sale a su lado la fórmula, con el mismo cuerpo y las mismas tres, que lo rodean. Aquí llegar es avanzar los 6 metros en 15 segundos, sin mirar si va de pie. De 384 veces, la red llega 349 y la fórmula 95. Llega solo la red 262 veces, solo la fórmula 8 y ninguna 27. Una de esas 27 es una vez que ella no se puso de pie a tiempo y no hubo carrera. Las reglas se escribieron antes: [`examen/ORDEN-carrera.txt`](examen/ORDEN-carrera.txt). Lo que hay que saber de esa cifra:

- **La salida se cambió, y hay una medida anterior.** Hasta la versión 35 de la página echaban a andar mientras perdían las patas, y la fórmula salía de más atrás. Con esa salida llegaban 169 y 28 de 192. La de ahora le va mejor a la fórmula: de 15 a 25 de cada 100. Los tiempos y la separación se eligieron mirando unas 700 carreras de prueba con otros sorteos.
- **La página corta la carrera antes de los 15 segundos si las dos se atascan**: pasados 8, en cuanto llevan 3,5 sin avanzar. De las 384 cortaría 27. Con ese corte serían 346 y 91; en la de antes, 169 y 27. A ella le quita 3, y la página lo dice: una de cada cien veces habría llegado después. A la fórmula le quita 4, y eso no lo dice. La cifra que se cuenta es sin corte, como se escribió antes de medir.
- La fórmula corre con las patas donde la red se las ha vuelto a poner, y así llega menos veces que recién montada. Con otras semillas y la salida de antes, 10 de 60 contra 23 de 60. Aquí no están esas carreras, solo lo que se apuntó.
- **Una fórmula buscada solo para esta carrera llega poco más**: 109 y 103 de 384, y la de la página, 95. Son dos búsquedas de 300 millones de decisiones cada una, en bloques de esa dureza y en tres patas que rodean el cuerpo. Las hizo quien juzga el proyecto, no quien entrenó la red. Cómo, en [`formulas/`](formulas/LEEME.md#dos-buscadas-solo-para-la-carrera).

Las 80 casillas, una por una, en [Resultados](../../../docs/resultados/la-que-anda.md#por-suelo-roto).

## Lo que gana la fórmula

Ganar una casilla es cruzar 20 más y pasar la prueba de los signos. De las 80, la red gana 30, la fórmula 1 y en 49 empatan.

- La que gana la fórmula: todo a la vez, dureza 0,4, perdiendo una pata. Cruza 30 y la red 6.
- Con todas las patas van muy cerca. En grietas de dureza 0,4, que son de 29 centímetros, 86 la red y 85 la fórmula. En todo a la vez, con esa misma dureza, 133 y 131.
- Desde la dureza 0,6, las grietas no las cruza nadie.
- La fórmula arrastra menos los pies. En llano resbala el 18 % del rato que apoya, y la red, el 38 %. La red de siempre, el 28 %.

En llano cruzan, de 192:

| | Con todas las patas | Pierde una | Pierde dos | Se queda en tres |
|---|---|---|---|---|
| La red | 192 | 183 | 157 | 138 |
| La fórmula | 188 | 160 | 131 | 99 |
| La red de siempre | 191 | 136 | 89 | 53 |

## La regla que nos saltamos

Había dos redes candidatas y una regla para elegir, escrita a las 01:06 UTC. `s12` sustituía a `s10` solo si cumplía tres condiciones, medidas en terrenos de desarrollo, que no son los del examen. Cumplió dos:

| | Hacía falta | `s12` | `s10` |
|---|---|---|---|
| Grietas y todo a la vez, 32 casillas sumadas | sumar más | 1.320 | 1.244 |
| Carrera de la película, de 96 | no perder más de 4 | 86 | 89 |
| Segunda pregunta, con otros 384 cuerpos | no perder más de 10 | 190 | 207 |

En la tercera perdía 17. Aun así se eligió `s12`, y se apuntó a las 01:50, antes de medir, con los motivos: que el tope estaba mal puesto y que `s10` se perdía en las grietas. Por la regla, a la página tendría que haber ido `s10`. Para que se vea qué habría pasado, el examen midió a las dos:

| | `s12`, la de la página | `s10` | La fórmula |
|---|---|---|---|
| Primera pregunta, de 192 | 11 | 2 | 24 |
| Segunda pregunta, de 384 | 197 | 201 | 131 |
| Grietas, dureza 0,4, con todas las patas | 86 | 12 | 85 |
| Todo a la vez, dureza 0,4, con todas las patas | 133 | 60 | 131 |
| Casillas que gana la red, de 80 | 30 | 34 | |
| Casillas que gana la fórmula, de 80 | 1 | 4 | |

La segunda pregunta la ganaba cualquiera de las dos. **La primera no da igual: con `s10` la habría ganado la fórmula**, por 22 cuerpos y pasando la prueba de los signos. Con `s12` es un empate. Saltarse la regla no le dio a la red ninguna de las dos preguntas, pero le quitó una a la fórmula.

## El entrenamiento

`s12` es el final de 22 entrenamientos seguidos, cada uno desde los pesos que dejó el de antes. Fueron el 24 y el 25 de diciembre de 2026, en cuatro núcleos y sin tarjeta gráfica: **3 horas y 4 minutos** en total. Empezó en la red que mueve los cuerpos de varios centros ([`nueva.bin`](../libre/cadena/LEEME.md)), que ya llevaba 128 millones de decisiones. Acaba con 545 millones, que a treinta por segundo son **6,9 meses de vida**.

La red es la de siempre: la misma en cada pieza, con 8.690 números y un poco de memoria. También el método, aprendizaje por refuerzo (PPO) escrito a mano, en `entrena.cpp`. Lo que cambió de una tanda a otra fue en qué practicaba, qué premiaba y a quién imitaba:

| | Tandas | Minutos | Qué hacía |
|---|---|---|---|
| 1 | t1 a f2 | 49 | Sola, con suelo cada vez más roto. Aprende a cruzar bloques y piedras. Las grietas, no |
| 2 | g2, g3 | 6 | Copia a la fórmula. Primero mira cómo lleva ella el cuerpo, y luego lo lleva la red |
| 3 | g6, g7 | 21 | La fórmula la suelta poco a poco. Sigue sola |
| 4 | G, s4, o1, s8, s9, s10 | 70 | Con el premio corregido y perdiendo patas mientras anda |
| 5 | s11, s12 | 38 | La guían dos redes que ella misma fue antes |

Practica con cuerpos de medidas sorteadas, y en la cuarta etapa se le empiezan a soltar patas por el camino. La dureza de cada mundo sube cuando avanza y baja cuando se atasca.

### Cuánto cruzaba cada una

Se han vuelto a examinar las redes que se guardan, con los cuerpos y los terrenos de desarrollo (semilla 900000), que no son los del examen. Las tres primeras columnas, de 192 cuerpos con todas las patas. La última, de 384 que se quedan en tres:

| | Grietas, dureza 0,4 | Todo a la vez, 0,4 | Todo a la vez, 0,6 | Bloques y piedras, 0,6, en tres patas |
|---|---|---|---|---|
| f2, aprendiendo sola | 5 | 34 | 1 | 159 |
| g7, después de copiar a la fórmula | 75 | 121 | 15 | 8 |
| s4, con el premio corregido | 82 | 130 | 5 | 134 |
| o1, con los ojos tapados | 102 | 143 | 6 | 184 |
| s8 | 38 | 125 | 4 | 188 |
| s9 | 3 | 63 | 1 | 151 |
| s10 | 10 | 57 | 1 | 198 |
| s11 | 75 | 135 | 6 | 173 |
| **s12** | 73 | 132 | 5 | 197 |
| h10, una sola red para todo | 19 | 45 | 1 | 155 |
| Con la fórmula del examen | 80 | 134 | 20 | 121 |

- **Copiar a la fórmula le enseñó las grietas y le quitó las tres patas.** f2 solo había perdido patas en llano, y aun así cruzaba 159 de 384. En g7 quedaban 8. Lo recuperó al practicarlo.
- **La última hora y media casi no mueve estas cifras.** De o1 a s12, en tres patas pasa de 184 a 197, y en grietas baja de 102 a 73. Lo que sube es lo lejos que llega: en tres patas, de 7,2 metros de media a 10,5. Esto se ha visto ahora, no aquel día.
- **Unos pocos cuerpos de diferencia no dicen nada.** Solo con redondear los pesos, como van en la página, s10 pasa de 198 a 207 y s12 de 197 a 190. Son los 17 de diferencia de la regla que nos saltamos: sin redondear, es 1.

Sale de aquí, desde `examen/`. Lo que escribe está guardado en `pesos/`:

```
Q=$(for r in f2 g7 s4 o1c s8 s9 s10 s11 s12 h10; do echo red:../pesos/$r.bin:.05:1.9; done)
node examen.mjs enteras.json 900000 192 $Q regla:ex_regla.txt -- 2,4 .4,.6 0 > enteras.txt
node examen.mjs en-tres.json 900000 192 $Q regla:ex_regla.txt -- 1,3 .6 3 > en-tres.txt
```

### Lo que no funcionó

Se lanzaron 58 entrenamientos, 449 minutos. De los que no están en esa cadena, 11 eran para comparar y 25 se tiraron.

- **El premio pagaba más por moverse poco que por llegar.** Al hacerle perder patas se hundía, y no se sabía por qué. Se hicieron siete pruebas cortas (A a G). En la B, la dureza en grietas bajaba de 25 a 22 mientras el premio subía. Moverse costaba más de lo que valía avanzar. En la G, moverse pasó a costar la séptima parte y avanzar a valer casi el doble, y dejó de hundirse.
- **Soltarla de golpe.** Después de copiar a la fórmula, la primera vez se la dejó sola de repente (g4). En dos minutos, su dureza en grietas bajó de 32 a 16. Soltándola poco a poco (g6) subió a 45.
- **Se le olvidaron las grietas.** Se le fueron practicando con tres patas: en grietas, s8 cruza 38 de 192, s9, 3 y s10, 10. En s11 y s12 la guían dos: entera, s4, que las cruzaba; si le falta alguna pata, s10. El primer intento repartía las maestras según el suelo y hubo que tirarlo, porque ella no sabe cuál es hasta que lo pisa.
- **Una sola red para todo.** Doce entrenamientos y 167 minutos (t2, u1 y h1 a h10) buscando que la misma cruzara el suelo roto, llevara cuerpos de varios centros y siguiera levantándose. La última, h10, hace las tres cosas peor. Con seis centros en fila anda en 37 cuerpos de 48, y la que practicó solo eso, en 46.
- **Ojos.** Cinco pruebas en las que cada pieza veía algo del suelo de delante (k1 a n2), y ninguna fue claramente mejor. En la o1, que sí mejoró, se le taparon los ojos y andaba casi igual. Se le quitaron.

Los 58, uno por uno, en [`registros/ORDENES.md`](registros/ORDENES.md).

### Volver a lanzarlo

```
./desde-cero.sh                       # la cadena entera: unas tres horas en cuatro núcleos
DESDE=s12 ./desde-cero.sh ultima      # solo la última tanda, desde los pesos de aquel día: unos 20 minutos
PRUEBA=1 ./desde-cero.sh prueba       # un ensayo de unos segundos por tanda, para ver que arranca
```

Hacen falta clang y un procesador con AVX-512. La cadena entera no se ha vuelto a pasar, solo el ensayo. Sale otra red, no la misma: con varios hilos cambia el orden de las sumas. **Y hay partes que no se pueden reconstruir**:

- El entrenador fue cambiando durante el día y solo se guardó el último. Con él, las primeras rondas de s9 a s12 salen otra vez como en los registros, salvo lo que cambia de una pasada a otra. Las tandas de antes se hicieron con otros que ya no están.
- La o1 tenía ojos, y el programa que los movía no se guardó. En la cadena la sustituye una tanda igual sin ojos. De la G no se guardó la orden, y lleva la de la siguiente.

Lo que sí se comprueba en cada prueba es que el programa de ahora hace lo mismo que el de aquel día: la primera ronda de s12, lanzada otra vez desde s11, acaba en los mismos pesos.

**Una cifra corregida.** «Los datos» decía 3 horas y 18 minutos, sin contar lo que se tiró. Son 3 horas y 4. Los otros 14 minutos eran dos arranques que se tiraron y el final de s9, que no se usó.

## La fórmula

Es una marcha escrita a mano, en `regla.h`, sin red y sin aprender nada. Cada pata sigue un reloj común, y encima lleva reflejos como los de los robots con patas: levanta más al tropezar, baja a buscar el suelo, tantea si no lo hay, espera a que el pie apoye, endereza el cuerpo y sale de los atascos. Se le da hecho lo que la red no tiene: el reloj, el rumbo en cada pata, y cuántas hay y cuáles faltan.

Son 45 números, y lleva tres juegos: con todas las patas, cuando falta alguna y cuando quedan tres. Los busca `busca_formula.cpp` en los mismos suelos en los que practica la red, con la misma física, y puntúa lo que se examina. Prueba cuarenta juegos parecidos, se queda con los veinte mejores y vuelve a empezar alrededor de ellos (CMA-ES). En las tres últimas búsquedas fueron 200 millones de decisiones por juego.

- **Se examinó lo mejor de cinco búsquedas.** Las cinco comparten el primer juego, que es de una anterior. Cada juego podía salir de una distinta, que es lo que más la favorece. Los tres salieron de la misma, `rg_61n`. Elegida otra vez con los mismos terrenos de desarrollo, sale lo mismo.
- **Tuvo dos fallos, y eran nuestros.** Daba el paso de lado mal orientado, y panza arriba movía las patas por su número y no por su orden. Se arreglaron antes de elegirla.
- **La red la copió**, en g2 y g3, con los números que tenía entonces. Ese fichero no se guardó. Creemos que eran los del primer juego de ahora, el de todas las patas.

Los números de las cinco, cuánto cruza cada una y de dónde salió, en [`formulas/`](formulas/LEEME.md).

## Lo que no se puede decir

- Que una fórmula no puede andar por suelo roto. Con todas las patas anda casi igual que la red.
- Que una sola red lo hace todo. Esta ha olvidado cómo se llevan los cuerpos de varios centros, y en la página no los mueve ella.
- Que aprendió sin ejemplos. Copió a una fórmula, luego siguió sola y al final imitó a la que ella misma era unas horas antes.
- Que ya no arrastra los pies. Los levanta 34 centímetros por paso, y la de siempre 9, pero resbala más.
- Que en la película siempre gana ella. No está preparado: si llega antes la fórmula, la página lo dice.
- Que la cifra de la carrera vale para el botón «Suelo roto». Ahí el cuerpo puede estar de cualquier manera, y por eso no sale ninguna.
- Que las reglas estaban cerradas desde el primer día. La segunda pregunta se añadió después de ver, con otros terrenos, dónde se separaban la red y la fórmula, y se cambió dos veces. Los dos cambios las separan más. Todo fue antes de medir con la semilla del examen.

## Repetirlo

Desde `examen/`:

```
nice node examen.mjs otra-vez.json 20261224 192 red:ex_red.bin:.05:1.9 muda:ex_red.bin:.05:1.9 red:pub.bin:.15:1 regla:ex_regla.txt antes red:ex_s10.bin:.05:1.9 -- 0,1,2,3,4 .2,.4,.6,.8,1 0,1,2,3
gunzip -c final.json.gz | cmp - otra-vez.json      # sale idéntico; son unos 40 minutos de procesador, a repartir entre los hilos
node repite.mjs --cortes=otros-cortes.json otra-carrera.json      # las 384 carreras, unos cuatro minutos; idéntico a carrera.json, y los cortes, a carrera-cortes.json
node repite.mjs --antes otra-antes.json            # las 192 con la salida de antes; idéntico a carrera-antes.json
node repite.mjs --formula=../formulas/carrera-1.txt otra.json     # con otra fórmula; y con carrera-2.txt
node datos_terreno.mjs otro-terreno.json           # lo que lee la página; idéntico a terreno.json
(cd ../../libre && bash compila.sh libre)          # el motor del examen, que es el de la página
(cd ../../../.. && node --test pruebas/terreno.test.mjs)    # vuelve a contar todo y repasa una parte
```

- `terreno.h`: los suelos. `regla.h`: la fórmula.
- `entrena.cpp`: el entrenamiento. `desde-cero.sh`: la cadena de 22 tandas. `busca_formula.cpp`: la búsqueda de la fórmula. Son los programas de aquel día reescritos para que se lean.
- `registros/`: lo que fue escribiendo cada entrenamiento, y `ORDENES.md`, que cuenta los 58. `ordenes/`: las órdenes, tal como se lanzaron.
- [`pesos/`](pesos/LEEME.md): las redes que se guardan y para qué. [`formulas/`](formulas/LEEME.md): los números de las cinco búsquedas, y los de otras dos solo para la carrera.
- `examen/ORDEN.txt`: la orden exacta y las huellas de lo que se usó, escritas antes de lanzarla. Las de las dos redes, la de siempre, los números de la fórmula y el motor siguen saliendo. Las de los programas no, porque se han reescrito para que se lean. Que hacen lo mismo se comprueba con lo que sale.
- `examen/final.json.gz`: el examen, cuerpo a cuerpo. `examen/carrera.json`: las 384 carreras. `examen/carrera-cortes.json`: a qué segundo habría cortado la página cada una, o 0 si no la corta. `examen/carrera-antes.json`: las 192 con la salida de antes. `examen/carrera-otras-formulas.json`: en cuántos segundos llega cada una de las dos fórmulas buscadas solo para la carrera, o 0 si no llega.
- `examen/examen.mjs`, `repite.mjs` y `datos_terreno.mjs`: el examen, la carrera y lo que lee la página. `pagina.mjs` saca de la página los motores, las redes y la fórmula.
- `examen/textos.json`: los textos de la pantalla «Por suelo roto». Con las cifras hacen `terreno.json`.
