<img src="marca/ercel_globe_SOLO-ICONO.svg" width="56" alt="">

# De una célula a una mente

**Ercel.** Cuatro inteligencias artificiales pequeñas, entrenadas desde cero en un procesador de servidor de cuatro núcleos. Una escribe, otra anda, otra termina dibujos y otra caza. Corren en tu navegador, sin servidor. Aquí está todo: el código, los pesos, los registros de cada entrenamiento, los exámenes y lo que salió mal.

[In English](README.en.md) | [Resultados](docs/RESULTADOS.md) | [Cómo está hecho](docs/INGENIERIA.md) | [Repetirlo](docs/REPRODUCIR.md) | [Lo que salió mal](docs/LO-QUE-SALIO-MAL.md) | [Límites](docs/LIMITES.md)

<!--tabla-->
| | Qué hace | Tamaño | Entrenamiento | Examen |
|---|---|---|---|---|
| [Escribe](entrenamiento/FICHA.md) | De una célula hace crecer una letra, y la repara | 8.320 números y 128 por forma (41 formas) | 30.000 vueltas | pendiente |
| [Anda](cuerpo/FICHA.md) | Un cuerpo que aprende a andar y se vuelve a montar | 8.690 números | 32 minutos | va a 0,9 m/s si se le pide 1 (192 cuerpos) |
| [Dibuja](dibujo/FICHA.md) | Termina de cientos de maneras lo que empiezas | 2.570.827 números | 78 minutos | con medio dibujo acierta el 54,5 % entre 256 cosas (25.600 dibujos) |
| [Caza](decide/FICHA.md) | Tres cuerpos a la mitad de velocidad que su presa la rodean | 48.800 números | 34 minutos | 479 de 480 contra una presa perfecta |
<!--/tabla-->

Todo sin tarjeta gráfica. No hay modelos de otros por debajo ni bibliotecas de aprendizaje automático en lo que corre en la página: las redes, sus derivadas, los entrenadores, la física y los motores están escritos aquí, en C++ y C.

## Qué demuestra, aparte de fuerza bruta

Se puede medir. La que caza juega contra una presa que corre el doble y que usa la solución exacta del juego, también calculada aquí. Son las mismas 480 partidas en las cuatro casillas:

<!--cuadro-->
| Partidas ganadas de 480 | Imaginando 1.200 futuros | Sin imaginar |
|---|---|---|
| **Con la red entrenada** | 479 | 38 |
| **Sin entrenar** | 0 | 0 |
<!--/cuadro-->

La fuerza bruta sola no gana ninguna: imaginar 1.200 futuros con una red que no ha aprendido no sirve de nada. La red sola, casi ninguna. Funciona lo que se ha construido para que trabajen juntas.

En las demás, las redes son diminutas y lo que cuenta son las decisiones. Cada una se puede quitar para ver qué pasa.

![Con la decisión y sin ella](docs/figuras/quitar.svg)

- **La que anda** es una sola red de 8.690 números copiada en cada pieza del cuerpo. Nadie manda: cada pieza lee la memoria de las que toca. Si se corta ese cable, casi se para. Y un control que no nos favorece: otra red entrenada desde el principio sin mensajes también aprende a andar. Está contado en [Resultados](docs/RESULTADOS.md#la-que-anda).
- **La que dibuja** cabe en 2,6 MB y hace más de 300 dibujos por segundo y núcleo, con 6 bits por número y un motor propio en C.
- **La que escribe** no guarda ninguna imagen: 8.320 números comunes a todas las letras y 128 más por letra. Cada célula solo ve a sus ocho vecinas.

![Lo que aprenden](docs/figuras/aprender.svg)

## Compruébalo

```
make prueba
```

Tarda menos de un minuto y necesita Node 22, g++ y clang 18. Comprueba que:

1. El código de este repositorio es el que corre en la página: los tres motores, recompilados, salen **iguales byte a byte**.
2. Los pesos de la página son los que salieron de los entrenamientos.
3. Las derivadas escritas a mano de tres de los entrenadores son correctas, comparadas con diferencias finitas. El de los dibujos necesita un procesador con AMX: se comparó con PyTorch y ahí está el registro.
4. Las redes siguen sabiendo hacer lo suyo: cuatro exámenes en pequeño.
5. La documentación dice las mismas cifras que los datos.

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

Hecho en un día, el 23 de diciembre de 2026, con Claude Code como herramienta de programación.

## Licencia

Ver [LICENSE](LICENSE).
