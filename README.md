<img src="marca/ercel_globe_SOLO-ICONO.svg" width="56" alt="">

# De una célula a una mente

![Cuatro momentos de la obra, vistos en un navegador: escribe, anda, dibuja y caza](docs/figuras/obra.jpg)

**Ercel.** Cuatro inteligencias artificiales pequeñas, entrenadas desde cero en un procesador de servidor de cuatro núcleos. Una escribe, otra anda, otra termina dibujos y otra caza. Corren en tu navegador, sin servidor. Aquí está todo: el código, los pesos, los registros de cada entrenamiento, los exámenes y lo que salió mal.

[In English](README.en.md) | [Resultados](docs/RESULTADOS.md) | [Cómo está hecho](docs/INGENIERIA.md) | [Repetirlo](docs/REPRODUCIR.md) | [Lo que salió mal](docs/LO-QUE-SALIO-MAL.md) | [Límites](docs/LIMITES.md) | [Cómo se hizo](docs/COMO-SE-HIZO.md)

<!--tabla-->
| | Qué hace | Tamaño | Entrenamiento | Examen |
|---|---|---|---|---|
| [Escribe](entrenamiento/FICHA.md) | De una célula hace crecer una letra, y la recompone en parte si se rompe | 8.320 números y 128 por forma (36 formas) | 30.000 vueltas | recién arrancado un trozo coincide en un 60 % con la letra que toca; 100 pasos después, en un 79 %; a los 1.900, en un 63 % (2.304 heridas) |
| [Anda](cuerpo/FICHA.md) | Un cuerpo que aprende a andar y se vuelve a montar | 8.690 números | 44 minutos | va a 0,9 m/s si se le pide 1 (192 cuerpos) |
| [Dibuja](dibujo/FICHA.md) | Termina de cientos de maneras lo que empiezas | 4.427.020 números | 207 minutos | con medio dibujo acierta el 55,7 % entre 256 cosas (25.600 dibujos) |
| [Caza](decide/FICHA.md) | Tres cuerpos a la mitad de velocidad que su presa la rodean | 48.800 números | 34 minutos | 479 de 480 contra una presa perfecta |
<!--/tabla-->

Todo sin tarjeta gráfica. No hay modelos de otros por debajo ni bibliotecas de aprendizaje automático en lo que corre en la página: las redes, sus derivadas, los entrenadores, la física y los motores están escritos aquí, en C++ y C, y en GLSL el de las letras.

## Qué demuestra, aparte de fuerza bruta

Se puede medir. La que caza juega contra una presa que corre el doble y que usa la solución exacta del juego, también calculada aquí. Son las mismas 480 partidas en todas las filas:

<!--cuadro-->
| Quién decide | Gana, de 480 | Tarda de media, si gana |
|---|---|---|
| Nadie: van derechas a por ella | 0 |  |
| La red, sin imaginar y cada cuerpo por su cuenta | 38 | 29,7 s |
| 1.200 futuros a ciegas, sin red ni regla | 0 |  |
| 1.200 futuros con una regla parecida, escrita a mano | 440 | 22,7 s |
| Lo mismo, con la regla afinada y diciendo también qué jugadas mirar primero | 462 | 18 s |
| La red, sin imaginar y las tres a la vez | 447 | 22,3 s |
| Una regla escrita a mano, sin imaginar | 464 | 17,9 s |
| **1.200 futuros con la red entrenada** | 479 | 14,4 s |
<!--/cuadro-->

Un futuro es una simulación de la búsqueda, como en AlphaZero: avanza unas jugadas, llega a una posición nueva y la red dice qué espera de ella. No se juega hasta el final.

Con 1.200 futuros a ciegas, sin nada que los valore, no se gana ninguna. Valorándolos con una regla escrita a mano, 440, y 462 si la regla dice también qué jugadas mirar primero. La red sola gana 38 si cada cuerpo elige por su cuenta, y 447 si se le deja comparar todas las jugadas de las tres a la vez, mirando un solo movimiento por delante. El rival serio juega así. Es una buena regla escrita a mano (quitarle terreno a la presa y acercarse), que gana 464 sin imaginar nada. Lo que la red y la búsqueda ponen encima es el final: pierden una de 480 en vez de 16, y cazan en 14,4 segundos en vez de 17,9. Lo que corre en la página, WebAssembly con los números redondeados para que se descargue antes, gana 476 en el mismo examen.

