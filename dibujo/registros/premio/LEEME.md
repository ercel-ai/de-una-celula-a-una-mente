# Registros de la práctica con premio

De la tarde del 24 de diciembre de 2026. De aquí salió [la tercera red](../tercera-red/LEEME.md), que estuvo en la obra hasta la mañana siguiente. La de ahora practicó además por no repetirse: sus registros están en [`../variedad/`](../variedad/LEEME.md). Qué es el premio, las órdenes y qué salió de cada tanda, en [`dibujo/fuente/premio/`](../../fuente/premio/LEEME.md). La prueba final, en [`resultados/primer-intento/`](../../../resultados/primer-intento/LEEME.md). Todo en la misma máquina que lo de la noche anterior: cuatro núcleos de servidor, sin tarjeta gráfica.

## Los entrenamientos (`entrenamiento/`)

Son lo que escribió cada programa, con dos cambios: la ruta de un fichero en `16-maestro-5.log` y, en `17`, `19` y `21`, una primera línea que avisa de que falta el resto. La hora, en UTC, es la que se apuntó al acabar cada uno: los registros no la llevan.

| fichero | acaba | minutos | qué es | qué fue de él |
|---|---|---|---|---|
| `10-juez-de-fotos-2.log` | 16:53 | 22 | el segundo juez de fotos | da parte del premio |
| `11-premio-1.log` | 16:58 | 5,2 | la primera tanda, desde la segunda red | tirada: un fallo del programa la rompió. No quedó apuntado cuál |
| `12-premio-2.log` | 17:20 | 20,6 | la misma, con el fallo arreglado | en la obra |
| `13-premio-3.log` | 17:37 | 13,5 | con pasos más grandes | tirada |
| `14-premio-4.log` | 18:37 | 60,1 | con pasos más pequeños | en la obra: es un cuarto de la media |
| `15-premio-5.log` | 18:46 | 6,6 | otra hora igual, parada a mano | tirada |
| `16-maestro-5.log` | 19:02 | 9,3 | la que pone nota, con la quinta tanda de valoraciones | de ella sale la siguiente |
| `17-maestro-6.log` | 19:07 | sin guardar | la misma, con más bicicletas | puntuó bicicletas y es la mitad de `mm`, la que puso nota desde premio-6 |
| `18-premio-6.log` | 19:28 | 13,4 | con `mm` y maestro-6, parada a mano | tirada: encontró la caja vacía |
| `19-bicis-1.log` | 19:33 | sin guardar | la que pone nota a las bicicletas, con 512 más | sirvió para la siguiente |
| `20-solo-bicis-1.log` | 19:39 | 6,0 | practicar solo bicicletas, desde premio-4 | en la obra |
| `21-bicis-2.log` | 19:44 | sin guardar | la que pone nota a las bicicletas, con otras 512 | puso nota a las bicicletas hasta el final |
| `22-solo-bicis-2.log` | 19:50 | 6,3 | más bicicletas | en la obra |
| `23-premio-7.log` | 20:48 | 55,7 | las 256 cosas a la vez | en la obra: son tres cuartos de la media |

De `17`, `19` y `21` solo se conservan dos líneas, y no enteras: el programa que los lanzaba tiraba lo demás. Las órdenes, en el LEEME de `fuente/premio`.

Cómo se leen los de la práctica, además de lo que ya se explica en [`registros/noche/entrenamiento/`](../noche/entrenamiento/LEEME.md):

- Cada `vuelta` es un grupo nuevo de finales, 16 por comienzo: 4.000 comienzos, o 500 en las de solo bicicletas. `premio` es su media, y `reparto`, cuánto se llevan entre sí los de un mismo comienzo.
- `nota`, `reconoce` y `foto` son las tres partes del premio, de media. `foto` es la probabilidad que da el segundo juez a la cosa pedida, no cuántos acierta.
- `añade`: cuántos puntos pone la red. `distintos`: cuánto cambian entre sí las fotos de los 16; 0 sería siempre el mismo dibujo.
- `frenado`: en qué parte de las decisiones actuó el freno desde la vuelta anterior. En cada punto hay tres: qué hace la pluma, la x y la y. El de premio-1 es el único que no lo lleva: aquel programa no lo escribía.
- `dib`, los dibujos vistos, y el último número de `FIN VAL`: aquí son solo los de personas. Los finales suyos no se cuentan, al revés que en las prácticas de la noche.
- `de la persona`: cuántos de los finales eran los de quien empezó el dibujo. No cuentan como suyos.
- `figuras 40000, de más 70`: los comienzos hechos a regla y cuántos números hay en la lista de cosas que se practican de más.

