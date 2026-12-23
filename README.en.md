<img src="marca/ercel_globe_SOLO-ICONO.svg" width="56" alt="">

# From a cell to a mind

![Four moments of the piece, seen in a browser: it writes, walks, draws and hunts](docs/figuras/obra.jpg)

**Ercel.** Four small AIs trained from scratch on a four-core server CPU. One writes, one walks, one finishes your drawings and one hunts. They run in your browser, with no server. Everything is here: code, weights, the log of every training run, the exams, and what went wrong.

[En español](README.md) | [Results](docs/en/RESULTS.md) | [Engineering](docs/en/ENGINEERING.md) | [Reproduce it](docs/en/REPRODUCE.md) | [What went wrong](docs/en/WHAT-WENT-WRONG.md) | [Limits](docs/en/LIMITS.md) | [Model cards](docs/en/MODEL-CARDS.md) | [How it was made](docs/en/HOW-IT-WAS-MADE.md)

<!--tabla-->
| | What it does | Size | Training | Exam |
|---|---|---|---|---|
| [Writes](entrenamiento/FICHA.md) | Grows a letter from a single cell, and partly heals it when broken | 8,320 parameters plus 128 per shape (36 shapes) | 30,000 steps | still recognised after losing a piece, 1,870 times out of 2,304 |
| [Walks](cuerpo/FICHA.md) | A body that learns to walk and puts itself back together | 8,690 parameters | 44 min | 0.9 m/s when asked for 1 (192 bodies) |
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
| The network, no search, each body on its own | 38 | 29.7 s |
| 1,200 blind futures, no network and no rule | 0 |  |
| 1,200 futures with a similar hand-written rule | 440 | 22.7 s |
| The network, no search, all three at once | 447 | 22.3 s |
| A hand-written rule, no search | 464 | 17.9 s |
| **1,200 futures with the trained network** | 479 | 14.4 s |
<!--/cuadro-->

Brute force, imagining 1,200 futures blindly, wins no games. The network alone wins 38 if each body chooses on its own, and 447 if it is allowed to compare every joint move of the three, looking a single move ahead. The serious rival plays that way. It is a good hand-written rule (take ground from the prey and close in), which wins 464 with no search at all. What the network and the search add is the last stretch: they lose one game in 480 instead of 16, and catch the prey in 14.4 seconds instead of 17.9. The page itself wins 476, because there the parameters are rounded to weigh less.

The network was never told that rule. It learned by playing against itself. It is, however, handed the fact the rule relies on, already computed: how much ground the prey has left. To measure its weight, others were trained from scratch with the same recipe, with that fact and without it. <!--terreno-->The networks that get the fact win 479 and 473 games out of 480; the ones that do not, 409 and 415.<!--/terreno--> So it helps, but it is not what makes the network hunt.

This game is small, and it can also be solved outright by sheer computation, about 140 million positions per world. That solution is here too: it drives the prey and grades the exam. The network does not use it.

Design decisions were also removed one at a time to see what happens:

![With and without each decision](docs/en/figures/quitar.svg)

- **The walker** is one network of 8,690 parameters copied into every body part. Only the centre knows where to go. The legs find out because each part reads the memory of the parts it touches, so the heading travels down segment by segment to the feet. Cut that wire and all 192 bodies in the exam stop. It was not always so: in the first version the messages were useless, and our own control showed it. The design was changed and trained again. Walking alone does not call for a network: a hand-written gait with 18 numbers goes at 1.04 metres per second and the network at 0.9. But that gait needs a shared clock and every leg knowing the heading. The network walks without them, gets up if it starts upside down, and puts itself back together.
- **The drawer** fits in 2.7 MB at 6 bits per weight and makes 325 drawings per second on a single server core, on its own C engine compiled to WebAssembly SIMD; without caching what it has already read it would make 7.7. Before showing a drawing it makes several, rereads them and picks one: a separate judge network recognises 82% of them instead of 44%. Its purpose-built trainer is 2.5 times faster than the best PyTorch version of the same network we could get, on the same machine.
- **The writer** stores no image: 8,320 shared parameters and 128 more per letter. Each cell only sees its eight neighbours. It is trained by breaking letters and keeping them alive from one round to the next. In the exam, tearing a piece off leaves 60% of the target letter; 100 steps later the match is 79%. Trained the same way but without the breaking, 69%. Without either, 53%. Over many more steps they all deform: after 1,900, 81, 76 and 29 out of 100 are still recognised.

![What happens when a piece of the letter is torn off](docs/en/figures/repara.svg)

![What they learn](docs/en/figures/aprender.svg)

The writer's step at 5,000 rounds is when its letters start being damaged. The walker's drop at minute 35 is when the legs stop being told where to go.

## Check it

```
make prueba
```

About a minute, with Node 22, g++, clang 18.1.3 and, for the drawing engine, ziglang 0.17.1. Whatever is missing is skipped and reported. It checks that the code in this repository is the code running on the page (all three engines, and the letters' in-browser exam, rebuild **byte for byte**), that the published weights are the ones that came out of training, that the hand-written gradients of three of the trainers match finite differences (the fourth needs a CPU with AMX and was checked against PyTorch, log included), that the networks still pass four small exams, that the walker's training, started again from scratch, goes through the same weights saved that day, that the shader growing the letters computes what the network computes, cell by cell (with Playwright), and that tables and charts quote the same figures as the data.

`make web` serves the piece at `http://localhost:8000`.

## Credit

None of the four base ideas is ours and we claim no firsts. Neural cellular automata: Mordvintsev et al. (2020). Modular bodies: Pathak et al. (2019), Huang et al. (2020). Drawing: sketch-rnn (Ha and Eck, 2017) and the transformer (Vaswani et al., 2017). Hunting: AlphaZero (Silver et al., 2018). Drawings: Quick, Draw! by Google (CC BY 4.0). Full list in [AVISOS.md](AVISOS.md).

The code, its comments and the training logs are in Spanish. The documents linked above are in English, and a test checks that both versions quote the same figures.

Built in one day, 23 December 2026, with Claude Code. [How it was made](docs/en/HOW-IT-WAS-MADE.md) tells the story.
