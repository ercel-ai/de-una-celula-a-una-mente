# Volver a montarse con una fórmula

¿Hace falta una red para que las patas sueltas vuelvan al cuerpo? No. Un juez de IA que revisó este repositorio escribió una fórmula que lo hacía 98 de 100 veces, en 12,8 segundos de mediana (`juez.h` y `medidas/juez-*.json`). Aquí está la misma idea con sus números buscados en la misma física, y lo hace siempre:

| Quién manda | Desmontada entera | Mediana (s) | Peor (s) | Le arrancan una pata | Mediana (s) | Peor (s) |
|---|---|---|---|---|---|---|
| La fórmula | 100 de 100 | 9,6 | 17,5 | 100 de 100 | 5,9 | 11,5 |
| La red | 100 de 100 | **6,7** | 11,4 | 100 de 100 | **5,2** | 13,2 |

Es el mismo examen: el mismo motor, los mismos 100 casos y sin las ayudas de la página. A los dos se les suma el azar de los gestos que lleva la página, y la fórmula no practicó con él. Sin ese azar (`AZAR=0`) tardan menos los dos: desmontada entera, 8,3 segundos la fórmula y 5,8 la red; con una pata arrancada, 5,8 y 5,1. Que la red tarde menos es lo que le queda de ventaja en esto.

**La fórmula** (`repta.h`). Cuatro ondas con el mismo compás en cada pata suelta y 14 números (`pata.h`). Con el cuerpo montado mandan las dos marchas de [`../marcha-18/`](../marcha-18/LEEME.md), 18 números cada una: en total, 50.

**Lo que se le da.** Hacia dónde está el centro y de qué lado ha caído la pata, como a la red. Pero la red solo le dice dónde está el centro al primer tramo, que se lo cuenta a los otros por mensajes. La fórmula mueve los tres a la vez, sabiéndolo todos, y con un reloj común que la red no tiene.

**La búsqueda** (`busca.cpp`). Evolución sencilla, 400 vueltas, con patas lanzadas alrededor de un centro quieto. Tres semillas, y se queda la que mejor nota saca practicando, 0,82, no en el examen. Las otras dos, 0,77 y 0,77, consiguen que lleguen al cuerpo 475 y 460 patas de 480; esta, las 480. Lo que fue apuntando cada una, en `busqueda/`.

```
clang++ -O3 -march=native -ffast-math -std=c++20 -pthread -Wno-everything -I../.. busca.cpp -o busca
./busca 400 1 > pata.h     # unos diez minutos con cuatro núcleos
./examina.sh pata          # medidas/pata-*.json, un cuarto de minuto
./examina.sh red           # medidas/red-*.json
./examina.sh juez          # medidas/juez-*.json, la primera
AZAR=0 ./examina.sh pata   # medidas/pata-sin-azar-*.json; con red, igual
```
