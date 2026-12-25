# El sueño y las letras de la marca (24-dic-2026)

Qué cambia en «La que escribe» desde la versión 21 de la obra. La regla del punto 2 es la de la versión 27:

1. **Escribe «ercel» con las letras del logotipo oficial** (e, r, c, l), no con las de Archivo.
2. **Se duerme al acabar.** Cada célula lleva la cuenta de los pasos que le quedan despierta. Al nacer, o cuando su luz cambia más de 0,3 de un paso al siguiente, tiene 90. En cada paso baja uno, y se queda con lo suyo o con lo de la vecina más despierta menos uno. A cero deja de actualizarse. Así nota sola la herida, sin que nadie se la diga. Es una regla escrita a mano, no algo que la red haya aprendido.
3. **Practica de nuevo, las 36 formas juntas y durmiéndose**, de la vuelta 39.000 a la 51.000. Practicó con la regla de antes, la que avisaba. Con la de ahora no ha vuelto a practicar.

## Examen oficial (`oficial/`), 2.304 heridas, semilla 1. El criterio se escribió antes: `nota/ANTES_DE_MEDIR.md`

| Red | Repone | Parecido a los 100 pasos | A los 1.900 | A 0,90 o más | Aún se reconoce | Sin tocarla, paso 2.000 |
|---|---|---|---|---|---|---|
| Crece, se cura y se duerme (la de la página) | 82 % | 0,80 | **0,80** | **725** | **2.159** | 0,91 |
| Crece y se cura, sin dormirse | 82 % | 0,80 | 0,65 | 56 | 2.032 | 0,73 |
| Solo practicó crecer, con la regla de dormirse | 61 % | 0,55 | 0,45 | 29 | 1.384 | 0,71 |
| Solo practicó crecer, sin dormirse | 61 % | 0,55 | 0,30 | 0 | 908 | 0,45 |

Con la red de la página se pedía 0,79 con herida, 0,90 sin ella y reconocer 2.140. `porletra.py` dice cómo le va a cada forma.

La regla sola no basta. La que solo practicó crecer tarda en dormirse, porque su luz sigue dando saltos, y mientras se estropea. Al final, 313 de 2.304 veces aún se movía.

Todo esto es con una sola herida. Con varias seguidas se acumulan: [`seguidas/`](seguidas/LEEME.md).

### La regla de antes, que avisaba

Hasta la versión 26, a las células de la herida se les avisaba desde el programa, y una célula pasaba 120 pasos despierta. Con esa regla la red de la página se quedaba en 2.161 reconocidas, 746 a 0,90 y 0,80 de parecido: es un empate, y lo que se gana es que ya no hay que avisarlas. A la que solo practicó crecer le iba mejor avisada: 1.674 y 0,54. Las medidas de antes están en `avisadas/`, y lo que se pedía entonces, en `oficial/ANTES_DE_MEDIR.md`.

El examen con la regla nueva se pasó dos veces, y se publica la segunda, que es la del programa que va en la página. La primera está en `nota/primera-*.csv.gz`: 2.164 y 752. Las pruebas con las que se eligieron el 0,3 y el 90 (`r/`, en esa nota) no están aquí.

Las nueve placas del símbolo, 64 veces: 64 casi perfectas recién crecidas; tras una herida y durmiéndose, 42; sin dormirse, 53. Ahí dormirse resta un poco. La que solo practicó crecer, 2, y ninguna sin dormirse.

«Sin dormirse» no se midió igual en las dos cosas. Las letras, sin reloj. Las placas, con un reloj que no se acaba, como lo pone la página: cambia que en el primer paso solo calcula la semilla.

Las cifras salieron en un procesador Sapphire Rapids. En otro las letras se separan un poco pasados unos cientos de pasos y las medias no cambian. Con `MAQUINA=sapphirerapids ./examina.sh carpeta` salen exactas, si el procesador entiende esas instrucciones.

## Con la fórmula de otros

M. Spitznagel y J. Keuper, en su [revisión de los autómatas neuronales](https://arxiv.org/abs/2604.24990) (ecuación 3), miden cuánto se recupera uno de un daño así: 100 % es volver a estar como antes, 0 % es quedarse como recién dañado y, por debajo de cero, ir a peor. Con las mismas 2.304 heridas y nuestro parecido sale esto (`python3 sueno/recupera.py sueno/oficial/{con,sin}_{duerme,despierta}.csv.gz`, desde `entrenamiento/`):

| Red | 100 pasos después | 1.900 pasos después |
|---|---|---|
| Crece, se cura y se duerme (la de la página) | 65,0 % | 65,0 % |
| Crece y se cura, sin dormirse | 65,3 % | 16,5 % |
| Solo practicó crecer, con la regla de dormirse | −12,7 % | −44,2 % |
| Solo practicó crecer, sin dormirse | −13,4 % | −93,1 % |

La fórmula es la suya, pero estas cifras no se pueden poner al lado de las de su tabla 5. Ellos miden con LPIPS, que compara imágenes con otra red, y no con el parecido de aquí. Sus dibujos son emojis, y la tabla no dice el tamaño de la herida ni en qué paso acaban de medir. Tampoco es lo mismo que «repone», en la tabla de arriba: allí se cuenta solo lo arrancado que ha vuelto, y aquí también lo que se estropea alrededor.

## Cómo se rehace

Todo en `../nuevared/`: `tren/corre.sh` (solo las cuatro letras, 128 números cada una, 30.000 a 39.000), `junta/corre.sh` (las 36 formas juntas, 39.000 a 51.000), `todo.sh` (placas y los cuatro exámenes). Para repetir solo los exámenes, con las redes que hay: `./examina.sh carpeta`. Lo que se reconoce recién herida (`recien_*`) sale de `examen.cpp` con `A 1 --recien-herida`. `../nuevared/monta.py` y `duerme.py` escriben las redes y los datos en la obra, sin ninguna cifra a mano.

- Entrenador: `../nca.cpp`, el mismo de antes. Con `--dormir`, durmiéndose; con `--solo-genes` solo mueve los 128 números de cada forma; con `--sin-averias --sin-memoria`, nunca la rompe ni la deja envejecer: así salieron las redes «sin», y va sin `--dormir`.
- Examen: `../examen/examen.cpp`; con `--vigilia 90 --salto .3 --desgaste 1`, durmiéndose; con `--vigilia 120 --desgaste 1`, como antes, avisando a las células de la herida. Motor del navegador: `../nav/nav.cpp`.
- Ese día cada cosa tenía su copia del entrenador y del examen. Después las juntamos en una y comprobamos que los resultados salen iguales, byte a byte.

## Lo que no salió

- Que la red aprenda sola a durar 2.000 pasos: cuatro intentos (`../registros/intento-larga-vida/`).
- `d1` y `d2`: practicar durmiéndose con las letras antiguas. No mejoraba a la regla sola.
- Cambiar solo los 128 números de cada letra nueva: las escribía bien, pero e, r y c se curaban peor (0,72; `cuatro/`). Por eso practicaron todas juntas.
