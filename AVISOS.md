# Ideas, datos y tipografía de otros

## Datos

**The Quick, Draw! Dataset**, publicado por Google, Inc. con licencia [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/). <https://github.com/googlecreativelab/quickdraw-dataset>

Con esos dibujos se entrenó la que dibuja. En este repositorio hay unos 42.000, pasados a otro formato: los 25.600 del examen y 5.120 que Google descartó, en `dibujo/registros/examen/`; 10.781 a los que pusieron nota los revisores, en `dibujo/registros/noche/valoraciones.json.gz`, junto con el comienzo de otros; unos 500 ejemplos en `dibujo/datos.js` y su copia `web/datos-dibujo.js`; y los 1.128 de la comparación con sketch-rnn, en `resultados/sketch-rnn/comienzos.json.gz`.

## Una red de otros

**sketch-rnn**, de Google. Sus pesos y el programa con el que se comprobó que aquí dibuja igual tienen licencia [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0). No están en este repositorio: [de dónde se bajan](resultados/sketch-rnn/LEEME.md). Sí están los dibujos que hizo.

## Tipografía

**Archivo**, de Omnibus-Type, con licencia [SIL Open Font License 1.1](https://openfontlicense.org/). <https://github.com/Omnibus-Type/Archivo>

Las formas de las letras que aprende la que escribe se dibujan con ella. El fichero, con su licencia, está en `entrenamiento/fonts/`. La página la carga de Google Fonts.

## Ideas

| Pieza | Trabajo |
|---|---|
| Escribe | A. Mordvintsev, E. Randazzo, E. Niklasson y M. Levin. *Growing Neural Cellular Automata*. Distill, 2020 |
| Anda | D. Pathak, C. Lu, T. Darrell, P. Isola y A. Efros. *Learning to Control Self-Assembling Morphologies*. NeurIPS 2019 |
| Anda | W. Huang, I. Mordatch y D. Pathak. *One Policy to Control Them All*. ICML 2020 |
| Anda | J. Schulman y otros. *Proximal Policy Optimization Algorithms*. 2017 |
| Anda | N. Rudin y otros. *Learning to Walk in Minutes Using Massively Parallel Deep Reinforcement Learning*. CoRL 2021 |
| Anda | M. Yim y otros. *Towards robotic self-reassembly after explosion*. IROS 2007 |
| Anda | M. Macklin y otros. *Small Steps in Physics Simulation*. SCA 2019 |
| Anda | E. Catto. *Solver2D*. 2024 |
| Dibuja | D. Ha y D. Eck. *A Neural Representation of Sketch Drawings*. 2017 |
| Dibuja | A. Vaswani y otros. *Attention Is All You Need*. 2017 |
| Dibuja | J. Su y otros. *RoFormer* (posiciones por giro). 2021 |
| Dibuja | E. Frantar y otros. *GPTQ: Accurate Post-Training Quantization for Generative Pre-trained Transformers*. 2022 (el redondeo a 6 bits) |
| Dibuja | K. Jordan y otros. *Muon*. 2024. I. Loshchilov y F. Hutter. *AdamW*. 2019 |
| Caza | D. Silver y otros. *A general reinforcement learning algorithm that masters chess, shogi, and Go through self-play* (AlphaZero). Science, 2018 |
| Caza | I. Danihelka y otros. *Policy improvement by planning with Gumbel*. ICLR 2022 |
| Caza | R. Nowakowski y P. Winkler, 1983. A. Quilliot, 1978. M. Aigner y M. Fromme, 1984. El juego de policías y ladrones |
| Caza | F. V. Fomin, P. A. Golovach, J. Kratochvíl, N. Nisse y K. Suchan. *Pursuing a fast robber on a graph*. Theoretical Computer Science, 2010 |
| Caza | M. Wattenberg y M. Walczak. *Thinking Machine*. 2004 |

El código no copia el de ninguno de estos trabajos.

### Trabajos cercanos

Hacen cosas parecidas a las nuestras, y casi todos antes. No partimos de ellos, pero quien quiera situar este repositorio debe conocerlos.

| Pieza | Trabajo | Qué comparte |
|---|---|---|
| Escribe | A. Hernandez Ruiz, A. Vilalta y F. Moreno-Noguer. [*Neural Cellular Automata Manifold*](https://arxiv.org/abs/2006.12155). CVPR 2021 | una sola red hace muchas imágenes, y un código dice cuál. Es lo que aquí llamamos gen |
| Escribe | R. B. Palm, M. González-Duque, S. Sudhakaran y S. Risi. [*Variational Neural Cellular Automata*](https://arxiv.org/abs/2201.12360). 2022 | un modelo que genera muchas formas a partir de un vector |
| Escribe | S. Sudhakaran, E. Najarro y S. Risi. [*Goal-Guided Neural Cellular Automata*](https://arxiv.org/abs/2205.06806). 2022 | decirles a las células, mientras crecen, qué se quiere de ellas |
| Escribe | M.-M. Catrina, I. C. Plajer y A. Baicoianu. [*Multi-Texture Synthesis through Signal Responsive Neural Cellular Automata*](https://arxiv.org/abs/2407.05991). 2024 | una señal en cada célula elige entre varias texturas |
| Escribe | E. Pajouheshgar y otros. [*Neural Cellular Automata: From Cells to Pixels*](https://arxiv.org/abs/2506.22899). 2025 | autómatas con mucha más resolución que el nuestro |
| Anda | A. Gupta, L. Fan, S. Ganguli y L. Fei-Fei. [*MetaMorph: Learning Universal Controllers with Transformers*](https://arxiv.org/abs/2203.11931). ICLR 2022 | una sola red mueve muchos cuerpos distintos |
| Dibuja | L. Sampaio Ferraz Ribeiro, T. Bui, J. Collomosse y M. Ponti. [*Sketchformer*](https://arxiv.org/abs/2002.10381). 2020 | un transformer para dibujos a trazos |
| Dibuja | A. Tiwari, S. Biswas y J. Lladós. [*SketchGPT*](https://arxiv.org/abs/2405.03099). 2024 | dibujar y terminar dibujos prediciendo lo siguiente |

## Herramientas

GCC, Clang y LLVM, Zig, Node, Playwright, numpy, Pillow, orjson, PyTorch y JAX, solo para compilar, preparar datos, redondear los pesos de la que dibuja y comprobar. Ninguna viaja en la página.

## Marca

El nombre Ercel y su logotipo (`marca/`, y su copia dentro de la página) son de Ercel.
