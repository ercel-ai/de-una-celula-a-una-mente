# Una marcha escrita a mano, con el mismo examen que la red

Es el mejor sustituto barato que se nos ha ocurrido para la que anda: una onda por pata y 18 números, sin red ni memoria (`marcha.h`). Los números los encuentra una búsqueda por evolución en la misma física (`busca.cpp`), de 4 a 13 minutos en cuatro núcleos:

| Marcha | Qué practicó |
|---|---|
| `sana.h` | entera y en llano |
| `completa.h` | además, con una pata recién perdida y en cuestas |
| `erguida.h` | lo mismo que `completa`, y le cuesta puntos ir arrastrándose |
| `levanta.h` | lo mismo que `erguida`, y además empezando volcada |
| `relevo.h` | son dos: `erguida` y otros 18 números que solo mandan mientras el cuerpo está vencido más de 60 grados, y que practicaron eso |
| `volcada.h` | entera, con una pata recién perdida y empezando volcada. Son los 13 números de [`../marcha-a-mano/`](../marcha-a-mano/LEEME.md), con los otros cinco a cero |

`examina.sh` le pasa el mismo examen que a la red: el mismo motor, los mismos 192 cuerpos por caso y el mismo `datos.mjs`. Cambian dos cosas: quién manda en los músculos, y que a la marcha no se le pone azar en los gestos, que a la red le ayuda y a ella le estorba. Con el de la red (`AZAR=1`), las dos marchas que se turnan van a 0,95 metros por segundo en llano en vez de 1,04, y se levantan 187 veces en vez de 189. Siguen yendo más deprisa que ella en llano y sin una pata (0,87 contra 0,76), y en cuestas quedan igual. Con las rodillas cruzadas dejan de avanzar. Los resultados, cuerpo a cuerpo, en `medidas/`. La tabla, en [Resultados](../../../../docs/resultados/la-que-anda.md#contra-una-marcha-escrita-a-mano).

```
clang++ -O3 -march=native -ffast-math -std=c++20 -pthread -Wno-everything -I../.. busca.cpp -o busca
./busca erguida 250 1 > erguida.h
./busca relevo 400 1 > relevo.h      # usa la erguida.h que haya
./examina.sh relevo                  # relevo.json, igual que medidas/relevo.json
AZAR=1 ./examina.sh relevo           # relevo-con-azar.json, igual que el de medidas/
```

**Lo que dice.** Para andar no hace falta una red, y para levantarse, tampoco. Las dos marchas que se turnan van más deprisa que ella en llano y sin una pata (en cuestas también, pero con el mismo azar en los gestos empatan), y se levantan 189 de 192 veces; la red, 184 ([`../volcada/`](../volcada/LEEME.md)).

**Lo que se le da y la red no tiene.** Un reloj común a todas las patas, el rumbo en cada una y la lista de las que faltan. A la red, el rumbo solo se le da al centro, y con él, cuántas patas le quedan, no cuáles. Lo demás es lo que nota cada pieza y lo que le cuentan las que toca.

**Lo que una sola no consigue.** Con 18 números, la que practicó de todo se levanta 171 veces, pero se atasca en las cuestas: en colinas casi se paran 167 de 192. Buscada otra vez con otra semilla, 168 y 163. Y si solo practica levantarse, 150.

**Lo que no se ajustó.** Los 60 grados se fijaron antes de medir y no se han tocado. Con otra semilla, el relevo se levanta 188 veces. Turnando la erguida con marchas buscadas sin relevo (las dos semillas de `levanta` y la que solo practica levantarse), 158, 163 y 126. Los cuerpos con los que se elige cada marcha no son los del examen. De todas estas otras semillas no guardamos ni los números ni las salidas.

**Volver a montarse.** Tampoco pide una red: estas dos marchas y una fórmula de 14 números para las patas sueltas lo hacen 100 de 100 veces, aunque tardan más que ella ([`../montarse/`](../montarse/LEEME.md)).

En [`../marcha-a-mano/`](../marcha-a-mano/LEEME.md) hay otra más sencilla, de 13 números, que salió de otra búsqueda. Anda igual de deprisa, pero si empieza volcada va de espaldas.
