<img src="marca/ercel_globe_SOLO-ICONO.svg" width="56" alt="">

# From a cell to a mind

**Ercel.** Four small AIs trained from scratch on a four-core server CPU. One writes, one walks, one finishes your drawings and one hunts. They run in your browser, with no server. Everything is here: code, weights, the log of every training run, the exams, and what went wrong.

[En español](README.md) | [Results](docs/RESULTADOS.md) | [How it is built](docs/INGENIERIA.md) | [Reproduce it](docs/REPRODUCIR.md) | [What went wrong](docs/LO-QUE-SALIO-MAL.md) | [Limits](docs/LIMITES.md) (documents in Spanish)

<!--tabla-->
| | What it does | Size | Training | Exam |
|---|---|---|---|---|
| [Writes](entrenamiento/FICHA.md) | Grows a letter from a single cell, and heals it | 8,320 parameters plus 128 per shape (41 shapes) | 30,000 steps | pending |
| [Walks](cuerpo/FICHA.md) | A body that learns to walk and puts itself back together | 8,690 parameters | 32 min | 0.9 m/s when asked for 1 (192 bodies) |
| [Draws](dibujo/FICHA.md) | Finishes what you start drawing, hundreds of ways at once | 2,570,827 parameters | 78 min | 54.5% top-1 over 256 classes from half a drawing (25,600 drawings) |
| [Hunts](decide/FICHA.md) | Three bodies at half the speed of their prey surround it | 48,800 parameters | 34 min | 479 of 480 against a perfect prey |
<!--/tabla-->

No GPU. No pretrained models, and no machine learning library in what runs on the page: the networks, their gradients, the trainers, the physics and the inference engines are written here, in C++ and C.

## What it shows, beyond brute force

It can be measured. The hunter plays against a prey that is twice as fast and follows the exact solution of the game, which is also computed here. Same 480 games in all four cells:

<!--cuadro-->
| Games won out of 480 | Imagining 1,200 futures | No search |
|---|---|---|
| **Trained network** | 479 | 38 |
| **Untrained** | 0 | 0 |
<!--/cuadro-->

Brute force alone wins nothing: imagining 1,200 futures with a network that has not learned is useless. The network alone wins almost nothing. What works is what was built to make them work together.

The other networks are tiny, and design decisions are what counts. Each one can be removed to see what happens.

![With and without each decision](docs/figuras/quitar.svg)

- **The walker** is one network of 8,690 parameters copied into every body part. Nobody is in charge: each part reads the memory of the parts it touches. Cut that wire and it almost stops. There is also a control that does not flatter us: another network trained without messages from the start learns to walk just as well.
- **The drawer** fits in 2.6 MB at 6 bits per weight and makes more than 300 drawings per second and core, on its own C engine compiled to WebAssembly SIMD.
- **The writer** stores no image: 8,320 shared parameters and 128 more per letter. Each cell only sees its eight neighbours.

## Check it

```
make prueba
```

Under a minute, with Node 22, g++ and clang 18. It checks that the code in this repository is the code running on the page (all three engines rebuild **byte for byte**), that the published weights are the ones that came out of training, that the hand-written gradients of three of the trainers match finite differences (the fourth needs a CPU with AMX and was checked against PyTorch, log included), that the networks still pass four small exams, and that the documents quote the same figures as the data.

`make web` serves the piece at `http://localhost:8000`.

## Credit

None of the four base ideas is ours and we claim no firsts. Neural cellular automata: Mordvintsev et al. (2020). Modular bodies: Pathak et al. (2019), Huang et al. (2020). Drawing: sketch-rnn (Ha and Eck, 2017) and the transformer (Vaswani et al., 2017). Hunting: AlphaZero (Silver et al., 2018). Drawings: Quick, Draw! by Google (CC BY 4.0). Full list in [AVISOS.md](AVISOS.md).

Built in one day, 23 December 2026, with Claude Code as the programming tool.
