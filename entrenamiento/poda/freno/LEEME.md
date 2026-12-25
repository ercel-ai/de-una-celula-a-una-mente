# El 6.204, movido (25-dic-2026)

En la pantalla «El freno» de «Los datos» se arrastra el número 6.204, el sesgo o umbral de la neurona 60, y la letra crece con él. Hasta la versión 37 la página decía que decide él solo el grosor de la letra, y lo que se había medido para decirlo son células encendidas. Desde la 38 dice que la engorda o la adelgaza, y que no es el único. Aquí están las medidas de la obra, hechas con el programa que corre en la página, y otra nuestra, con otro programa y otro azar, que mide además el ancho del trazo. Qué contaría como qué en la nuestra se escribió antes: [`ANTES_DE_MEDIR.md`](ANTES_DE_MEDIR.md). De las de la obra no nos consta que se escribiera nada. Para qué sirve ese número está en [la carpeta de arriba](../LEEME.md#qué-es-ese-número).

## Lo que sale

La red de la página, 36 formas, 32 veces cada una con cada valor, a los 100 pasos (`valores.csv.gz`). Las células, por cada 100 del molde. El grosor, en células. El largo, respecto al que sale con su valor, −0,89. La penúltima columna es el parecido con el molde engordado o adelgazado lo que mejor le venga: si solo cambiara el grosor, no bajaría.

| Vale | Células | Grosor | Largo | Parecido | Con el mejor molde | En blanco, de 1.152 |
|---|---|---|---|---|---|---|
| −3,00 | 130 | 6,17 | 1,20 | 0,73 | 0,79 | 0 |
| −2,50 | 128 | 6,11 | 1,17 | 0,74 | 0,80 | 0 |
| −2,00 | 123 | 5,99 | 1,17 | 0,77 | 0,81 | 0 |
| −1,75 | 120 | 5,90 | 1,14 | 0,79 | 0,82 | 0 |
| −1,50 | 115 | 5,78 | 1,11 | 0,83 | 0,84 | 0 |
| −1,25 | 109 | 5,63 | 1,06 | 0,87 | 0,87 | 0 |
| −1,10 | 105 | 5,52 | 1,02 | 0,89 | 0,89 | 0 |
| −1,00 | 103 | 5,45 | 1,01 | 0,91 | 0,91 | 0 |
| −0,89 | 100 | 5,37 | 1,00 | 0,91 | 0,91 | 0 |
| −0,80 | 97 | 5,28 | 0,99 | 0,90 | 0,90 | 0 |
| −0,70 | 94 | 5,17 | 0,99 | 0,88 | 0,88 | 0 |
| −0,60 | 89 | 5,01 | 1,01 | 0,84 | 0,85 | 0 |
| −0,50 | 82 | 4,74 | 1,05 | 0,78 | 0,79 | 0 |
| −0,45 | 77 | 4,53 | 1,10 | 0,73 | 0,76 | 0 |
| −0,40 | 69 | 4,18 | 1,10 | 0,65 | 0,71 | 0 |
| −0,35 | 48 | | | 0,47 | | 36 |
| −0,30 | 12 | | | 0,12 | | 116 |
| −0,20 | 0 | | | 0,00 | | 846 |
| −0,10 | 0 | | | 0,00 | | 1.060 |
| 0,00 | 0 | | | 0,00 | | 1.110 |

- **Enciende más o menos células, en las 36.** Con los siete valores que midió la obra, al subirlo ninguna forma enciende más. Con los 20, seis suben alguna vez, media célula como mucho, y siempre en los extremos.
- **Donde más se parecen es en su valor.** Es el mejor para la media. En 16 formas es el mejor de los 20, en 19 lo es uno de los dos de al lado y en la P, −1,1. Lo que más pierde una forma por no tener el suyo son 0,02 de parecido.
- **El corte es brusco.** De −0,36 a −0,29 las células pasan de más de la mitad a menos de la décima parte (`corte.csv.gz`). A cero queda alguna célula en 42 de 1.152.
- **El grosor cambia, pero no es lo único.** Con −2 el trazo es más grueso en 34 formas, y con −0,5, más delgado en 35. Se pidió en las 36, así que no se cumple: fallan la M y el logotipo. Con −2 hay un 23 % más de células: el trazo es un 12 % más grueso y un 13 % más largo, con rebabas y trozos sueltos. Con −0,5 hay un 18 % menos, y el trazo es un 12 % más delgado, con algún agujero.
- **Y la letra se deforma.** Ni engordando ni adelgazando el molde se llega al 0,91: con −2 se queda en 0,81 y con −0,5, en 0,79.
- **Depende de la letra.** A la e y a la c les cambia el grosor y no el largo. A la l, sobre todo el largo.

| Letra | Grosor con −2 | Con el suyo | Con −0,5 | Largo con −2 | Con el suyo | Con −0,5 |
|---|---|---|---|---|---|---|
| e | 4,77 | 3,68 | 3,11 | 63 | 63 | 63 |
| r | 4,90 | 3,92 | 3,48 | 31 | 26 | 25 |
| c | 4,23 | 3,74 | 3,35 | 42 | 41 | 42 |
| l | 4,29 | 3,85 | 3,55 | 40 | 28 | 23 |

- **A los 700 pasos, que es hasta donde la deja vivir la pantalla, no es igual.** Con −2 sigue creciendo: de 123 a 139 células por cada 100, y el parecido baja de 0,77 a 0,68. De −1,5 a −0,5 cambia menos de un 5 %.

## No es el único que cambia el grosor

A cada uno de los 128 sesgos se le sumó ±0,15, ±0,3, ±0,5, ±1,1 y ±2,1, ocho veces cada forma (`sesgos.csv.gz`). Cuenta lo que va del trazo más grueso al más delgado mientras el parecido no baja de 0,74. Los cuatro que más. La tercera columna compara sumarle −1,1 y sumarle 0,3 con dejarlo como está:

| Neurona | Del más delgado al más grueso | Más grueso al bajarlo y más delgado al subirlo | Parecido, sumándole 1,1 | En blanco, sumándole 1,1 |
|---|---|---|---|---|
| 100 | 4,74 a 5,87 | 34 de 36 | 0,47 | 0 de 288 |
| 60, el 6.204 | 5,00 a 5,98 | 34 de 36 | 0,00 | 288 de 288 |
| 61 | 4,85 a 5,82 | 32 de 36 | 0,50 | 0 de 288 |
| 22 | 4,80 a 5,74 | 29 de 36 | 0,48 | 0 de 288 |

Los otros tres engordan y adelgazan las letras tanto como el 6.204. Lo que solo hace este es apagarlas: sumándole 1,1 deja en blanco las 288, y el que más de los otros 127, con cualquiera de esos cambios, 46. En total, otros 11 cambian el grosor al menos la mitad que él. Con la cuenta que se escribió antes son diez, pero tres de ellos porque hacen una mancha que lo tapa todo.

**En las otras redes**, el freno de cada una hace lo mismo en tres de cuatro (`otras-redes.csv.gz`), con las 32 formas que aprendieron todas. De las dos entrenadas otra vez desde cero, en una el trazo es más grueso al bajarlo y más delgado al subirlo en las 32. En la otra, solo en 15: al subirlo adelgaza, pero al bajarlo no engorda. En la que solo practicó crecer, en 30, y en la de memoria larga sin averías, en 31.

## Por qué la página cuenta 40 y aquí salen 11

La obra también movió los 128 umbrales, uno a uno (`umbrales.csv.gz`): con la e, la r, la c y la l, tres veces cada una, sumándole a cada umbral siete cantidades, de −2,5 a 1. La página lo cuenta así: «Otros 40 también engordan la letra un 25 % o más sin que deje de parecerse, y el 6.205 y el 6.244 también la adelgazan. Subiéndolos un punto, solo el 6.204 la apaga entera». El 6.205 es la neurona 61 de la tabla de arriba, y el 6.244, la 100.

No se contradicen, porque no preguntan lo mismo:

| | Los 40 de la página | Los 11 de aquí |
|---|---|---|
| Qué se mide | células encendidas | ancho del trazo |
| Con qué letras | e, r, c y l | las 36 formas |
| Qué tienen que hacer | un 25 % más de células con alguna de las cantidades | que del trazo más grueso al más delgado vaya al menos la mitad que con el 6.204 |
| Cuándo deja de parecerse | la media baja de 0,6 | la media baja de 0,74 |

En las dos listas están cinco: el 6.201, el 6.205, el 6.208, el 6.241 y el 6.244.

`cuenta_umbrales.py` hace la cuenta de la página con sus filas y con otras nuestras, de las mismas cuatro letras y las mismas cantidades, pero con el motor en C++ y 32 veces cada una (`sesgos-ercl.csv.gz`). Lo que sale está en `umbrales.json`:

- **«Otros 40 la engordan»: la cuenta sale, pero dice menos de lo que parece.** Con las filas de la obra son 40. Con las nuestras, 37, y los 37 están entre los 40. Pero es la media de cuatro letras. En 37 de los 40, con la cantidad que la engorda, al menos una de las cuatro baja de 0,6: ya no se parece a la suya. Con el 6.164, por ejemplo, la r enciende diez veces sus células y las otras tres se quedan igual. Dejando fuera la que menos se parece, las otras tres llegan al 25 % con 11. Y sin que ninguna deje de parecerse, además del 6.204, que sí lo hace, engordan la letra tres: el 6.221, el 6.241 y el 6.243. Con nuestras filas salen los mismos tres.
- **«El 6.205 y el 6.244 también la adelgazan»: es verdad de esos 40.** El 6.205 lleva las células de 1,29 a 0,63 veces las de la forma, y el 6.244, de 1,28 a 0,84. Con nuestras filas el 6.244 no llega a engordarla un 25 %: se queda justo debajo, en un 24,98 %. De los 127, 15 la adelgazan un 10 % o más sin que deje de parecerse, contando esos dos. Y uno que no está entre los 40, el 6.166, que es la neurona 22 de la tabla, engorda las cuatro letras, un 19 % de media, y las adelgaza un 15 % sin estropear ninguna.
- **«Subiéndolos un punto, solo el 6.204 la apaga entera»: es verdad.** Él no deja ninguna célula. El siguiente, el 6.244, deja 43 de cada 100. Con las 36 formas y sumando 1,1 pasa igual (`sesgos.csv.gz`). Pero es verdad de un punto. Sumando 2,1 en esas 36, el 6.166 deja 11 de cada 100, y el 6.204, que ya no las apaga todas, 2.

## La luz no cae de golpe

`luz.json` es la luz media de las células de la forma, estén encendidas o no, con los mismos 20 valores y otras siembras. Es la columna «Luz» de la página. Las células y el parecido son de `obra.json`:

| Vale | Células encendidas, por cada 100 de la forma | Luz media | Parecido |
|---|---|---|---|
| −3,00 | 151 | 2,27 | 0,66 |
| −2,50 | 145 | 2,04 | 0,68 |
| −2,00 | 135 | 1,75 | 0,72 |
| −1,75 | 128 | 1,58 | 0,76 |
| −1,50 | 119 | 1,39 | 0,82 |
| −1,25 | 111 | 1,20 | 0,86 |
| −1,10 | 107 | 1,07 | 0,90 |
| −1,00 | 103 | 1,00 | 0,92 |
| −0,89 | 100 | 0,90 | 0,92 |
| −0,80 | 97 | 0,82 | 0,91 |
| −0,70 | 93 | 0,73 | 0,89 |
| −0,60 | 88 | 0,64 | 0,84 |
| −0,50 | 80 | 0,54 | 0,76 |
| −0,45 | 73 | 0,49 | 0,70 |
| −0,40 | 59 | 0,45 | 0,56 |
| −0,35 | 20 | 0,40 | 0,19 |
| −0,30 | 3 | 0,34 | 0,03 |
| −0,20 | 0 | 0,24 | 0,00 |
| −0,10 | 0 | 0,12 | 0,00 |
| 0,00 | 0 | 0,05 | 0,00 |

De −0,45 a −0,30 las encendidas pasan de 73 a 3 de cada 100, y la luz, solo de 0,49 a 0,34. El número es un tope de luz: al subirlo, el tope baja poco a poco, y cuando pasa por la mitad, que es donde se cuenta una célula como encendida, dejan de contar casi todas a la vez. La página dice que entre −0,40 y −0,30 «casi ninguna célula pasa de media luz». A −0,30 es así: 3 de cada 100. A −0,35 son 20 y a −0,40, 59.

## La medida de la obra

`obra.json` son las dos tandas que se hicieron para la pantalla, con el mismo programa que corre en ella: la e, la r, la c y la l, con 20 valores y 32 veces cada una, y las 36 formas, con siete valores y ocho veces. Lo que la página llama «grosor» son ahí las células encendidas entre las del molde. Las dos medidas dan lo mismo donde se cruzan: con su valor, un parecido de 0,92 en esas cuatro letras; con las 36, 123 células por cada 100 del molde con −2 y 69 con −0,4.

`mide_obra.mjs` y `umbrales.mjs` son los programas de entonces, reescritos, y dan las mismas cifras. Con el mismo azar, `web/freno.js` y el motor en C++ encienden las mismas células, o casi, a los 100 pasos: lo comprueba `pruebas/freno.test.mjs`.

## Cómo se mide el grosor

Lo que dista del borde, de media, cada célula del trazo es un cuarto de su ancho, más medio. De ahí sale el ancho. El largo es lo que mide la línea que queda al adelgazarlo hasta una célula. Probado con los 36 moldes (`moldes.csv`): engordados una célula por cada lado, el grosor sube 1,88 y tendría que subir 2; adelgazados, baja 1,56. El largo se queda en 0,96 veces el suyo. En trazos de una o dos células el grosor no baja de 2.

## Qué no se puede decir

- Que el 6.204 decida solo el grosor, ni que sea el único que lo cambia.
- Que haya otros 40 que hagan lo mismo que él. Casi todos estropean una letra y dejan igual las demás.
- Que lo que pasa subiendo un umbral un punto pase subiéndolo más.
- Que lo que se ve en la pantalla con valores muy bajos sea lo de la curva: la curva es de los 100 pasos.
- Que cualquier red así tenga un mando del grosor en su freno: en una de cuatro no.

## Cómo se repite

```bash
MAQUINA=cascadelake ./corre.sh otra         # si tu procesador lo entiende; si no, quítalo. Hora y cuarto
for f in valores corte sesgos sesgos-ercl otras-redes; do zcat otra/$f.csv.gz | cmp - <(zcat $f.csv.gz); done
python3 resume.py otro.json && cmp otro.json resultado.json
node mide_obra.mjs otra.json && cmp otra.json obra.json   # 20 minutos con los núcleos ocupados
node umbrales.mjs otra && cmp otra/luz.json luz.json      # una hora de procesador; también umbrales.csv.gz
python3 cuenta_umbrales.py otra/umbrales.json && cmp otra/umbrales.json umbrales.json
node mira.mjs e                             # la e, dibujada en el terminal con seis valores
python3 para_la_pagina.py ../../../web      # escribe datos-freno.js, la curva de la pantalla
npx prettier --ignore-path /dev/null --write ../../../web/datos-freno.js
```
