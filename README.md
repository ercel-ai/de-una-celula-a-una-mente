<img src="marca/ercel_globe_SOLO-ICONO.svg" width="56" alt="">

# De una célula a una mente

**Ercel.** Cuatro inteligencias artificiales pequeñas, entrenadas desde cero en un procesador de servidor de cuatro núcleos, sin tarjeta gráfica y sin partir de modelos de otros. Una escribe, otra anda, otra termina dibujos y otra caza. Corren en tu navegador, sin servidor.

![Cuatro momentos de la obra, vistos en un navegador: escribe, anda, dibuja y caza](docs/figuras/obra.jpg)

<!--tabla-->
|  | Qué hace | Tamaño y entrenamiento | En el examen | Con qué se compara |
| --- | --- | --- | --- | --- |
| [Escribe](entrenamiento/FICHA.md) | De una célula hace crecer una letra, y la recompone en parte si se rompe | 8.320 números y 128 por forma (36 formas), 51.000 vueltas | una herida la deja en un 60 % de su letra; 100 pasos después, un 80 %, y a los 1.900, un 80 %, por una regla escrita a mano que la duerme | a los 100 pasos, si solo practicó crecer, un 55 %; a los 1.900, sin esa regla, un 65 % |
| [Anda](cuerpo/FICHA.md) | Un cuerpo que aprende a andar y se vuelve a montar | 8.690 números, 44 minutos | va a 0,9 m/s si se le pide 1 (192 cuerpos). Es la mejor de cuatro: las otras, de 0,68 a 0,75. Otra versión, en tres patas y por suelo roto, llega 349 de 384 veces a la meta. Es el suelo donde más se separan: en la prueba escrita antes, cruzan 197 y 131 de 384 | una regla escrita a mano, con reloj común: 0,95 m/s. Gana la regla. En tres patas y por suelo roto, la fórmula que corre a su lado llega 95, y la mejor de otras dos buscadas solo para esa carrera, 109: gana la red |
| [Dibuja](dibujo/FICHA.md) | Termina de cientos de maneras lo que empiezas | 4.427.020 números, 475 minutos | hace 48 y enseña uno: revisores de IA que solo dicen qué ven reconocen el 84,6 % (376 comienzos de personas, de las 94 cosas que tienen las dos) | sketch-rnn, de Google, también con 48: 70,5 %; con un solo intento, su mejor modo, 74,2 %. Con un intento cada una, y 752 comienzos, empatan: 79,1 % y 75,3 %. Y también si la nuestra elige entre los 48 de las dos: 83,9 % y 82,4 % |
| [Caza](decide/FICHA.md) | Tres cuerpos a la mitad de velocidad que su presa la rodean | 48.800 números, 34 minutos | 479 de 480 contra una presa perfecta. Otra red, en un mundo que no podemos resolver y contra una presa que mueve ella misma, 211 de 240 | una buena regla escrita a mano, 464; otra más lista, hasta 476. En el otro mundo, la mejor que tenemos: 173 |
<!--/tabla-->

Las redes, sus derivadas, los entrenadores, la física y los motores están escritos aquí. La que dibuja aprendió también de las notas que le pusieron unos revisores de IA. No todo pide una red: andar en llano lo hace mejor una regla escrita a mano, y se dice. Por suelo roto y en tres patas, gana la red. **[Qué demuestra y qué no](docs/QUE-DEMUESTRA.md)** quita las decisiones principales, una a una, y cuenta qué pasa. La que dibuja no se ha vuelto a entrenar sin cada una de sus partes.

## En diez minutos

1. **Lee tres ficheros.** [`arbol.h`](decide/entrenamiento/arbol.h): cómo imagina la que caza antes de mover. [`red.h`](cuerpo/entrenamiento/red.h): la red que va en cada pieza de la que anda, con sus derivadas escritas a mano. [`ANTES_DE_MEDIR.md`](cuerpo/entrenamiento/terreno/ANTES_DE_MEDIR.md): lo que se escribió antes de un examen, con su hora, y la regla que nos saltamos.
2. **Lanza una prueba.** `node --test pruebas/gradientes.test.mjs` compara esas derivadas con diferencias finitas, en medio minuto.
3. **Mira un fallo.** [El entrenador no podía ver un número roto](docs/LO-QUE-SALIO-MAL.md#el-entrenador-no-podía-ver-un-número-roto): una opción del compilador quitaba la comprobación, y nadie se enteraba.

## Compruébalo

```
make prueba
```

Tarda un par de minutos, en Linux. Recompila los motores y mira que salgan iguales, byte a byte, a los de la página. Comprueba los pesos, las derivadas y que cada tabla diga lo que hay en los datos. [Qué hace falta y qué comprueba](docs/REPRODUCIR.md). Para ver la obra, `make web`.

## Por dónde seguir

| Documento | Código |
|---|---|
| [Cómo está hecho](docs/INGENIERIA.md) | [`entrenamiento/`](entrenamiento/FICHA.md), la que escribe |
| [Resultados, en corto](docs/RESULTADOS.md) | [`cuerpo/`](cuerpo/FICHA.md), la que anda |
| [Lo que salió mal](docs/LO-QUE-SALIO-MAL.md) | [`dibujo/`](dibujo/FICHA.md), la que dibuja |
| [Límites](docs/LIMITES.md) | [`decide/`](decide/FICHA.md), la que caza |
| [Cómo se hizo, con Claude Code](docs/COMO-SE-HIZO.md) | `web/`, la obra tal como se ve, en su versión 39 |

[In English](README.en.md). Las ideas de base y los dibujos de ejemplo son de otros: [AVISOS.md](AVISOS.md). Todos los derechos reservados: [LICENSE](LICENSE).
