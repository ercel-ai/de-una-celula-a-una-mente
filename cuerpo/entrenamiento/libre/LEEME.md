# Cuerpos que nunca practicó

La red de la página practicó siempre con un solo centro y de tres a seis patas iguales. ¿Anda con otros cuerpos, sin aprender nada más? Con muchos, sí. Con todos, no.

| | Anda, de 192 | La fórmula a mano, de 192 |
|---|---|---|
| Cuerpos sorteados uno a uno, de uno a cuatro centros y de cuatro a doce patas | 169 | 179 |
| Lo mismo, con otro sorteo (semilla 777) | 164 | 178 |
| Doce patas en un centro | 192 | 192 |
| Seis centros en fila, doce patas | 189 | 192 |
| Cinco patas, una del revés | 128 | 161 |
| Cinco patas, todas al mismo lado | 1 | 30 |

Y con las que sí practicó, un centro y patas iguales, pasando el mismo examen:

| | Anda, de 192 | La fórmula a mano, de 192 |
|---|---|---|
| Seis patas | 192 | 192 |
| Cinco patas | 192 | 192 |
| Cuatro patas | 180 | 192 |
| Tres patas | 52 | 170 |
| Dos patas (estas no) | 0 | 0 |

Andar es ir a 0,5 metros por segundo o más hacia donde se le pide, y de pie nueve de cada diez instantes: el primer centro a 20 centímetros del suelo o más, por el tamaño del cuerpo, y con la espalda hacia arriba. En el examen de levantarse son 25; con esos, de los sorteados andan 168 y 174. Con tres patas llegan a esa velocidad 148, pero solo 86 van de pie. Con los mensajes entre piezas cortados no anda ninguno, tampoco los de cinco patas de siempre. Todas las clases, en [`docs/RESULTADOS.md`](../../../docs/RESULTADOS.md#cuerpos-que-nunca-practicó).

**La fórmula gana también aquí.** Son las dos marchas de [`../controles/marcha-18/`](../controles/marcha-18/LEEME.md), sin volver a ajustarlas, y van más deprisa que la red en todas las clases. Se les da un reloj común, el rumbo en cada pata y cuántas hay y en qué ángulo. La red solo sabe, en cada centro, cuántas lleva, y en cada cadera, su ángulo.

Y no llevan azar en los gestos, que a la red le ayuda y a ellas les estorba. Con el mismo que la red andan en 180 de los sorteados, pero solo en 115 con una pata del revés y en 2 con todas al mismo lado.

**Qué se le da a la red.** Es la misma, número por número (`pub.bin` es `../centro/run2/fin_fin.bin`). Con varios centros hay dos decisiones nuestras. A todos se les dice dónde está la luz: si solo lo sabe uno, con dos centros anda en 44 de 192, y con más, en 12 como mucho. Y se oyen entre ellos a volumen entero, no a un tercio como las patas. Esta importa poco: a un tercio van del 2 al 5 % más despacio y de los sorteados andan 168 en vez de 169. En fila andan incluso algunos más: con cuatro centros, 190 en vez de 185, y con seis, 192 en vez de 189. Las dos pruebas, y la de la fórmula con azar, las repite `variantes.sh`.

**El ciempiés que se rehace.** Seis centros en fila y doce patas. Desmontado y sin ayudas del programa, las doce patas vuelven a engancharse en 100 de 100 pruebas, en 6,4 segundos de mediana (la peor, 12,8), aunque no siempre en su sitio. Los centros no se sueltan. Sin mensajes, o con la red de las patas apagada, ninguna de 100.

Tampoco esto pide una red. Con las dos marchas y la fórmula de [`../controles/montarse/`](../controles/montarse/LEEME.md), buscada para cinco patas, sin volver a ajustarla, se monta también 100 de 100 veces, algo más despacio. Con el mismo azar en los gestos que la red, y sin él:

| Desmontado | La red, mediana (s) | Peor (s) | La fórmula, mediana (s) | Peor (s) | Sin azar, mediana (s) | Peor (s) |
|---|---|---|---|---|---|---|
| Ciempiés de doce patas | **6,4** | 12,8 | 8,9 | 21,4 | 7,8 | 27,4 |
| El de cinco patas | **6,5** | 9,9 | 9,4 | 22,6 | 8,7 | 14,5 |
| Una pata arrancada | **5,6** | 9,3 | 6,1 | 10,7 | 6,3 | 11,8 |

Todas, 100 de 100.

**El cuerpo de siempre, en este motor.** En la página, la criatura que se toca corre aquí; la manada, en el otro. Por eso las dos últimas filas no son iguales que las de `docs/RESULTADOS.md`, que son del otro: ahí la red tarda 6,7 y 5,2 segundos, y la fórmula, 9,6 y 5,9 (8,3 y 5,8 sin azar en los gestos). Con las ayudas de la página, la red tarda aquí lo mismo: 6,5 y 5,6. Y estos son los controles, cuántos lo consiguen de 100 en este motor y, entre paréntesis, en el otro:

| | Sin ayudas | Con las ayudas |
|---|---|---|
| Desmontada, con los mensajes cortados | 0 (0) | 0 (0) |
| Desmontada, con la red de las patas apagada | 0 (0) | 0 (12) |
| Una pata arrancada, con los mensajes cortados | 24 (33) | 36 (44) |
| Una pata arrancada, con su red apagada | 71 (72) | 99 (100) |
| Una pata arrancada, y el cuerpo se va | 92 | 94 (94) |

**Un sorteo que hubo que repetir.** El primero usaba 48 formas de cuatro tamaños, y alguna coincidía con las que ya había practicado: 170 de 192. Se cambió por sortear la forma de cada uno de los 192 y descartar las que ya conocía. Algunas se repiten, con otras medidas. Es el que se cuenta, 169.

## Repetirlo

El motor es el de la página (`../cuerpo.h`, `../mundo.h`, `../red.h`) llevado a un árbol de piezas: hasta seis centros y doce patas, cada una de su tamaño, del revés o colgada de otra.

```
bash compila.sh                                  # libre.wasm; con clang 18.1.3 sale idéntico
node mide.mjs todas 192 20261224 raros.json      # todas las clases, unos cuatro minutos; sale idéntico
node mide.mjs todas 192 777 otro-sorteo.json     # con otro sorteo
node mide.mjs pocas 192 20261224 pocas-patas.json    # de dos a seis patas, un minuto
./variantes.sh                                   # tres cambios en el motor, dos o tres minutos; deja las medidas en variantes/
python3 datos_raros.py                           # el resumen; ../genera_datos.py lo lleva a los datos de la página
(cd .. && bash compila.sh)                       # cuerpo.wasm, que necesitan los dos de abajo
node montaje.mjs prueba=arma ayuda=0 clase=largo limite=30    # el ciempiés; con mudo=1, sin mensajes; con apaga=1, sin la red de las patas; con lejos=1, el cuerpo se va
./montaje-con-formula.sh prueba=arma ayuda=0 clase=largo limite=30    # lo mismo con la fórmula; con AZAR=1 delante, con azar en los gestos
node revuelve.mjs 1 130                          # 130 órdenes al azar seguidas, buscando fallos
bash cuentas/cuenta.sh                           # cuántas multiplicaciones hace la física por pata y por centro
```

- `cuerpos.js`: cómo se reparten las patas, cómo se sortean los cuerpos y el examen. Es el mismo que corre en la página.
- `raros.json` y `otro-sorteo.json`: cada sorteo, cuerpo a cuerpo. Los `.txt`, su resumen. `pocas-patas.json`, las que sí practicó. En `montaje/`, las pruebas de desmontar.
- `mano.h`: la fórmula, llevada a varios centros.
- `obrero.js`: el que mueve a la criatura en la página, con el cambio de cuerpo en marcha. `obr.mjs` lo lanza fuera de ella.
