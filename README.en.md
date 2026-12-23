<img src="marca/ercel_globe_SOLO-ICONO.svg" width="56" alt="">

# From a cell to a mind

**Ercel.** Four small AIs trained from scratch on a four-core server CPU. One writes, one walks, one finishes your drawings and one hunts. They run in your browser, with no server. Everything is here: code, weights, the log of every training run, the exams, and what went wrong.

[En español](README.md) | [Results](docs/RESULTADOS.md) | [How it is built](docs/INGENIERIA.md) | [Reproduce it](docs/REPRODUCIR.md) | [What went wrong](docs/LO-QUE-SALIO-MAL.md) | [Limits](docs/LIMITES.md) (documents in Spanish)

<!--tabla-->
| | What it does | Size | Training | Exam |
|---|---|---|---|---|
| [Writes](entrenamiento/FICHA.md) | Grows a letter from a single cell, and heals it | 8,320 parameters plus 128 per shape (31 shapes) | 30,000 steps | grows and is recognised 247 times out of 248 |
| [Walks](cuerpo/FICHA.md) | A body that learns to walk and puts itself back together | 8,690 parameters | 32 min | 0.9 m/s when asked for 1 (192 bodies) |
| [Draws](dibujo/FICHA.md) | Finishes what you start drawing, hundreds of ways at once | 2,570,827 parameters | 78 min | 54.5% top-1 over 256 classes from half a drawing (25,600 drawings) |
| [Hunts](decide/FICHA.md) | Three bodies at half the speed of their prey surround it | 48,800 parameters | 34 min | 479 of 480 against a perfect prey |
<!--/tabla-->

No GPU. No pretrained models, and no machine learning library in what runs on the page: the networks, their gradients, the trainers, the physics and the inference engines are written here, in C++ and C, plus GLSL for the letters.

## What it shows, beyond brute force

It can be measured. The hunter plays against a prey that is twice as fast and follows the exact solution of the game, which is also computed here. Same 480 games in every row:

<!--cuadro-->
| Who decides | Wins, out of 480 | Average time |
|---|---|---|
| Nobody: they run straight at it | 0 |  |
| The network, no search | 38 | 29.7 s |
| 1,200 futures with an untrained network | 0 |  |
| 1,200 futures with a hand-written rule | 440 | 22.7 s |
| **1,200 futures with the trained network** | 479 | 14.4 s |
<!--/cuadro-->

Computing is not enough: imagining 1,200 futures with a network that knows nothing wins no games. The network alone wins almost none. The serious rival is a good hand-written rule: with the same search it wins 440. The network, playing against itself, learned something better. It loses one game in 480 and catches the prey in 14.4 seconds instead of 22.7.

This game is small, and it can also be solved outright by sheer computation, about 140 million positions per world. That solution is here too: it drives the prey and grades the exam. The network does not use it.

In the hunter and the walker, design decisions were removed one at a time to see what happens:

![With and without each decision](docs/figuras/quitar.svg)

- **The walker** is one network of 8,690 parameters copied into every body part. Nobody is in charge: each part reads the memory of the parts it touches. Cut that wire and it almost stops. There is also a control that does not flatter us: another network trained without messages from the start also learns to walk, a bit slower on flat ground and better after losing a leg.
- **The drawer** fits in 2.7 MB at 6 bits per weight and makes 325 drawings per second on a single server core, on its own C engine compiled to WebAssembly SIMD; without caching what it has already read it would make 7.7. Before showing a drawing it makes several, rereads them and picks one: a separate judge network recognises 82% of them instead of 44%. Its purpose-built trainer is five times faster than PyTorch on the same machine.
- **The writer** stores no image: 8,320 shared parameters and 128 more per letter. Each cell only sees its eight neighbours.

## Check it

```
make prueba
```

About a minute, with Node 22, g++, clang 18.1.3 and, for the drawing engine, ziglang 0.17.1. Whatever is missing is skipped and reported. It checks that the code in this repository is the code running on the page (all three engines rebuild **byte for byte**), that the published weights are the ones that came out of training, that the hand-written gradients of three of the trainers match finite differences (the fourth needs a CPU with AMX and was checked against PyTorch, log included), that the networks still pass four small exams, that the walker's training, started again from scratch, goes through the same weights saved that day, and that tables and charts quote the same figures as the data.

`make web` serves the piece at `http://localhost:8000`.

## Credit

None of the four base ideas is ours and we claim no firsts. Neural cellular automata: Mordvintsev et al. (2020). Modular bodies: Pathak et al. (2019), Huang et al. (2020). Drawing: sketch-rnn (Ha and Eck, 2017) and the transformer (Vaswani et al., 2017). Hunting: AlphaZero (Silver et al., 2018). Drawings: Quick, Draw! by Google (CC BY 4.0). Full list in [AVISOS.md](AVISOS.md).

Built in one day, 23 December 2026, with Claude Code as the programming tool.
