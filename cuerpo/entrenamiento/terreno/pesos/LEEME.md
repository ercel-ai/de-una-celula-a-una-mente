# Los pesos que se guardan

De los 58 entrenamientos se guardan las redes que hacen falta para repetir algo o para comprobarlo. Quién sigue a quién, en [`../registros/ORDENES.md`](../registros/ORDENES.md).

| | Millones de decisiones | Qué es | Para qué está |
|---|---|---|---|
| `f2` | 245,1 | La última que aprendió sola, antes de copiar a la fórmula | Volver a empezar en g2 |
| `g7` | 337,5 | Copió a la fórmula y siguió sola | Volver a empezar en G |
| `s4` | 374,9 | La primera con el premio corregido. En grietas iba como la fórmula | Es maestra de s11 y s12: les enseña cuando están enteras |
| `o1c` | 419,1 | La o1, con los ojos tapados | Volver a empezar en s8. Es lo único que queda de o1 |
| `s8` | 428,0 | Media de los últimos pesos | Volver a empezar en s9 |
| `s9` | 445,7 | La del minuto 14,5, antes de que se cayera | Volver a empezar en s10 |
| `s10` | 476,1 | La otra candidata del examen. Media | Es maestra de s11 y s12: les enseña cuando les faltan patas |
| `s11` | 503,7 | La penúltima. Media | De ella sale s12 |
| **`s12`** | 545,0 | **La de la página.** Media | Es la que se examinó, sin redondear |
| `s12-ronda-1` | 503,7 | s12 cuando acababa de empezar: su primera ronda, desde `s11`, con el programa de aquel día sin reescribir | Comprobar que el de ahora hace lo mismo |
| `h10` | 527,3 | La última de las doce que intentaron hacerlo todo con una sola red | Ver lo que le faltaba: con seis centros en fila anda en 37 cuerpos de 48, y `nueva` en 46 |

- `../examen/ex_red.bin` es `s12` y `../examen/ex_s10.bin` es `s10`, con los números redondeados como van en la página. Ninguno se aparta más de 0,00015.
- La primera de todas, `nueva`, está en [`../../libre/cadena/`](../../libre/cadena/LEEME.md). La de siempre, que hace de maestra en llano en t1, es `../../libre/pub.bin`.
- `enteras.txt` y `en-tres.txt`: cuántos cuerpos cruza cada una en terrenos de desarrollo. Son lo que escribe el examen, y con ellos se hace la tabla de [`../LEEME.md`](../LEEME.md#cuánto-cruzaba-cada-una), donde están las órdenes.
- Con estas, `../desde-cero.sh` puede empezar por la mitad: `DESDE=` g2, G, o1c, s8, s9, s10, s11 o s12.

Lo de `h10` sale de aquí, desde `../../libre/cadena/`. Sin `RED=` se mide `nueva`:

```
N=48 CLASES=largo COLS=con RED=../../terreno/pesos/h10.bin node final.mjs 5000000
```

## Qué lleva cada fichero

Son 44.380 bytes: 11.093 números de 32 bits y uno de 64. Los 8.690 primeros son la red, los 2 siguientes el azar de sus gestos y los otros 2.401 el crítico, que solo hace falta para entrenar. El último número son las decisiones que lleva practicadas. Por él se sabe de quién sigue cada una, y `pruebas/terreno.test.mjs` mira que cuadre con los registros.

## La primera ronda, otra vez

La misma prueba lanza la primera ronda de s12 desde `s11`, con la orden de aquel día, y la compara con `s12-ronda-1`. Con un hilo sale idéntica, byte a byte. Con cuatro se separa menos de una cienmilésima de lo que se mueven los pesos, porque cambia el orden de las sumas. Si se le cambian las dos maestras, se separa 2,5 veces lo que se mueven.