`comprobar-premio.txt`, en esta carpeta, es de después: las derivadas de la práctica con premio, contra PyTorch, con los pesos de la tercera red (25 de diciembre). Lo escribe [`comprobar_premio.py`](../../fuente/entrenador/comprobar_premio.py), que tarda unos siete minutos en un núcleo.

`memoria.txt` es del mismo día: cuántos dibujos por segundo hacen la tercera red y la segunda, con memoria y sin ella, alternadas en la misma máquina, que no es la de los entrenamientos (Intel Xeon a 2,8 GHz, sin AMX). La que pone `pesos.js`, sin carpeta, es la tercera, que era entonces la de la página. Con la cuarta no se ha medido: lo que cuesta cada uno de sus dibujos está en [`../variedad/cuesta-dibujar.txt`](../variedad/cuesta-dibujar.txt).

## Las valoraciones (`valoraciones/`)

5.696 dibujos que puntuaron revisores de IA, además de los 39.552 de la noche. En total, 45.248. Cada dibujo lo vieron dos revisores.

| fichero | dibujos | de quién son |
|---|---|---|
| `lab5.json.gz` | 4.672, de 222 cosas; 756 son bicicletas | 2.096 de premio-4, 198 de premio-2, 1.422 de la segunda red y 956 de personas |
| `lab-b1.json.gz` | 512 bicicletas | 250 de premio-6, 90 de premio-4, 70 de la segunda red y 102 de personas |
| `lab-b2.json.gz` | 512 bicicletas | 380 de solo-bicis-1, 40 de premio-4 y 92 de personas |

De cada dibujo: `a`, el número del comienzo; `c`, la cosa, de 0 a 255; `b`, los puntos del comienzo, y `p`, los añadidos, `[x, y, empieza trazo]`; `y`, la nota, ya sin la manía de cada revisor y en la escala de las tandas de antes; `v`, cuántos lo vieron; `prueba`, si se apartó para medir, y `q`, quién lo terminó: `g4` es premio-4, `g2` premio-2, `g6` premio-6, `b1` solo-bicis-1 y `n3` la segunda red. Los que acaban en `c`, como `g4c`, se dibujaron con más temperatura. `t` dice siempre `red`, también en los de personas: así `maestro.py` los compara con los otros finales del mismo comienzo. `n` está vacío.

Lo que contestó cada revisor, hoja a hoja, no se guardó: solo la nota ya corregida de cada dibujo.

## Los encargos (`encargo/`)

Los dos guiones con los que se lanzó a los revisores, con el texto literal.

| guion | revisores | hojas | dibujos |
|---|---|---|---|
| `valora-dibujos-5.js` | 9 | 73, cada una vista por dos | 4.672 |
| `valora-bicicletas.js`, dos veces | cuatro hojas cada uno | 8 cada vez, cada una vista por dos | 512 y 512 |

- **Quiénes eran.** Agentes de Claude, no personas, y del mismo tipo que los de la noche. Los guiones no dicen qué versión del modelo era, y no se ha quitado nada de ellos. Lo único cambiado es la ruta de la carpeta de las hojas, que se ha dejado en `hojas5/`. En el de las bicicletas, la carpeta y cuántos revisores había se decían al lanzarlo, y no quedaron apuntados: con ocho hojas vistas dos veces y cuatro para cada uno, salen cuatro revisores.
- **Qué veían.** Hojas como las de [`registros/noche/encargo/`](../noche/encargo/LEEME.md): 64 dibujos de la red y de personas, mezclados, sin decir de quién es cada uno.
- **Qué cambia en el encargo.** El de la quinta tanda es el de las cuatro primeras con dos frases más, que piden comparar con la cosa de verdad y ponen de ejemplo la bicicleta. El de las bicicletas dice qué piezas lleva una y avisa de que una caja suelta o dos palos pegados no son un manillar.
- **Qué no estaba impedido.** Igual que la noche anterior, se les pidió no abrir ningún otro fichero; no se les impidió. De estas tres veces no quedó nada que diga si alguno lo hizo.
