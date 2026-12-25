# Una presa que solo practica escaparse

En el [mundo grande](../LEEME.md) de «La que caza», a la presa la mueve la misma red que la persigue. Así nadie había intentado de verdad ganarle: tres jueces de un jurado de IA lo dijeron. Aquí se entrena a una presa solo para escaparse de la red, que mientras tanto no aprende nada. Y a otra, con la misma receta, solo para escaparse de nuestra mejor regla escrita a mano. La pregunta es doble: cuánto se hunde cada una ante la presa que la ha estudiado, y si aun así la red caza más que la regla.

**Lo que salió.** La presa aprendió. De 240 partidas, la red cazaba a la de siempre en 211; a la nueva, en **177**. La regla baja de 173 a **132**. Cada una contra la presa que la estudió, la red sigue por delante.

La idea de entrenar a un rival contra una red que no cambia, para buscarle el punto flaco, no es nuestra: es de Gleave y otros, [«Adversarial Policies: Attacking Deep Reinforcement Learning»](https://arxiv.org/abs/1905.10615) (ICLR 2020). Contra programas de go la usaron Wang, Gleave y otros, [«Adversarial Policies Beat Superhuman Go AIs»](https://arxiv.org/abs/2211.00241) (ICML 2023). Sus cifras no se comparan con estas.

## El criterio
Qué se iba a medir, y cuándo se diría que empatan, se escribió antes de entrenar: [`criterio.txt`](criterio.txt), con los añadidos y su hora. En resumen:

- Las dos presas parten de los mismos pesos, los de la presa de siempre (`final-pagina.bin`), y practican lo mismo. Se examina la última red de cada una, sin elegir entre fotos.
- El examen es el del mundo grande, las mismas 240 salidas: 60 mundos de 30 por 18, seis cazadoras y dos minutos. Las presas nuevas no las habían visto. Una sola pasada.
- Se comparan salida a salida, con la prueba de los signos. Si p pasa de 0,01, empatan.

Las cifras contra la presa de siempre ya se conocían al escribirlo: se habían medido ese mismo día.

## El resultado
N es la presa que practicó contra la red y R, la que practicó contra la regla (`regla:.6:8:256`, en [`../mira.h`](../mira.h)). Cazadas, de 240:

| | Presa de siempre | Presa N | Presa R |
|---|---|---|---|
| La red | 211 | 177 | 210 |
| La regla | 173 | 157 | 132 |
| La red, en un minuto | 174 | 138 | 176 |
| La regla, en un minuto | 112 | 104 | 80 |

En cuántas salidas caza solo una de las dos. Las tres primeras filas son las preguntas del criterio:

| La primera | La segunda | Solo la primera | Solo la segunda | p | p por mundos | p por sorteos |
|---|---|---|---|---|---|---|
| la red, a la de siempre | la red, a N | 40 | 6 | < 0,000001 | < 0,000001 | 0,000061 |
| la regla, a la de siempre | la regla, a R | 67 | 26 | 0,000025 | 0,00082 | 0,0013 |
| la red, a N | la regla, a R | 64 | 19 | < 0,000001 | 0,0019 | 0,0013 |
| la red, a la de siempre | la red, a R | 10 | 9 | 1 | 1 | 1 |
| la regla, a la de siempre | la regla, a N | 45 | 29 | 0,081 | 0,071 | 0,077 |
| la red, a N | la regla, a N | 50 | 30 | 0,033 | 0,073 | 0,26 |
| la regla, a N | la regla, a R | 58 | 33 | 0,011 | 0,19 | 0,077 |
| la red, a R | la regla, a R | 84 | 6 | < 0,000001 | < 0,000001 | 0,0000038 |

La columna que manda es la primera p. Las otras dos se añadieron después, porque las salidas no son del todo independientes. «Por mundos» cuenta en cuántos de los 60 mundos caza más cada una, por si las cuatro partidas de un mundo se parecen. «Por sorteos» junta además las tres semillas: el azar con el que se colocan las cazadoras sale del número del mundo y de la partida, y es el mismo en las tres, en mapas distintos. Quedan 20 grupos. Contando de cualquiera de las tres maneras, las tres respuestas son las mismas.

**¿Se quedó corta la práctica?** Puede. En las dos semillas de prueba, 64 partidas, con 0, 0,3, 0,6, 0,9, 1,5, 2,1 y 3 millones de jugadas, la red caza 59, 58, 55, 51, 51, 53 y 47; la regla, 55, 43, 51, 47, 41, 39 y 39. Al parar aún bajaba, o al menos no subía. Con 64 partidas no se puede asegurar más.

**Cómo imagina.** Al jugar, cada presa piensa 400 futuros por paso. En ellos puede buscar lo que más les conviene a las cazadoras (`g:`) o prever lo que suelen hacer (`p:`). Se probó antes del examen, en otros 32 mundos: con `g:` la red caza a N en 48 de 64 y con `p:` en 55; la regla, a R, en 31 y en 42. Las dos se examinan con `g:`.

## Otras 480 salidas
Después, otro jurado de IA repitió el examen con seis semillas nuevas, 880201 a 880206. Las cazadas, de 480; la red contra R, de 160:

| | Presa de siempre | Presa N | Presa R |
|---|---|---|---|
| La red | 403 | 366 | 141 |
| La regla | 356 | 340 | 289 |

En cuántas salidas caza solo una de las dos:

| La primera | La segunda | Solo la primera | Solo la segunda | p | p por mundos | p por sorteos |
|---|---|---|---|---|---|---|
| la red, a la de siempre | la red, a N | 48 | 11 | 0,0000012 | 0,00018 | 0,0074 |
| la regla, a la de siempre | la regla, a R | 107 | 40 | < 0,000001 | < 0,000001 | 0,0044 |
| la red, a N | la regla, a R | 99 | 22 | < 0,000001 | < 0,000001 | 0,0000019 |
| la red, a N | la regla, a N | 77 | 51 | 0,027 | 0,017 | 0,81 |

Las tres respuestas son las mismas. Contra N, la red vuelve a cazar algo más que la regla y tampoco baja de 0,01: por la regla escrita, empate. Que salga dos veces hacia el mismo lado hace pensar que gana por poco, pero contando por sorteos no se ve: 10 grupos a favor y 8 en contra. Los sorteos con los que se colocan son los mismos que en el examen.

Se repite con `SEMILLAS="880201 880202 880203 880204 880205 880206" bash examen.sh otras`. Las partidas están en `medidas/otras-salidas/`: los ficheros `mio-` son las dos primeras semillas y los `mas-`, las otras cuatro. La red contra R solo se jugó en las dos primeras, y por eso son 160. Las cuentas, en `registros/cuenta-otras-salidas.txt`.

## Lo que se puede decir
- Entrenamos a una presa solo para escapar de la red. De 240, cazaba 211; a esta, 177.
- Nuestra mejor regla, contra la presa que la estudió a ella, baja de 173 a 132.
- Lo que aprendió la presa de la regla no le sirve contra la red: 210 frente a 211.

## Lo que no se puede decir
- **Que la red gana a la regla contra cualquier presa.** Contra N empatan con la regla escrita: 177 y 157, p = 0,033, y en las otras 480 salidas, 366 y 340, p = 0,027. Si hay ventaja, es pequeña. En un minuto sí caza más, 138 y 104, pero esa cuenta no estaba en el criterio.
- **Que sean presas perfectas,** o que 177 sea lo peor que le puede pasar a la red. Es un solo entrenamiento de cada una.
- **Que sean tres millones de jugadas huyendo.** Son tres millones contando las de las cazadoras. De la presa son tres de cada cuatro, unos 2,2.
- **Que aprendiera a huir desde cero.** Esta práctica fue solo para escaparse, pero las dos parten de la presa de siempre, que se crio jugando contra esta misma red y en esa crianza también cazaba. Si alguna salía con ventaja era N, no R.
- **Que la regla se hunda más que la red.** En el examen pierden casi lo mismo, 41 y 34. En las otras 480 salidas, 67 y 37. No estaba en el criterio y no se ha comparado.
- **Que lo aprendido contra la red no sirva contra la regla.** 157 frente a 173 puede ser azar, y puede no serlo.
- **Que practicaran siempre contra las cazadoras del examen.** En ocho de cada diez partidas pensaban la cuarta parte: 300 futuros en vez de 1.200 y 64 jugadas en vez de 256.
- **Que la red no pueda aprender a cazar a la nueva.** No se ha probado: no ha vuelto a practicar.
- **Que saliera a la primera.** Está justo debajo.

## La primera receta, que no funcionó
Se empezó con otra, igual para las dos: 1,5 millones de jugadas contra las cazadoras a plena fuerza, con la presa previendo lo que harían (`p:`) y pensando más en cada jugada, 256 futuros o 96. A los 20 minutos iban por 217.000 y 385.000 jugadas y no se escapaban más que la de siempre. Se juzgó por las últimas fotos guardadas. Contra la red, a las 150.000 jugadas caían 29 de 32, o 27 buscando con `g:`; la de siempre, 28. Contra la regla, 29 y 31 a las 150.000 jugadas y 30 y 30 a las 300.000; la de siempre, 29. Se tiraron las dos y se empezó de nuevo, antes de tocar el examen.

Lo que cambió, también para las dos: la presa busca lo que más les conviene a ellas, practica en ocho de cada diez partidas contra cazadoras que piensan la cuarta parte, piensa menos en cada jugada y duda menos al elegirla. Así caben más partidas: tres millones de jugadas, unas 10.000 partidas contra la red y unas 9.000 contra la regla. El programa de entonces y lo que se midió están en [`registros/primera/`](registros/primera/).

## Los registros
Horas UTC, del 24 al 25 de diciembre de 2026. En las órdenes, los programas tienen el nombre de aquí. Los pesos se guardaban en `r/`.

| Qué | Hora | Orden | Dónde está |
|---|---|---|---|
| la presa de siempre y las dos maneras de imaginar, sin entrenar | antes de entrenar | `VEL=3 ./medirg base-775002.csv 16 2 775002 30 18 6 600 g:final-pagina.bin:1200,regla:.6:8:256 g:final-pagina.bin:400,p:final-pagina.bin:400` | `registros/primera/base-775002.csv` |
| la primera receta, las dos a la vez | 22:42 a 23:02 | con el programa de entonces, `./entrenapresa-primera r/N.bin 1500 final-pagina.bin g:final-pagina.bin:1200 1e-3`, y lo mismo con `regla:.6:8:256`. La orden no se guardó: esta es la que dicen su cabecera y el criterio | `registros/primera/N.log`, `R.log` |
| cómo iban | hacia las 23:00 | las fotos, con `g:` y con `p:`: la N en la semilla 775002, la R en la 775003 | `registros/primera/prog-*.csv` |
| la presa N, 90,9 minutos | 23:08 a 00:39 | `LIGERAS=g:final-pagina.bin:300 FOTOS=r/N CADA=300 ./entrena-presa r/N.bin 3000 final-pagina.bin g:final-pagina.bin:1200 1e-3` | `registros/N.log` |
| la presa R, 100,1 minutos, a la vez y con menos prioridad | 23:08 a 00:48 | `LIGERAS=regla:.6:8:64 FOTOS=r/R CADA=300 ./entrena-presa r/R.bin 3000 final-pagina.bin regla:.6:8:256 1e-3` | `registros/R.log` |
| cómo imagina cada una | 00:48 a 00:54 | en `entrena.sh` | `medidas/elige-*.csv`, `registros/examen.txt` |
| el examen | 00:54 a 01:14 | en `examen.sh`, los `p-*.csv` | `medidas/p-*.csv`, `registros/examen.txt` |
| la regla contra la presa de siempre, jugada otra vez para guardar las trazas | hasta las 01:25 | en `examen.sh`, los `siempre-*.csv` | `registros/trazas.txt` |
| la curva | desde las 01:15 | en `entrena.sh` | `medidas/practica-*.csv`, `registros/practica.txt` |
| el examen, repetido en otra máquina | 03:49 a 05:49 | en `examen.sh`, los `p-*.csv` | `registros/repetido.txt` |

En los registros, `la cazan 24/35` son las partidas de la práctica que empiezan como las del examen y duran hasta dos minutos. `preve` es cuántas veces acierta lo que hará cada cazadora.

## Ficheros
- `entrena-presa.cpp`: el entrenamiento. Es el de [`../entrenag.cpp`](../entrenag.cpp) con las cazadoras quietas; lo que comparten está en [`../practica.h`](../practica.h). La red y sus derivadas son las mismas, y las comprueba `../gradg.cpp`: solo cambia de qué se aprende. De las jugadas de la presa, qué jugar y cuánto le queda; de las de ellas, qué han hecho, para preverlo.
- `entrena.sh`: las dos presas, de principio a fin. `examen.sh`: el examen.
- `cuentapresa.py`: el recuento. Lo que da está en `registros/cuenta.txt` y `registros/cuenta-sorteos.txt`.
- `comprueba.cpp`: que la regla rápida ([`../rapida.h`](../rapida.h)) cuenta y juega igual que la de siempre. Hay que compilarlo con `g++`: con `clang++` salen las mismas jugadas, pero cambia el último decimal de una de cada diez cuentas.
- `pesos/`: las dos presas examinadas, `presa-red.bin` (N) y `presa-regla.bin` (R); las mismas sin redondear, y `elegidas.txt`, cómo imagina cada una.
- `medidas/`: los CSV, partida a partida; en `otras-salidas/`, los de las 480 de después. Los de la presa de siempre son los `x-*.csv` de [`../medidas/`](../medidas/).
- `pantalla/`: de las partidas a la página. `datospresa.py` escribe `web/datos-presa.js`, con las cifras y los textos de `textos.json`, y `web/datos-presa-partidas.js`, con las 960 partidas que se pueden ver allí.

No están aquí las partidas con todas sus casillas, 4,7 MB comprimidas, ni las fotos de las dos redes, 5,8 MB. Las primeras se rehacen con el examen. Las fotos, no: sin ellas `practica-*.csv` no se puede volver a medir, solo repetir con otras presas.

## Repetirlo
Desde esta carpeta. El examen, algo más de media hora en cuatro núcleos con AVX-512:

    bash examen.sh salida
    cmp salida/cuenta.txt registros/cuenta.txt && echo igual
    for s in 424301 424302 424303; do
      cut -d, -f1-7 salida/p-$s.csv | cmp - medidas/p-$s.csv && echo igual
    done

Lo repetimos en otra máquina ([`registros/repetido.txt`](registros/repetido.txt)). De las 960 partidas de los `p-*.csv` salen iguales, casilla a casilla, 959. En la otra, la última del primer mundo de 424303, la red caza a N en 112 turnos y no en 100. Las cuentas no cambian. No es el azar: `-march=native` hace que `g++` ordene las sumas según el procesador, cambia el último decimal y alguna vez deshace un empate de otra manera. Compilando con otra opción, esa partida también sale como en el examen: `OPCIONES=-mtune=sapphirerapids bash examen.sh salida`. Con ella solo se ha repetido ese mundo.

Solo las primeras partidas, en menos de un minuto: `SEMILLAS=424301 MUNDOS=1 PARTIDAS=1 bash examen.sh salida`.

El recuento, desde lo guardado:

    python3 cuentapresa.py medidas/p-*.csv ../medidas/x-*.csv | cmp - registros/cuenta.txt && echo igual
    python3 cuentapresa.py --sorteos medidas/p-*.csv ../medidas/x-*.csv

    python3 cuentapresa.py medidas/otras-salidas/*.csv | cmp - registros/cuenta-otras-salidas.txt && echo igual

Los datos de la página, con el examen entero ya pasado. El de las partidas sale idéntico si todas lo son; en el otro, `web/` lleva los mismos datos con las líneas cortadas:

    python3 pantalla/datospresa.py salida salida
    cmp salida/datos-presa-partidas.js ../../../../web/datos-presa-partidas.js && echo igual

La regla rápida contra la de siempre, 600.000 cuentas y 360 jugadas, en menos de un minuto:

    mkdir -p salida
    g++ -O3 -march=native -ffast-math -std=c++20 comprueba.cpp -o salida/comprueba && salida/comprueba

Entrenar otras dos presas, unas dos horas, y examinarlas. No salen las mismas: con varios hilos cambia el orden de las cuentas.

    bash entrena.sh nueva
    bash examen.sh salida nueva
