# Los 58 entrenamientos del suelo roto, en orden

Del 24 de diciembre de 2026 a las 16:43 UTC al 25 a las 01:47, en cuatro núcleos y sin tarjeta gráfica. Suman 448,7 minutos. Son los que salen en «El cuaderno» de la página. Aquí hay 64 registros porque seis se lanzaron en dos veces: t1, e1, s1, s3, h2 y h7.

- En **negrita**, los 22 que llevan a la red de la página. De los otros, 11 eran de control y 25 se tiraron.
- **Sigue a**: de qué red salen los pesos con los que empieza. Se sabe porque los pesos llevan apuntadas las decisiones que han practicado, y los registros también. `nueva` es la que mueve los cuerpos de varios centros ([`../../libre/cadena/`](../../libre/cadena/LEEME.md)).
- **Millones**: de decisiones. Cada criatura toma treinta por segundo de su vida. Si hubo dos arranques, los dos sumados.
- **Bloques** y **Grietas**: a qué dureza practicaba al acabar, de 0 a 100. No es una nota. La dureza de cada mundo sube cuando avanza y baja cuando se atasca, en cada tanda se empieza otra vez por lo fácil y las reglas de esa escalera cambiaron varias veces en el día. Vale para comparar tandas vecinas. Lo que cruza cada red está en [`../LEEME.md`](../LEEME.md#el-entrenamiento).
- **Qué cambiaba**: lo que tiene de distinto respecto a la que sigue, con sus opciones tal como se escriben. Las órdenes enteras, como se lanzaron, están en `../ordenes/`. Qué hace cada opción, en `../entrena.cpp` y en `../../libre/mundo.h`.

| | Empezó | Sigue a | Millones | Minutos | Bloques | Grietas | Qué cambiaba | Qué pasó |
|---|---|---|---|---|---|---|---|---|
| **t1** | 16:43 | nueva | 11,2 | 9,0 | 32 | 11 | Todos los cuerpos y, por primera vez, suelo roto: 64 de los 112 lotes, 12 de ellos con varios centros. En llano se la sujeta a la red de siempre. | Casi no lo cruza. El primer arranque, de 4,2 minutos, se tiró. |
| t2 | 16:53 | t1 | 3,4 | 2,8 | 27 | 13 | `-lrmax .003`: correcciones más grandes. | No mejora. Tirada. |
| **e1** | 16:57 | t1 | 8,9 | 6,9 | 30 | 14 | Solo cuerpos de un centro, 100 de los 128 lotes en suelo roto y sin imitar a nadie. `-ep 3 -mb 8 -arrastra .2`. | Para ver hasta dónde llega. El primer arranque seguía a t2 con correcciones cuatro veces mayores, iba a peor y se tiró a los 3,2 minutos. |
| **e2** | 17:04 | e1 | 3,9 | 3,1 | 28 | 15 | `-alza 4`: premio por levantar el pie. | Igual. |
| **e3** | 17:08 | e2 | 3,9 | 3,0 | 38 | 15 | La misma orden. En el programa, la dureza de cada mundo sube más deprisa. | Mejora en bloques. |
| **e4** | 17:11 | e3 | 8,9 | 6,4 | 43 | 16 | `-hoyo .8`: cuesta tener el pie metido en una grieta. En el programa, más grietas. | Sigue mejorando. |
| **e5** | 17:17 | e4 | 25,6 | 9,3 | 65 | 16 | `-ep 1`: un solo repaso a lo vivido en cada ronda, y así da tiempo a vivir mucho más. | **El cambio que la desatasca.** |
| e6 | 17:27 | e5 | 13,8 | 4,7 | 52 | 17 | La misma orden. En el programa, la que se atasca vuelve a empezar, y el crítico nota el suelo que viene: 25 cosas y no 16. | No aporta. Lo del crítico se quedó. Tirada. |
| **e7** | 17:32 | e5 | 16,7 | 5,4 | 58 | 16 | `-vmax 2`: se le pide ir más deprisa. | Con carrerilla cruza mejor. Se vio en terrenos de desarrollo: en su registro no se nota. |
| **e8** | 17:37 | e7 | 13,8 | 4,4 | 53 | 22 | La misma orden. En el programa, grietas de cualquier ancho, y algunas sin fondo. | Aprende algo de grietas. |
| **e9** | 17:42 | e8 | 20,7 | 6,0 | 63 | 22 | La misma orden. En el programa, losas grandes con grietas anchas entre ellas. | Las grietas se le siguen resistiendo. |
| u1 | 18:05 | e9 | 9,8 | 5,9 | 33 | 32 | Una sola red para todo: 72 lotes en suelo roto copiando a la fórmula, 34 con varios centros copiando a la que los movía y los demás en llano, sola. `-maestror -maestrov` | Se queda corta. Tirada. |
| f1 | 18:11 | e9 | 5,9 | 1,3 | 8 | 6 | La orden de f2 y, además, la fórmula tira un poco de ella: `-maestror -imir 6e7 -imirmax .2 -corre 1`. | No ayuda. Tirada. |
| **f2** | 18:13 | e9 | 12,8 | 3,0 | 53 | 26 | `-alto .42 -vmax 2.2`: el premio por levantar el pie llega hasta 42 centímetros, y más prisa. | Algo mejor en grietas. |
| g1 | 18:16 | f2 | 5,9 | 1,6 | 19 | 8 | La fórmula le dice cómo mover cada pata y no cuándo: `-maestror -imir 5e7 -imirmax .3 -imib .06 -corre .8`. | Empeora. Tirada. |
| **g2** | 18:18 | f2 | 12,8 | 3,4 | 37 | 31 | Copia a la fórmula. Al principio la fórmula lleva el cuerpo en parte de los mundos y la red mira: `-imirmax 1 -guia .5 -mb 32 -ent 0`. | En grietas llega a 31; f2 se quedó en 26. |
| **g3** | 18:21 | g2 | 8,8 | 2,4 | 37 | 32 | `-guia 0`: el cuerpo lo lleva siempre ella, y la fórmula solo dice qué haría. | Ya anda como la fórmula. |
| g4 | 18:24 | g3 | 7,9 | 2,2 | 34 | 16 | Sola de golpe, sin la fórmula. | Se le olvida lo copiado: en grietas, de 32 a 16. Tirada. |
| g5 | 18:28 | g3 | 4,9 | 1,8 | 18 | 12 | La fórmula la suelta poco a poco, a lo largo de 10 millones de decisiones y hasta quedarse en un décimo. En llano también mira a la de siempre. `-imir0 8e6 -imir 1e7 -imirmin .1 -llanos 1 -maestro` | Se hunde copiando, antes de que la suelte. Tirada. |
| **g6** | 18:39 | g3 | 34,4 | 10,2 | 65 | 45 | Lo mismo, con los 128 lotes en suelo roto y soltándola antes: `-rotos 128 -imir0 2e6`. | **Lo conserva y lo mejora.** Es la que saca de ahí a las grietas. |
| **g7** | 18:50 | g6 | 36,4 | 10,3 | 66 | 43 | Sola: la fórmula tira de ella un 2 %. Más grietas hondas y cuesta el doble tener el pie dentro (`-hoyo 1.6`). | Iguala a la fórmula que copió y ahí se queda. |
| k1 | 19:11 | g7 | 23,6 | 8,0 | 72 | 44 | Con ojos: cada pieza nota cinco alturas del suelo. | Mejora en bloques. En grietas, casi lo mismo. De control. |
| l1 | 19:19 | k1 | 7,9 | 2,7 | 55 | 42 | Con ojos, a paso lento y con premio por pisar en firme. | No mejora. De control. |
| m1 | 19:21 | l1 | 10,8 | 3,9 | 41 | 21 | Con ojos y, mientras practica, una pista de dónde está lo firme. | Empeora. De control. |
| n1 | 19:42 | g7 | 13,8 | 7,4 | 37 | 19 | Cada pata ve los doce sitios donde puede pisar. | Empeora. De control. |
| n2 | 19:49 | g7 | 19,7 | 6,8 | 60 | 24 | Lo mismo, con otra manera de mirar. | Bloques bien; grietas, peor. De control. |
| h1 | 19:59 | g7 | 9,8 | 9,1 | 44 | 37 | Una sola red copia a cuatro: 44 lotes en suelo roto, 48 con varios centros y 36 en llano. | Aprende a medias. Tirada. |
| s1 | 20:09 | g7 | 16,7 | 4,6 | 11 | 6 | Practica también con patas de menos: `-pierde .55`. En llano se la sujeta a la de siempre. | Se hunde. En el segundo arranque, más todavía. Tirada. |
| s2 | 20:14 | g7 | 25,6 | 8,3 | 42 | 20 | Lo mismo, y en llano se la sujeta a la fórmula: `-llanos 2`. | También se hunde. Tirada. |
| s3 | 20:22 | g7 | 4,9 | 1,7 | 22 | 19 | Con correcciones más cortas. El registro s3b es una prueba de 0,3 minutos que sale del final de s2. | Se hunde más despacio. Tirada. |
| A | 20:24 | g7 | 4,9 | 1,7 | 30 | 22 | Buscando por qué se hunde: solo suelo roto. | Se hunde. De control. |
| B | 20:27 | g7 | 3,9 | 1,3 | 32 | 22 | Lo mismo otra vez, para ver cuánto hay de suerte. | Se hunde. De control. |
| C | 20:29 | g7 | 3,9 | 1,3 | 29 | 19 | Sin premio por ir despacio. | Se hunde. De control. |
| D | 20:31 | g7 | 3,9 | 1,2 | 38 | 25 | Sin perder patas y con más prisa. | Aguanta en bloques; en grietas, no. De control. |
| E | 20:33 | g7 | 4,9 | 1,5 | 32 | 21 | Correcciones más cortas. | Se hunde. De control. |
| F | 20:34 | g7 | 1,0 | 0,8 | 27 | 25 | Correcciones más cortas y lotes más grandes. | Se paró a los 0,8 minutos. De control. |
| zz | 20:37 | B, C o D | 1,0 | 0,3 | 27 | 21 | Una prueba corta del arreglo, con las correcciones a cero. | No era para aprender. Tirada. |
| **G** | 20:38 | g7 | 3,9 | 1,2 | 33 | 28 | **El premio, corregido**: `-coste .15 -avance 1.8 -valle .6`. Hasta ahí, moverse costaba más de lo que valía llegar. | **Deja de hundirse.** |
| **s4** | 20:40 | G | 33,4 | 11,6 | 78 | 41 | Con el premio corregido, solo en suelo roto y perdiendo patas más o menos la mitad de las veces. | **La mejor subida del día.** Entera, iba en grietas como la fórmula. Volvió después como maestra. |
| **o1** | 20:52 | s4 | 44,2 | 13,3 | 82 | 49 | Doce miradas por pata. | Mejora mucho. Pero al taparle los ojos anda casi igual, así que se le quitaron: la que sigue es o1c, que es esta sin ojos. |
| s5 | 21:05 | o1c | 19,7 | 7,0 | 66 | 40 | Todo a la vez con un solo centro: suelo roto, llano, colinas y volcada. | Peor en todo. Tirada. |
| h2 | 21:15 | o1c | 8,9 | 10,6 | 41 | 31 | Una sola red copia a tres, en dos arranques de 3,3 y 7,3 minutos. | Era la prueba de que se podía. Tirada. |
| s6 | 21:32 | o1c | 5,9 | 4,6 | 76 | 38 | `-pierde .65 -yasabe 1`: pierde una, dos o más patas, y empieza ya en suelos duros. | Va a saltos. Tirada. |
| s7 | 21:37 | s6 | 7,9 | 4,8 | 79 | 40 | Sigue la anterior. | «Se cae de golpe», dice el cuaderno. En el registro no se ve: acaba en su mejor cifra. No sabemos dónde se vio. Tirada. |
| **s8** | 21:42 | o1c | 8,9 | 7,5 | 80 | 41 | La orden de s6 con correcciones más cortas, `-lrmax .0012 -lr .0008`, y se queda con la media de los últimos pesos. | Ya no da saltos. |
| **s9** | 21:52 | s8 | 25,6 | 20,8 | 73 | 31 | `-pierde .75`. En el programa, dos de cada tres veces que pierde patas se queda en tres. | Mejora mucho, dice el cuaderno, y al final se cae: de 83 a 70 en bloques en tres minutos. Se siguió con la del minuto 14,5, con 82 y 40. Examinada ahora, esa cruza menos que s8. |
| **s10** | 22:14 | s9 | 30,5 | 22,2 | 78 | 42 | `-juntas .35`: una de cada tres veces que se queda en tres, son vecinas. Correcciones más cortas (`-kl .007`), Adam con las dos memorias iguales y, si se cae, vuelta atrás. | **La especialista en tres patas.** Pero se le han olvidado las grietas cuando está entera. |
| h3 | 22:36 | h2 o s8 | 10,8 | 12,4 | 81 | 34 | Una sola red copia a las tres que hay y luego sigue sola. | Cruza, pero volcada se levanta mucho menos. Tirada. |
| h4 | 22:49 | h3 | 7,9 | 8,0 | 79 | 35 | Sin nadie a quien mirar. | Se olvida de levantarse. Tirada. |
| h5 | 22:59 | h3 | 13,8 | 18,9 | 84 | 35 | Copia más rato, y ya no deja de mirarlas del todo: `-imin .2`. | Mejor. Tirada. |
| h6 | 23:19 | h5 | 26,5 | 28,3 | 85 | 33 | En suelo roto practica casi sola: `-imr .1 -salva .1`. | Mejora ahí y olvida un poco las colinas. Tirada. |
| h7 | 23:48 | h6 | 8,8 | 9,2 | 74 | 27 | Más colinas y más levantarse, `-imv 5 -imc 3`, y arrastrar el pie cuesta más del doble, `-arrastra .35`. | Baja en grietas. Tirada. |
| h8 | 23:58 | h7 | 6,9 | 10,4 | 79 | 37 | Vuelve a copiar a las tres. | La empeora, dice el cuaderno. Tirada. |
| h9 | 00:09 | h7 | 29,5 | 35,7 | 85 | 30 | Las maestras pesan la mitad. Casi todo es suelo roto y cuerpos de varios centros. | Lleva los cuerpos de seis centros, pero cruza peor. Tirada. |
| h10 | 00:46 | h9 | 14,8 | 15,4 | 82 | 35 | En suelo roto mira bastante más a la especialista: `-imr .3` donde llevaba .02. | No llega. **Una sola red para todo no ha salido.** Tirada. |
| s11a | 01:03 | s10 | 4,9 | 5,0 | 76 | 38 | Dos maestras, según el suelo: s4 en las grietas y s10 en lo demás. | Ella no sabe qué suelo es hasta que lo pisa. Tirada. |
| **s11** | 01:09 | s10 | 27,5 | 18,6 | 83 | 47 | El doble de grietas, y dos maestras según sus patas: entera le enseña s4; si le falta alguna, s10. `-mezcla 1 -maestrog s10 -maestroh s4 -imin .25` | **Recupera las grietas**: de 42 a 47. |
| **s12** | 01:28 | s11 | 41,3 | 19,5 | 84 | 48 | `-mezcla 2 -imin .4 -pierde .7`: entera practica sobre todo grietas; con patas de menos, bloques y piedras. Mira más a sus maestras. | **Es la de la página.** |

## La cadena, sumada

De t1 a s12 son 22 tandas. La página dice que son 6,9 meses de práctica y otras tres horas de entrenamiento, y las dos cosas salen de aquí:

| | Minutos | Millones de decisiones |
|---|---|---|
| Las 22, cada una hasta el punto del que sale la siguiente | 183,8 | 416,9 |
| Con lo que s9 siguió practicando después, que no se usó | 190,1 | 424,8 |
| Con los dos primeros arranques que se tiraron, t1_a y e1_a | 197,5 | 433,9 |

- **6,9 meses**: s12 lleva 544.960.512 decisiones. A treinta por segundo son 210 días. Cuentan desde cero: 128 millones los traía ya `nueva`, y estas 22 tandas son 161 días, 5,3 meses.
- **Tres horas**: 3 horas y 4 minutos hasta donde se usó cada una. «Los datos» decía 3 horas y 18 minutos hasta que se contó aquí (es `MINUTOS`, en `../examen/datos_terreno.mjs`). Era la tercera fila: la suma de lo que el cuaderno da por bueno, que lleva dentro dos arranques tirados y el final de s9.

De s8, s10, s11 y s12 siguió la media de los últimos pesos (`_med`). De las demás, los últimos (`_ult`). De s9, los del minuto 14,5.

## Lo que no se guardó

- **Los programas de aquel día.** El entrenador fue cambiando y solo queda la última versión, `../entrena.cpp`, que es la de s12. En las órdenes salen los nombres de las demás: `entrena`, `entrena1`, `entrena1g`, `entrena1h`, `entrena1s`, `entrenav`, `entrenav7`, `entrena11` y `entrena12`. Los que movían los ojos (k1, l1, m1, n1, n2 y o1) tampoco están.
- **Las órdenes** de o1, s3, s7, zz, A a G, k1, l1, m1, n1 y n2. De t1_a, e1_a, s1_a, h2_a, h7_a y s11_a no consta si cambiaba algo, salvo lo que se dice en la tabla.
- **Los huecos de algunas órdenes.** De s4 en adelante llevan huecos como `${INI}`, y no se apuntó con qué se rellenaron. De dónde sigue cada una se sabe por las decisiones. De `-imr`, en h9 y h10, por el comentario de la de h10.
- **El comentario de las órdenes de s6, s8 y s9** es el de s4, copiado. No las describe.
- **Con qué se compiló.** `SUELTAS=.33f` sale de contar las patas sueltas del registro de t1. `TOPE_SUELTA=.35f` es el de los entrenamientos anteriores, y se supone.
- **Los pesos** de casi todas las que se tiraron. Los que hay, en `../pesos/`.

## ¿Las repite el programa de ahora?

Se han lanzado otra vez las primeras 20 rondas de once tandas de la cadena, con `../entrena.cpp`, la orden de aquel día y los pesos de aquel día. Primero, lo que dice su registro en la ronda 20. Después, lo que sale ahora:

| | Dureza en bloques, grietas, piedras y todo a la vez | Lo que falla el crítico | Premio en suelo roto |
|---|---|---|---|
| s11 | 72, 36, 72, 35 y ahora 72, 36, 72, 35 | 0,2467 y 0,2133 | 0,0353 y 0,0366 |
| s10 | 72, 37, 71, 34 y ahora 73, 36, 71, 34 | 0,2624 y 0,2788 | 0,0432 y 0,0435 |
| s9 | 71, 35, 71, 36 y ahora 71, 35, 72, 36 | 0,2496 y 0,2754 | 0,0434 y 0,0445 |
| s8 | 69, 36, 70, 35 y ahora 71, 37, 72, 34 | 0,1941 y 0,2263 | 0,0343 y 0,0419 |
| G | 27, 25, 27, 25 y ahora 27, 24, 28, 24 | 0,2638 y 0,2644 | 0,0406 y 0,0463 |
| g7 | 27, 26, 27, 26 y ahora 29, 27, 29, 26 | 0,1269 y 0,1099 | no lo apuntaba |
| g6 | 27, 25, 28, 26 y ahora 29, 27, 29, 26 | 0,1215 y 0,1106 | no lo apuntaba |
| g3 | 28, 24, 28, 25 y ahora 29, 27, 28, 26 | 0,1180 y 0,1091 | no lo apuntaba |
| g2 | 20, 19, 20, 20 y ahora 21, 21, 20, 20 | 0,0922 y 0,1184 | no lo apuntaba |
| f2 | 30, 23, 31, 21 y ahora 31, 22, 31, 21 | 0,1105 y 0,0894 | no lo apuntaba |
| e9 | 31, 22, 30, 21 y ahora 32, 21, 31, 20 | 0,1166 y 0,0865 | no lo apuntaba |

- **De s9 a s11, sí.** Se apartan lo mismo que dos pasadas con otro azar: en s10, con tres azares, el fallo del crítico sale 0,279, 0,216 y 0,216. De s12 hay una prueba más fina, la primera ronda comparada peso a peso ([`../pesos/`](../pesos/LEEME.md)).
- **s8 y G, casi.** El programa cambió entre s8 y s9, y la orden de G no se guardó: aquí lleva la de s4.
- **De las de antes no se puede decir.** La dureza sale parecida, pero en 20 rondas casi no le da tiempo a moverse. Y sabemos que el programa era otro: otros suelos, otra escalera de durezas, y un crítico que hasta e6 notaba menos.
- En g2, g3, g6 y g7 se le ha dado a copiar el primer juego de `../formulas/rg_61n.txt`, porque el fichero de aquel día no se guardó. Aquel día, al empezar g6, la red se apartaba de su fórmula 0,168. Ahora se aparta 0,111 de esta.

## Cómo se lee un registro

Cada 20 rondas, entre dos líneas y seis. Los primeros llevan menos. La primera de todas, por orden:

- La ronda, los millones de decisiones que lleva la red y cuántos miles hace por segundo.
- `kl`: cuánto ha cambiado en esa ronda lo que hace. `lr`: el tamaño de las correcciones. `v`: lo que falla el crítico. `sat`: cuánto se salen de su tope los ángulos que pide. `s`: el azar de los dos ángulos.
- `patas`: en llano, qué parte de la velocidad que se le pide lleva, según las patas que le quedan. `centros`, lo mismo con dos, tres y cuatro centros. A cero, si no practicaba eso.
- `suelta`: a qué velocidad avanzan las patas sueltas. `alt`: a qué altura lleva el centro. `dif`: la dificultad en llano, de 0 a 1. `min`: los minutos.

En las demás: cuánto imita y cuánto se aparta de sus maestras, el premio y la dureza a la que llega en cada suelo.
