# Las cinco búsquedas de la fórmula

Cada fichero son los tres juegos de 45 números de una búsqueda, seguidos: el de todas las patas, el de cuando falta alguna y el de cuando quedan tres. La fórmula y lo que mueve cada número están en [`../regla.h`](../regla.h). Los encuentra [`../busca_formula.cpp`](../busca_formula.cpp).

La elegida es **`rg_61n`**. La del examen y la de la página es esa, con cuatro decimales: `../examen/ex_regla.txt`.

| | Enteras, de 1.152 | Una o dos patas menos, de 2.304 | En tres patas, de 1.152 | Segunda pregunta, de 384 |
|---|---|---|---|---|
| **`rg_61n`** | 659 | 721 | 184 | 118 |
| `rh_71` | 659 | 711 | 183 | 123 |
| `ri_81` | 659 | 709 | 166 | 96 |
| `ri_82` | 659 | 684 | 153 | 98 |
| `ri_83` | 659 | 683 | 171 | 101 |

Son los cuerpos que cruzan en terrenos de desarrollo (semilla 900000). Salen igual al volver a medirlos, desde `../examen/`:

```
F="regla:../formulas/rg_61n.txt regla:../formulas/rh_71.txt regla:../formulas/ri_81.txt regla:../formulas/ri_82.txt regla:../formulas/ri_83.txt"
node examen.mjs juegos.json 900000 96 $F -- 1,2,3,4 .4,.6,.8 0,1,2,3    # las tres primeras columnas
node examen.mjs segunda.json 900000 192 $F -- 1,3 .6 3                  # la última
```

**Cómo se eligió.** La regla escrita era coger la que más cruzara en la segunda pregunta, y ahí gana `rh_71` por cinco cuerpos. Después se cambió, antes del examen y a favor de la fórmula: cada juego, de la búsqueda que mejor lo haga. Los tres salieron de `rg_61n`. Está contado, con sus horas, en [`../ANTES_DE_MEDIR.md`](../ANTES_DE_MEDIR.md) (01:16 y 01:22 UTC).

**De dónde sale cada una.**

- El primer juego es el mismo en las cinco. Viene de una búsqueda anterior, de más de 200 millones de decisiones según se apuntó, de la que no hay nada más. Sus tres últimos números son cero: se añadieron después y solo cuentan cuando faltan patas. Creemos que es el que copió la red en g2 y g3. El fichero de aquel día, `r2.txt`, no se guardó.
- `rg_61n` es la más antigua, de las búsquedas que se apuntaron a las 21:38 UTC del 24 de diciembre. De sus compañeras no se guardó nada. Nació con 42 números por juego y después se le añadieron los tres ceros.
- `rh_71` empezó en los mejores números de las anteriores, y ya contaba los metros desde que se suelta la última pata. Pero puntuaba 13 segundos y no 15. De la 72 y la 73 no se guardó nada.
- `ri_81`, `ri_82` y `ri_83` son la búsqueda que vale como «la misma práctica que la red»: puntúan lo que se examina y pierden las patas como en el examen. Son 200 millones de decisiones por juego, dos juegos y tres semillas. Las órdenes fueron estas, con el nombre que tiene ahora el programa:

```
for s in 81 82 83; do ./busca_formula $s 200 ri_${s}a.txt INICIO .3 2; done          # el de tres patas
for s in 81 82 83; do ./busca_formula $s 200 ri_${s}.txt ri_${s}a.txt .3 1; done     # y el de alguna menos
```

**No se pueden repetir enteras.** No se guardó qué fichero era `INICIO`, ni los pasos intermedios, ni los registros. De las órdenes de `rg_61n` y `rh_71`, tampoco nada.

## Dos buscadas solo para la carrera

La carrera de la película es en un solo suelo y con tres patas. ¿Y si la fórmula pierde porque sus números se buscaron para todos los suelos? Quien juzga el proyecto hizo dos búsquedas solo para esa carrera, el 25 de diciembre de 2026: `carrera-1.txt` y `carrera-2.txt`.

| | Parte de | Llega, de 384 | Con la salida de antes, de otras 384 |
|---|---|---|---|
| La de la página | | 95 | 61 |
| `carrera-1` | `rg_61n` | 109 | 74 |
| `carrera-2` | `rh_71` | 103 | 88 |
| **La red** | | **349** | 348 |

La primera columna de cifras se ha medido para el repositorio, en las mismas 384 carreras de [`../examen/carrera.json`](../examen/carrera.json). La segunda es de quien las buscó: sorteos 70000 a 70383, y las carreras no están aquí.

La búsqueda es la de [`../busca_formula.cpp`](../busca_formula.cpp), con estos cambios:

- los 160 terrenos son de bloques, de dureza 0,7 a 0,9;
- los cuerpos tienen cinco patas y pierden dos, y las tres que quedan rodean el cuerpo;
- solo se mueve el tercer juego de números, el de tres patas. Los otros dos se quedan como estaban;
- cada una gasta 300 millones de decisiones. Las semillas son 501 y 502, y los primeros pasos, 0,25 y 0,35.

El programa con esos cambios no está aquí. Lo que fue escribiendo, en [`registros/`](registros/): en sitios nuevos de esos, `carrera-1` pasa de cruzar el 23,8 % al 32,1 %.
