# Cuerpos que nunca practicó

La red de la página practicó siempre con un solo centro y de tres a seis patas iguales. ¿Anda con otros cuerpos, sin aprender nada más? Con muchos, sí. Con todos, no.

| | Anda, de 192 | La fórmula a mano, de 192 |
|---|---|---|
| Formas sorteadas, las 192 distintas: de uno a cuatro centros y de cuatro a doce patas | 169 | 179 |
| Las mismas, con otro sorteo (semilla 777) | 164 | 178 |
| Doce patas en un centro | 192 | 192 |
| Seis centros en fila, doce patas | 189 | 192 |
| Cinco patas, una del revés | 128 | 161 |
| Cinco patas, todas al mismo lado | 1 | 30 |

Andar es ir a 0,5 metros por segundo o más hacia donde se le pide, y de pie nueve de cada diez instantes. Con los mensajes entre piezas cortados no anda ninguno, tampoco los de cinco patas de siempre. Todas las clases, en [`docs/RESULTADOS.md`](../../../docs/RESULTADOS.md#cuerpos-que-nunca-practicó).

**La fórmula gana también aquí.** Son las dos marchas de [`../controles/marcha-18/`](../controles/marcha-18/LEEME.md), sin volver a ajustarlas, y van más deprisa que la red en todas las clases. Se les da un reloj común, el rumbo en cada pata, el ángulo de cada una y cuáles faltan.

**Qué se le da a la red.** Es la misma, número por número (`pub.bin` es `../centro/run2/fin_fin.bin`). Dos cosas son decisión nuestra, probada con otras semillas antes de medir. Todos los centros notan dónde está la luz: si solo la nota uno, con dos centros va a 0,4 metros por segundo, y con más no llega. Y los centros se oyen entre sí a volumen entero, no a un tercio como las patas: a un tercio pierden del 8 al 15 % de velocidad. De esas dos pruebas no guardamos las salidas.

**El ciempiés que se rehace.** Seis centros en fila y doce patas. Desmontado y sin ayudas del programa, las doce patas vuelven a engancharse en 100 de 100 pruebas, en 6,4 segundos de mediana (la peor, 12,8), aunque no siempre en su sitio. Los centros no se sueltan. Sin mensajes, o con la red de las patas apagada, ninguna de 100. No hemos probado a montarlo con una fórmula.

**El cuerpo de siempre, en este motor.** En la página, la criatura que se toca corre aquí; la manada, en el otro. Repetidas, las pruebas de desmontar dan casi lo mismo: entera, 100 de 100 en 6,5 segundos de mediana (en el otro, 6,7); con una pata arrancada, 100 de 100 en 5,6 (en el otro, 5,2). En `docs/RESULTADOS.md` están las del otro.

**Un sorteo que hubo que repetir.** El primero usaba 48 formas de cuatro tamaños, y alguna coincidía con las que ya había practicado: 170 de 192. Se cambió por 192 formas distintas, ninguna practicada. Es el que se cuenta, 169.

## Repetirlo

El motor es el de la página (`../cuerpo.h`, `../mundo.h`, `../red.h`) llevado a un árbol de piezas: hasta seis centros y doce patas, cada una de su tamaño, del revés o colgada de otra.

```
bash compila.sh                                  # libre.wasm; con clang 18.1.3 sale idéntico
node mide.mjs todas 192 20261224 raros.json      # todas las clases, unos cuatro minutos; sale idéntico
node mide.mjs todas 192 777 otro-sorteo.json     # con otro sorteo
python3 datos_raros.py                           # el resumen; ../genera_datos.py lo lleva a los datos de la página
(cd .. && bash compila.sh)                       # cuerpo.wasm, que necesitan los dos de abajo
node montaje.mjs prueba=arma ayuda=0 clase=largo limite=30    # el ciempiés; con mudo=1, sin mensajes; con apaga=1, sin la red de las patas
node revuelve.mjs 1 130                          # 130 órdenes al azar seguidas, buscando fallos
bash cuentas/cuenta.sh                           # cuántas multiplicaciones hace la física por pata y por centro
```

- `cuerpos.js`: cómo se reparten las patas, cómo se sortean los cuerpos y el examen. Es el mismo que corre en la página.
- `raros.json` y `otro-sorteo.json`: cada sorteo, cuerpo a cuerpo. Los `.txt`, su resumen. En `montaje/`, las pruebas de desmontar.
- `mano.h`: la fórmula, llevada a varios centros.
- `obrero.js`: el que mueve a la criatura en la página, con el cambio de cuerpo en marcha. `obr.mjs` lo lanza fuera de ella.
