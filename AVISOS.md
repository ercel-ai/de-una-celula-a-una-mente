# Ideas, datos y tipografía de otros

## Datos

**The Quick, Draw! Dataset**, publicado por Google, Inc. con licencia [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/). <https://github.com/googlecreativelab/quickdraw-dataset>

Con esos dibujos se entrenó la que dibuja. En este repositorio hay unos 46.000, pasados a otro formato: los 25.600 del examen y 5.120 que Google descartó, en `dibujo/registros/examen/`; 10.781 a los que pusieron nota los revisores, en `dibujo/registros/noche/valoraciones.json.gz`, junto con el comienzo de otros, y 1.150 más en `dibujo/registros/premio/valoraciones/`; los 2.544 apartados para la red de ahora, 1.024 para mirarla mientras practicaba y 1.520 para la prueba, en `resultados/primer-intento/`; unos 500 ejemplos en `dibujo/datos.js` y su copia `web/datos-dibujo.js`; y los 1.128 de la comparación con sketch-rnn, que son del examen, en `resultados/sketch-rnn/comienzos.json.gz`.

## Una cifra de otros

**Las posiciones de los finales de ajedrez** con las que la página compara el mundo grande: 427.650.028.316.940 con siete piezas o menos. Las contó [Kirill Kryukov](https://kirill-kryukov.com/chess/nulp/results.html) en 2013 (licencia CC BY 3.0). De siete piezas son 423.836.835.667.331, la cifra que cita también [lichess](https://lichess.org/blog/W3WeMyQAACQAdfAL/7-piece-syzygy-tablebases-are-complete).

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
| Anda, Dibuja | J. Schulman y otros. *Proximal Policy Optimization Algorithms*. 2017 |
| Anda | N. Rudin y otros. *Learning to Walk in Minutes Using Massively Parallel Deep Reinforcement Learning*. CoRL 2021 |
| Anda | N. Hansen y A. Ostermeier. *Completely Derandomized Self-Adaptation in Evolution Strategies*. Evolutionary Computation, 2001 (CMA-ES, con lo que se buscaron los números de la fórmula del suelo roto) |
| Anda | M. Yim y otros. *Towards robotic self-reassembly after explosion*. IROS 2007 |
| Anda | M. Macklin y otros. *Small Steps in Physics Simulation*. SCA 2019 |
| Anda | E. Catto. *Solver2D*. 2024 |
| Dibuja | D. Ha y D. Eck. *A Neural Representation of Sketch Drawings*. 2017 |
| Dibuja | A. Vaswani y otros. *Attention Is All You Need*. 2017 |
| Dibuja | J. Su y otros. *RoFormer* (posiciones por giro). 2021 |
| Dibuja | E. Frantar y otros. *GPTQ: Accurate Post-Training Quantization for Generative Pre-trained Transformers*. 2022 (el redondeo a 6 bits) |
| Dibuja | Z. Shao y otros. *DeepSeekMath: Pushing the Limits of Mathematical Reasoning in Open Language Models*. 2024 (comparar cada intento con los demás del mismo comienzo) |
| Dibuja | K. Jordan y otros. *Muon*. 2024. I. Loshchilov y F. Hutter. *AdamW*. 2019 |
| Caza | D. Silver y otros. *A general reinforcement learning algorithm that masters chess, shogi, and Go through self-play* (AlphaZero). Science, 2018 |
| Caza | I. Danihelka y otros. *Policy improvement by planning with Gumbel*. ICLR 2022 |
| Caza | R. Nowakowski y P. Winkler, 1983. A. Quilliot, 1978. M. Aigner y M. Fromme, 1984. El juego de policías y ladrones |
| Caza | F. V. Fomin, P. A. Golovach, J. Kratochvíl, N. Nisse y K. Suchan. *Pursuing a fast robber on a graph*. Theoretical Computer Science, 2010 |
| Caza | A. Gleave, M. Dennis, C. Wild, N. Kant, S. Levine y S. Russell. [*Adversarial Policies: Attacking Deep Reinforcement Learning*](https://arxiv.org/abs/1905.10615). ICLR 2020 (entrenar a un rival contra una red que no cambia, como la presa que solo practica escaparse) |
| Caza | T. T. Wang, A. Gleave y otros. [*Adversarial Policies Beat Superhuman Go AIs*](https://arxiv.org/abs/2211.00241). ICML 2023 (lo mismo, contra programas de go) |
| Caza | M. Wattenberg y M. Walczak. *Thinking Machine*. 2004 |

El código no copia el de ninguno de estos trabajos.

### Trabajos cercanos

Hacen cosas parecidas a las nuestras, y todos antes. No partimos de ellos, pero quien quiera situar este repositorio debe conocerlos.

| Pieza | Trabajo | Qué comparte |
|---|---|---|
| Escribe | A. Hernandez Ruiz, A. Vilalta y F. Moreno-Noguer. [*Neural Cellular Automata Manifold*](https://arxiv.org/abs/2006.12155). CVPR 2021 | una sola red hace muchas imágenes, y un código dice cuál. Es lo que aquí llamamos gen |
| Escribe | R. B. Palm, M. González-Duque, S. Sudhakaran y S. Risi. [*Variational Neural Cellular Automata*](https://arxiv.org/abs/2201.12360). 2022 | un modelo que genera muchas formas a partir de un vector |
| Escribe | S. Sudhakaran, E. Najarro y S. Risi. [*Goal-Guided Neural Cellular Automata: Learning to Control Self-Organising Systems*](https://arxiv.org/abs/2205.06806). 2022 | decirles a las células, mientras crecen, qué se quiere de ellas |
| Escribe | M.-M. Catrina, I. C. Plajer y A. Baicoianu. [*Multi-Texture Synthesis through Signal Responsive Neural Cellular Automata*](https://arxiv.org/abs/2407.05991). 2024 | una señal en cada célula elige entre varias texturas |
| Escribe | E. Pajouheshgar y otros. [*Neural Cellular Automata: From Cells to Pixels*](https://arxiv.org/abs/2506.22899). 2025 | autómatas con mucha más resolución que el nuestro |
| Escribe | A. Sakour. [*Conditional Morphogenesis: Emergent Generation of Structural Digits via Neural Cellular Automata*](https://arxiv.org/abs/2512.08360). 2025 | una sola red hace crecer las diez cifras desde la misma célula. A todas las células se les dice en cada paso cuál toca. También les quita la mitad de los píxeles y mira cómo se rehacen |
| Escribe | M. Spitznagel y J. Keuper. [*A New Kind of Network? Review and Reference Implementation of Neural Cellular Automata*](https://arxiv.org/abs/2604.24990). 2026 | repasa lo hecho con autómatas neuronales y propone una fórmula para medir cuánto se recuperan de un daño. Con ella hemos medido el nuestro ([cuánto](entrenamiento/sueno/LEEME.md#con-la-fórmula-de-otros)) |
| Escribe | M. Yu, D. Wang, Q. Shan, C. Reed y A. Wan. [*The Super Weight in Large Language Models*](https://arxiv.org/abs/2411.07191). 2024 | quitar un solo número puede dejar a un modelo de lenguaje sin saber escribir. Es el antecedente de nuestro 6.204. Aquí se cuenta además qué hace ese número en esta red, y que otras dos, entrenadas desde cero, acabaron con uno parecido |
| Anda | A. Gupta, L. Fan, S. Ganguli y L. Fei-Fei. [*MetaMorph: Learning Universal Controllers with Transformers*](https://arxiv.org/abs/2203.11931). ICLR 2022 | una sola red mueve muchos cuerpos distintos |
| Anda | C. Yu, D. Matthews, J. Wang, J. Gu, D. Blackiston, M. Rubenstein y S. Kriegman. [*Agile legged locomotion in reconfigurable modular robots*](https://arxiv.org/abs/2505.00784). En arXiv, 2025; en PNAS, 2026 | robots de verdad hechos de patas iguales, cada una con su motor, que se montan de muchas maneras y, según sus autores, siguen funcionando con daños graves. Los nuestros solo existen simulados |
| Anda | A. Mishra y otros. [*Multi-Modal Decentralized Reinforcement Learning for Modular Reconfigurable Lunar Robots*](https://arxiv.org/abs/2510.20347). 2025 | robots de piezas en los que cada una aprende y decide por su cuenta, con pruebas en un terreno que imita la Luna. Allí hay redes distintas para las ruedas y para los brazos; aquí, la misma en todas las piezas |
| Dibuja | L. Sampaio Ferraz Ribeiro, T. Bui, J. Collomosse y M. Ponti. [*Sketchformer: Transformer-based Representation for Sketched Structure*](https://arxiv.org/abs/2002.10381). 2020 | un transformer para dibujos a trazos |
| Dibuja | A. Tiwari, S. Biswas y J. Lladós. [*SketchGPT: Autoregressive Modeling for Sketch Generation and Recognition*](https://arxiv.org/abs/2405.03099). 2024 | dibujar y terminar dibujos prediciendo lo siguiente |
| Caza | C. de Souza, R. Newbury, A. Cosgun, P. Castillo, B. Vidolov y D. Kulić. [*Decentralized Multi-Agent Pursuit using Deep Reinforcement Learning*](https://arxiv.org/abs/2010.08193). IEEE Robotics and Automation Letters, 2021 | varios perseguidores con la misma red, cada uno por su cuenta, contra una presa que llega a ir el doble de rápido. También se comparan con reglas escritas a mano, y lo prueban con drones |
| Caza | R. Lu, P. Zhang, R. Shi, Y. Zhu, D. Zhao, Y. Liu, D. Wang y C. Alippi. [*Equilibrium Policy Generalization: A Reinforcement Learning Framework for Cross-Graph Zero-Shot Generalization in Pursuit-Evasion Games*](https://arxiv.org/abs/2511.00811). NeurIPS 2025 | varios perseguidores en grafos que la red no ha visto, y la solución del juego calculada aparte: exacta con dos o tres perseguidores y aproximada con más. Ellos entrenan con ella; nosotros solo examinamos con la exacta, en el mundo pequeño |

## Herramientas

GCC, Clang y LLVM, Zig, Node, Playwright, numpy, Pillow, orjson, PyTorch y JAX, solo para compilar, preparar datos, entrenar la red que pone nota y los jueces de fotos, redondear los pesos de la que dibuja y comprobar. Ninguna viaja en la página.

## Marca

El nombre Ercel y su logotipo (`marca/`, y su copia dentro de la página) son de Ercel.
