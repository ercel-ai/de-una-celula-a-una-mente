# Una marcha escrita a mano, con el mismo examen que la red

Es el mejor sustituto barato que se nos ha ocurrido para la que anda: una onda por pata y 18 números, sin red ni memoria (`marcha.h`). Los números los encuentra una búsqueda por evolución en la misma física (`busca.cpp`), de 4 a 13 minutos en cuatro núcleos. Hay tres, y una cuarta prestada:

| Marcha | Qué practicó |
|---|---|
| `sana.h` | entera y en llano |
| `completa.h` | además, con una pata recién perdida y en cuestas |
| `erguida.h` | lo mismo que `completa`, y le cuesta puntos ir arrastrándose |
| `volcada.h` | entera, con una pata recién perdida y empezando volcada. Son los 13 números de [`../marcha-a-mano/`](../marcha-a-mano/LEEME.md), con los otros cinco a cero |

`examina.sh` le pasa el mismo examen que a la red: el mismo motor, los mismos 192 cuerpos por caso y el mismo `datos.mjs`. Solo cambia quién manda en los músculos. Los resultados, cuerpo a cuerpo, en `medidas/`. La tabla, en [Resultados](../../../../docs/RESULTADOS.md#la-que-anda).

```
clang++ -O3 -march=native -ffast-math -std=c++20 -pthread -Wno-everything -I../.. busca.cpp -o busca
./busca erguida 250 1 > erguida.h
./examina.sh erguida        # erguida.json, igual que medidas/erguida.json
```

**Lo que dice.** Para andar no hace falta una red. La marcha erguida va más deprisa que ella en llano, sin una pata y en cuestas.

**Lo que se le da y la red no tiene.** Un reloj común a todas las patas, el rumbo en cada una y la lista de las que faltan. A la red, el rumbo solo se le da al centro, y ninguna pieza sabe más que lo suyo y lo que le cuentan las que toca.

**Lo que no hace ninguna.** Levantarse si empieza volcada. La que lo practicó, y perdía puntos por no ir derecha, avanza a 0,82 metros por segundo, pero de espaldas: pasa por el suelo el 87,6 % del tiempo, y la red el 2,5 %. Y, claro, tampoco vuelven a montarse.

En [`../marcha-a-mano/`](../marcha-a-mano/LEEME.md) hay otra más sencilla, de 13 números, que es la que cita la página. Salió de otra búsqueda y dice lo mismo.
