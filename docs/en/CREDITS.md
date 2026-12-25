# Ideas, data and typeface by others

## Data

**The Quick, Draw! Dataset**, published by Google, Inc. under the [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/) licence. <https://github.com/googlecreativelab/quickdraw-dataset>

The drawer was trained on those drawings. This repository holds about 46,000 of them, converted to another format: the 25,600 in the exam and 5,120 that Google discarded, in `dibujo/registros/examen/`; 10,781 that the reviewers marked, in `dibujo/registros/noche/valoraciones.json.gz`, along with the beginnings of others, and 1,150 more in `dibujo/registros/premio/valoraciones/`; the 2,544 set aside for the current network, 1,024 to watch it while it practised and 1,520 for the test, in `resultados/primer-intento/`; about 500 examples in `dibujo/datos.js` and its copy `web/datos-dibujo.js`; and the 1,128 of the comparison with sketch-rnn, which come from the exam, in `resultados/sketch-rnn/comienzos.json.gz`.

## A figure by others

**The positions in chess endgames** that the page compares the large world with: 427,650,028,316,940 with seven pieces or fewer. [Kirill Kryukov](https://kirill-kryukov.com/chess/nulp/results.html) counted them in 2013 (CC BY 3.0 licence). With seven pieces there are 423,836,835,667,331, the number that [lichess](https://lichess.org/blog/W3WeMyQAACQAdfAL/7-piece-syzygy-tablebases-are-complete) also quotes.

## A network by others

**sketch-rnn**, by Google. Its weights, and the program used to check that it draws the same here, are under the [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0) licence. They are not in this repository: [where to download them](../../resultados/sketch-rnn/LEEME.md) (in Spanish). The drawings it made are.

## Typeface

**Archivo**, by Omnibus-Type, under the [SIL Open Font License 1.1](https://openfontlicense.org/). <https://github.com/Omnibus-Type/Archivo>

The letter shapes the writer learns are drawn with it. The file, with its licence, is in `entrenamiento/fonts/`. The page loads it from Google Fonts.

## Ideas

| Piece | Work |
|---|---|
| Writer | A. Mordvintsev, E. Randazzo, E. Niklasson and M. Levin. *Growing Neural Cellular Automata*. Distill, 2020 |
| Walker | D. Pathak, C. Lu, T. Darrell, P. Isola and A. Efros. *Learning to Control Self-Assembling Morphologies*. NeurIPS 2019 |
| Walker | W. Huang, I. Mordatch and D. Pathak. *One Policy to Control Them All*. ICML 2020 |
| Walker, Drawer | J. Schulman et al. *Proximal Policy Optimization Algorithms*. 2017 |
| Walker | N. Rudin et al. *Learning to Walk in Minutes Using Massively Parallel Deep Reinforcement Learning*. CoRL 2021 |
| Walker | N. Hansen and A. Ostermeier. *Completely Derandomized Self-Adaptation in Evolution Strategies*. Evolutionary Computation, 2001 (CMA-ES, used to search the numbers of the broken-ground formula) |
| Walker | M. Yim et al. *Towards robotic self-reassembly after explosion*. IROS 2007 |
| Walker | M. Macklin et al. *Small Steps in Physics Simulation*. SCA 2019 |
| Walker | E. Catto. *Solver2D*. 2024 |
| Drawer | D. Ha and D. Eck. *A Neural Representation of Sketch Drawings*. 2017 |
| Drawer | A. Vaswani et al. *Attention Is All You Need*. 2017 |
| Drawer | J. Su et al. *RoFormer* (rotary positions). 2021 |
| Drawer | E. Frantar et al. *GPTQ: Accurate Post-Training Quantization for Generative Pre-trained Transformers*. 2022 (the rounding to 6 bits) |
| Drawer | Z. Shao et al. *DeepSeekMath: Pushing the Limits of Mathematical Reasoning in Open Language Models*. 2024 (comparing each try with the others from the same beginning) |
| Drawer | K. Jordan et al. *Muon*. 2024. I. Loshchilov and F. Hutter. *AdamW*. 2019 |
| Hunter | D. Silver et al. *A general reinforcement learning algorithm that masters chess, shogi, and Go through self-play* (AlphaZero). Science, 2018 |
| Hunter | I. Danihelka et al. *Policy improvement by planning with Gumbel*. ICLR 2022 |
| Hunter | R. Nowakowski and P. Winkler, 1983. A. Quilliot, 1978. M. Aigner and M. Fromme, 1984. The game of cops and robbers |
| Hunter | F. V. Fomin, P. A. Golovach, J. Kratochvíl, N. Nisse and K. Suchan. *Pursuing a fast robber on a graph*. Theoretical Computer Science, 2010 |
| Hunter | A. Gleave, M. Dennis, C. Wild, N. Kant, S. Levine and S. Russell. [*Adversarial Policies: Attacking Deep Reinforcement Learning*](https://arxiv.org/abs/1905.10615). ICLR 2020 (training a rival against a network that does not change, like the prey that only practises escaping) |
| Hunter | T. T. Wang, A. Gleave et al. [*Adversarial Policies Beat Superhuman Go AIs*](https://arxiv.org/abs/2211.00241). ICML 2023 (the same, against Go programs) |
| Hunter | M. Wattenberg and M. Walczak. *Thinking Machine*. 2004 |

None of these works' code is copied here.

### Related work

These do things similar to ours, and all of them did so before us. We did not start from them, but anyone who wants to place this repository should know them.

| Piece | Work | What it shares |
|---|---|---|
| Writer | A. Hernandez Ruiz, A. Vilalta and F. Moreno-Noguer. [*Neural Cellular Automata Manifold*](https://arxiv.org/abs/2006.12155). CVPR 2021 | one network makes many images, and a code says which. It is what we call a gene here |
| Writer | R. B. Palm, M. González-Duque, S. Sudhakaran and S. Risi. [*Variational Neural Cellular Automata*](https://arxiv.org/abs/2201.12360). 2022 | a model that generates many shapes from a vector |
| Writer | S. Sudhakaran, E. Najarro and S. Risi. [*Goal-Guided Neural Cellular Automata: Learning to Control Self-Organising Systems*](https://arxiv.org/abs/2205.06806). 2022 | telling the cells, while they grow, what is wanted from them |
| Writer | M.-M. Catrina, I. C. Plajer and A. Baicoianu. [*Multi-Texture Synthesis through Signal Responsive Neural Cellular Automata*](https://arxiv.org/abs/2407.05991). 2024 | a signal in each cell chooses between several textures |
| Writer | E. Pajouheshgar et al. [*Neural Cellular Automata: From Cells to Pixels*](https://arxiv.org/abs/2506.22899). 2025 | automata with a much higher resolution than ours |
| Writer | A. Sakour. [*Conditional Morphogenesis: Emergent Generation of Structural Digits via Neural Cellular Automata*](https://arxiv.org/abs/2512.08360). 2025 | one network grows the ten digits from the same cell. At every step, all the cells are told which one. It also takes away half of the pixels and looks at how they grow back |
| Writer | M. Spitznagel and J. Keuper. [*A New Kind of Network? Review and Reference Implementation of Neural Cellular Automata*](https://arxiv.org/abs/2604.24990). 2026 | reviews the work on neural cellular automata and proposes a formula to measure how much they recover from damage. We have measured ours with it ([how much](../../entrenamiento/sueno/LEEME.md#con-la-fórmula-de-otros), in Spanish) |
| Writer | M. Yu, D. Wang, Q. Shan, C. Reed and A. Wan. [*The Super Weight in Large Language Models*](https://arxiv.org/abs/2411.07191). 2024 | removing a single number can leave a language model unable to write. It is the precedent of our 6,204. Here we also tell what that number does in this network, and that two others, trained from scratch, ended up with a similar one |
| Walker | A. Gupta, L. Fan, S. Ganguli and L. Fei-Fei. [*MetaMorph: Learning Universal Controllers with Transformers*](https://arxiv.org/abs/2203.11931). ICLR 2022 | one network moves many different bodies |
| Walker | C. Yu, D. Matthews, J. Wang, J. Gu, D. Blackiston, M. Rubenstein and S. Kriegman. [*Agile legged locomotion in reconfigurable modular robots*](https://arxiv.org/abs/2505.00784). On arXiv, 2025; in PNAS, 2026 | real robots made of identical legs, each with its own motor, that can be put together in many ways and, according to their authors, keep working with serious damage. Ours only exist in simulation |
| Walker | A. Mishra et al. [*Multi-Modal Decentralized Reinforcement Learning for Modular Reconfigurable Lunar Robots*](https://arxiv.org/abs/2510.20347). 2025 | robots made of parts, each of which learns and decides on its own, tried out on ground that imitates the Moon. There, wheels and arms have different networks; here, every part has the same one |
| Drawer | L. Sampaio Ferraz Ribeiro, T. Bui, J. Collomosse and M. Ponti. [*Sketchformer: Transformer-based Representation for Sketched Structure*](https://arxiv.org/abs/2002.10381). 2020 | a transformer for stroke drawings |
| Drawer | A. Tiwari, S. Biswas and J. Lladós. [*SketchGPT: Autoregressive Modeling for Sketch Generation and Recognition*](https://arxiv.org/abs/2405.03099). 2024 | drawing and finishing drawings by predicting what comes next |
| Hunter | C. de Souza, R. Newbury, A. Cosgun, P. Castillo, B. Vidolov and D. Kulić. [*Decentralized Multi-Agent Pursuit using Deep Reinforcement Learning*](https://arxiv.org/abs/2010.08193). IEEE Robotics and Automation Letters, 2021 | several pursuers with the same network, each on its own, against a prey up to twice as fast. They are also compared with hand-written rules and tried on drones |
| Hunter | R. Lu, P. Zhang, R. Shi, Y. Zhu, D. Zhao, Y. Liu, D. Wang and C. Alippi. [*Equilibrium Policy Generalization: A Reinforcement Learning Framework for Cross-Graph Zero-Shot Generalization in Pursuit-Evasion Games*](https://arxiv.org/abs/2511.00811). NeurIPS 2025 | several pursuers on graphs the network has not seen, and the solution of the game computed separately: exact with two or three pursuers and approximate with more. They train with it; we only examine with the exact one, in the small world |

## Tools

GCC, Clang and LLVM, Zig, Node, Playwright, numpy, Pillow, orjson, PyTorch and JAX, only for compiling, preparing data, training the network that gives marks and the picture judges, rounding the drawer's weights and checking. None of them ships with the page.

## Brand

The Ercel name and its logo (`marca/`, and its copy inside the page) belong to Ercel.
