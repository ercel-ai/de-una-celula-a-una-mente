# ¿Qué es esto?

Veinte revisores miraron dibujos mezclados, sin saber de quién era cada uno, y dijeron qué era cada cosa entre las 256 que conoce «La que dibuja». No se les preguntó cuál preferían, solo qué veían. Son IA, no personas.

«La nueva» es aquí la tercera red, la que había en la página cuando se hizo, y «la anterior», la segunda. Con la de ahora, la cuarta, se ha preguntado lo mismo en otros comienzos: [`resultados/variedad/`](../../variedad/LEEME.md#contra-sketch-rnn-la-red-de-google).

Se hizo el 24 de diciembre de 2026, después de la prueba. No hay reglas escritas de antes. Se hizo porque la prueba decía que la red nueva ganaba también a la primera a [sketch-rnn, la de Google](../../sketch-rnn/LEEME.md), y quien lo decía era un juez de fotos que aprendió de la misma colección de dibujos que el que daba el premio al practicar. Lo hizo quien juzga el proyecto, no quien entrenó la red.

**Con un intento, la nueva y la de Google empatan. Si las dos eligen entre 48, gana la nueva.**

## Lo que sale (`cuenta.json`)

De cada 100 dibujos, los que reconocen los revisores y, en los mismos, los que reconoce el juez de fotos. Son las 94 cosas que tienen las dos redes y los 752 comienzos de personas de la comparación con Google. Los márgenes son del 95 % y salen de sortear las cosas, no los dibujos.

| Tanda | De quién | Revisores | Margen | El juez de fotos | Lo que pone de más el juez |
|---|---|---|---|---|---|
| Un intento, con otro azar | La nueva | 75,8 (285 de 376) | 69,9 a 81,4 | 85,4 | 9,6 (4,3 a 15,2) |
| | La anterior | 47,9 (180 de 376) | 41,0 a 55,1 | 56,9 | 9,0 (3,7 a 14,6) |
| | sketch-rnn, los de la prueba | 76,3 (287 de 376) | 70,2 a 82,2 | 79,8 | 3,5 (−1,3 a 8,5) |
| | La persona | 69,1 (260 de 376) | 63,8 a 74,5 | 76,9 | 7,7 (1,3 a 14,1) |
| Un intento, los dibujos de la prueba | La nueva | 77,0 (579 de 752) | 71,9 a 82,0 | 84,2 | 7,2 (2,4 a 12,2) |
| | sketch-rnn | 75,1 (565 de 752) | 69,9 a 80,2 | 76,5 | 1,3 (−2,4 a 5,2) |
| Entre 48, los dibujos de la prueba | La nueva | 81,6 (307 de 376) | 76,3 a 86,7 | 92,6 | 10,9 (6,1 a 16,0) |
| | sketch-rnn | 70,7 (266 de 376) | 65,4 a 76,1 | 73,4 | 2,7 (−2,4 a 7,7) |

Las diferencias:

| Tanda | Comparación | Diferencia | Margen |
|---|---|---|---|
| Un intento, con otro azar | La nueva menos sketch-rnn | −0,5 | −6,1 a 5,3 |
| | La nueva menos la anterior | +27,9 | 22,3 a 33,5 |
| | La nueva menos la persona | +6,6 | 0,8 a 12,5 |
| | La anterior menos sketch-rnn | −28,5 | −35,6 a −21,0 |
| Un intento, los dibujos de la prueba | La nueva menos sketch-rnn | +1,9 | −2,4 a 6,1 |
| Entre 48, los dibujos de la prueba | La nueva menos sketch-rnn | +10,9 | 4,8 a 17,0 |

Y contra el mejor modo de sketch-rnn, que es un intento, en los mismos comienzos. Son dos tandas: a cada red la miraron revisores distintos, y las hojas no iban mezcladas.

| La nueva | Se reconocen | sketch-rnn, a un intento | Diferencia | Margen |
|---|---|---|---|---|
| Un intento, con otro azar | 75,8 | 72,9 (274 de 376) | +2,9 | −3,5 a 9,3 |
| Entre 48, los dibujos de la prueba | 81,6 | 76,6 (288 de 376) | +5,1 | −0,3 a 10,6 |

- **Lo que mejora con la práctica con premio es verdad**, y mucho: al primer intento, de 47,9 a 75,8.
- **Con un intento no gana a sketch-rnn: empata.** Sale lo mismo con otro intento de la nueva. No es una segunda prueba entera: los dibujos de sketch-rnn son los mismos en las dos tandas, y en la de otro azar cada red termina una mitad de los comienzos, y no la misma. En los mismos sale +2,9, también un empate.
- **Si las dos eligen entre 48, gana.** Contra la suya a un intento, que es su mejor modo, es un empate por poco.
- **A sketch-rnn no le sirve elegir por su cuenta.** En los mismos 376 comienzos se le reconocen 76,6 con un intento y 70,7 entre 48: −5,9 (−11,2 a −0,5). La nuestra pasa de 77,7 a 81,6: +4,0 (0,5 a 7,4). O sea, más de la mitad de lo que crece la ventaja entre 48 es lo que pierde la suya. La nota con la que elige, lo probable que le parece lo que ha dibujado, no dice cuál se entiende mejor. Sus 48 se dibujan además a 0,4 de temperatura, y su intento, a 0,1. Son dos tandas de revisores distintas.
- **El juez de fotos favorece a la nuestra** en siete o casi diez puntos con un intento, según la tanda, y en once eligiendo. No está claro que sea por el premio: con el azar en que a la nueva le pone casi diez, a la red anterior, que no practicó con él, le pone nueve de más, y a los dibujos de personas, casi ocho. A quien favorece menos es a sketch-rnn.

## Lo que no se puede decir con esto

- Que la entienda más una persona: los revisores son IA.
- Que las dos redes dibujen igual de bien. Con 752 dibujos de cada una no se ve una ventaja de menos de unos cuatro puntos.
- Que quien reconoce acierta siempre: a los dibujos acabados por las personas que los empezaron les ponen el nombre bien 69 de cada 100 veces.

El revisor y el juez de fotos no coinciden en uno de cada cinco dibujos.

## Qué hay

| | |
|---|---|
| `claves.json` | por tanda y revisor, de qué comienzo y de quién era cada casilla |
| `respuestas.json` | qué dijo que era cada revisor, y si lo veía claro |
| `otro-azar.json.gz` | el otro primer intento de la nueva y de la anterior, en los 752 comienzos |
| `cuenta.json` | la cuenta |
| [`programas/revisores.md`](programas/revisores.md) | lo que se les pidió |

Los demás dibujos son los de la prueba, `../terminados.json.gz`.

## Repetirlo

```bash
R=/ruta/al/repositorio ; N=$R/resultados/primer-intento/nombres-a-ciegas/programas
mkdir nombres && cd nombres     # una carpeta vacía
python3 $N/cuenta.py            # la cuenta, con lo que dijeron. Segundos
python3 $N/cuenta.py --juez     # y el juez vuelve a mirar los de «otro azar». Dos minutos
node $N/dibuja.js $R/dibujo/registros/tercera-red/pesos.js $R/dibujo/registros/segunda-red/pesos.js   # dos minutos
mkdir otras-hojas && cd otras-hojas && python3 $N/hojas.py "un intento"   # el reparto y las hojas que vieron. Hace falta Pillow
```

Cada programa deja sus ficheros en la carpeta donde se lanza. `hojas.py` va en otra porque deja un `claves.json` con una sola tanda, y `cuenta.py` cogería ese. Los programas están reescritos para el repositorio. Con ellos salen los mismos 1.504 dibujos, el mismo reparto y las mismas cifras que con los de aquel día. De las hojas se guardaron dos: la de la prueba sale igual, píxel a píxel; en la de «otro azar» cambian 1.211 píxeles de millón y medio, porque los dibujos se guardan aquí con dos decimales.

Lo que pone el juez de fotos en los dibujos de «otro azar» no se midió aquel día. Se ha medido para el repositorio.