La red no conoce esa regla. Aprendió jugando contra sí misma. Eso sí, recibe ya calculado el dato en que la regla se apoya: el terreno que le queda a la presa. Para saber cuánto pesa se entrenaron otras desde cero con la misma receta, con el dato y sin él. <!--terreno-->Las que reciben el dato ganan 479, 473, 480 y 480 partidas de 480; las que no, 409, 415 y 398.<!--/terreno--> O sea que ayuda. Sin él la red sigue cazando, pero gana menos que la regla escrita a mano, que sí lo usa.

Este juego es pequeño y también se puede resolver entero a fuerza de cálculo, unos 140 millones de situaciones por mundo. Esa solución está aquí, mueve a la presa y sirve para poner nota. La red no se entrenó con ella, aunque fue una prueba con ella la que nos llevó a darle el terreno.

También se han ido quitando decisiones, una a una, para ver qué pasa:

![Con la decisión y sin ella](docs/figuras/quitar.svg)

- **La que anda** es una sola red de 8.690 números copiada en cada pieza del cuerpo. Hacia dónde ir solo se le dice al centro. Las patas se enteran porque cada pieza lee la memoria de las que toca, y así el rumbo baja de tramo en tramo hasta los pies. Si se corta ese cable se paran los 192 cuerpos del examen. No siempre fue así: en la primera versión los mensajes sobraban, y lo descubrió un control hecho por nosotros. Se cambió el diseño y se entrenó otra vez. Está contado en [Lo que salió mal](docs/LO-QUE-SALIO-MAL.md#los-mensajes-sobraban). Andar, levantarse y volver a montarse no piden una red. Dos marchas escritas a mano que se turnan, una de pie y otra mientras está volcada, van a 1,04 metros por segundo y se levantan 189 de 192 veces. La red va a 0,9 y se levanta 184. Ellas van sin azar en los gestos, que les estorba; con el que lleva la red, a 0,95 y 187. <!--anda-->Y la de la página es una buena tirada, la mejor de cuatro: entrenada tres veces más desde cero, va a 0,68, 0,75 y 0,69.<!--/anda--> Con una fórmula más para las patas sueltas se vuelven a montar siempre, en 9,6 segundos; la red, en 6,7. Pero las fórmulas necesitan un reloj común y que todas las patas sepan el rumbo y cuáles faltan. La red lo hace sin reloj y sin esa lista, con los mismos números en cada pieza. Al centro se le dice también cuántas patas le quedan, pero no cuáles, y al primer tramo de una pata suelta, dónde está su cuerpo. Y se le puede cambiar el cuerpo sin entrenarla más: anda en 169 de 192 cuerpos sorteados que nunca practicó, de hasta cuatro centros, todos con el rumbo dicho, y doce patas. La fórmula, con sus pistas, en 179. Con todas las patas al mismo lado no sabe: 1 de 192. Y con solo tres patas, que sí practicó, 52.
- **La que dibuja** ocupa 3,4 MB, casi todo a 6 bits por número (4,6 en la página, que los lleva como texto), y hace 144 dibujos por segundo en un solo núcleo de servidor. Sin guardar lo que ya ha leído haría 3,9. La primera que entrenamos adivinaba bien y dibujaba flojo. La de ahora aprendió además cuáles son buenos, de las notas que unos revisores de IA, no personas, pusieron a 39.552 dibujos, y practicó con sus propios finales. Se pone nota ella misma: empieza 48 dibujos, abandona los que prometen menos, vuelve a mirar los ocho mejores y enseña uno. Con varios para elegir, otra red que solo ve la foto reconoce el 82 % de sus dibujos; si enseñara lo primero que le sale, el 65 %. Para eso la nota no es lo mejor: haciendo 32 y quedándose sin más con el que mejor reconoce, llegaría al 89,6 %. En una prueba a ciegas, con las condiciones escritas antes de que existiera, otros revisores de IA la prefieren a la primera red 359 veces de 384, y los dibujos flojos bajan del 60 al 7 %. Son 32 comienzos de cosas muy corrientes; en otra, que hizo quien la entrenó, con 256 de personas y de muchas más cosas, bajan del 57 al 16 %. No se la reconoce más que a la primera, ahí empatan: según esos revisores, los dibujos están mejor hechos. Cambiaron a la vez el tamaño, las notas, la práctica y la forma de elegir, y no sabemos cuánto pone cada cosa. El entrenador, escrito a medida, fue con la primera red 2,5 veces más rápido que la mejor versión que conseguimos en PyTorch, en la misma máquina.
- **La que escribe** no guarda ninguna imagen: 8.320 números comunes a todas las letras y 128 más por letra. Cada célula solo ve a sus ocho vecinas. Se entrena rompiendo letras y dejándolas vivas de una vuelta a otra. En el examen, arrancarle un trozo la deja en un 60 % de la letra que toca; 100 pasos después coincide en un 79 %. Entrenada igual pero sin romperlas, en un 69 %. Sin ninguna de las dos cosas, en un 53 %. Con muchos más pasos todas se deforman: a los 1.900 coincide en un 63 %, poco más de lo que dejó la herida. O sea que aguanta, no mejora: recién heridas se reconocen 89 de cada 100, y al final 81. En las otras dos redes, 76 y 29. Entrenada dos veces más desde cero, a los 100 pasos sale parecido, un 77 % las dos veces. El final cambia más de una vez a otra: un 70 y un 71 %, y se reconocen 88 de cada 100. Las otras dos redes solo se han entrenado una vez.

![Lo que pasa al arrancarle un trozo a la letra](docs/figuras/repara.svg)

![Lo que aprenden](docs/figuras/aprender.svg)

El escalón de la que escribe, a las 5.000 vueltas, es cuando se le empiezan a romper las letras. La caída de la que anda, en el minuto 35, cuando se deja de decir a las patas hacia dónde ir.

## Compruébalo

```
make prueba
```

Tarda alrededor de un minuto, en Linux, y necesita Node 22, g++, clang 18.1.3 y, para el motor de los dibujos, ziglang 0.17.1. Lo que falte se salta y se dice; sin AVX-512 se saltan varias. Comprueba que:

1. El código de este repositorio es el que corre en la página: los cuatro motores (la que anda lleva dos) y el examen de las letras, recompilados, salen **iguales byte a byte**.
2. Los pesos de la página son los que salieron de los entrenamientos.
3. Las derivadas escritas a mano de tres de los entrenadores son correctas, comparadas con diferencias finitas. El de los dibujos necesita un procesador con AMX: se comparó aparte con PyTorch y no pasa la comprobación más estricta (ver [Límites](docs/LIMITES.md)).
4. Las redes siguen sabiendo hacer lo suyo: cuatro exámenes en pequeño.
5. El entrenamiento de la que anda, vuelto a lanzar desde cero con un solo hilo, pasa en los primeros segundos por los mismos pesos que se guardaron aquel día.
6. El programa que hace crecer las letras en la tarjeta gráfica calcula lo mismo que la red, comparado célula a célula en un navegador (si está Playwright).
7. Las tablas y las figuras dicen las mismas cifras que los datos, y las principales de los textos de la página, también.

Para verlo funcionando, `make web` y abre `http://localhost:8000`.

## Cómo está ordenado

| Carpeta | Qué hay |
|---|---|
| [`entrenamiento/`](entrenamiento/FICHA.md) | la que escribe: entrenador, formas, pesos y registros |
| [`cuerpo/`](cuerpo/FICHA.md) | la que anda: física, red, entrenador, medidas y registros |
| [`dibujo/`](dibujo/FICHA.md) | la que dibuja: datos, entrenador, motor, pesos y registros |
| [`decide/`](decide/FICHA.md) | la que caza: red, búsqueda, solución exacta, entrenador y registros |
| `web/` | la obra completa, tal como se ve |
| `docs/`, `resultados/`, `pruebas/`, `herramientas/` | documentos, segunda medida, comprobaciones y los programas que escriben tablas y figuras |

El código está en español. Cada carpeta tiene su ficha: qué hace, con qué aprendió, cuánto acierta y dónde falla.

## De quién son las ideas

Ninguna de las cuatro ideas de base es nuestra, y no decimos ser los primeros en nada. Las letras parten de los autómatas celulares neuronales de Mordvintsev y otros (2020); el cuerpo, de las redes modulares de Pathak (2019) y Huang (2020); los dibujos, de sketch-rnn (Ha y Eck, 2017) y del transformer (Vaswani y otros, 2017); la caza, de AlphaZero (Silver y otros, 2018). Los dibujos de ejemplo son de Quick, Draw!, de Google (CC BY 4.0). La lista completa, con licencias, en [AVISOS.md](AVISOS.md).

Hecho en un día y una noche, del 23 al 24 de diciembre de 2026, con Claude Code. [Cómo se hizo](docs/COMO-SE-HIZO.md) lo cuenta.

## Licencia

Ver [LICENSE](LICENSE).
