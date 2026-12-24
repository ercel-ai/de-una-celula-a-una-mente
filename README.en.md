<img src="marca/ercel_globe_SOLO-ICONO.svg" width="56" alt="">

# From a cell to a mind

![Four moments of the piece, seen in a browser: it writes, walks, draws and hunts](docs/figuras/obra.jpg)

**Ercel.** Four small AIs trained from scratch on a four-core server CPU. One writes, one walks, one finishes your drawings and one hunts. They run in your browser, with no server. Everything is here: code, weights, the log of every training run, the exams, and what went wrong.

[En español](README.md) | [Results](docs/en/RESULTS.md) | [Engineering](docs/en/ENGINEERING.md) | [Reproduce it](docs/en/REPRODUCE.md) | [What went wrong](docs/en/WHAT-WENT-WRONG.md) | [Limits](docs/en/LIMITS.md) | [Model cards](docs/en/MODEL-CARDS.md) | [How it was made](docs/en/HOW-IT-WAS-MADE.md)

<!--tabla-->
| | What it does | Size | Training | Exam |
|---|---|---|---|---|
| [Writes](docs/en/MODEL-CARDS.md#the-writer) | Grows a letter from a single cell, and partly heals it when broken | 8,320 parameters plus 128 per shape (36 shapes) | 30,000 steps | 60% match with the target letter just after losing a piece; 79% 100 steps later; 63% after 1,900 (2,304 wounds) |
| [Walks](docs/en/MODEL-CARDS.md#the-walker) | A body that learns to walk and puts itself back together | 8,690 parameters | 44 min | 0.9 m/s when asked for 1 (192 bodies) |
| [Draws](docs/en/MODEL-CARDS.md#the-drawer) | Finishes what you start drawing, hundreds of ways at once | 4,427,020 parameters | 207 min | 55.7% top-1 over 256 classes from half a drawing (25,600 drawings) |
| [Hunts](docs/en/MODEL-CARDS.md#the-hunter) | Three bodies at half the speed of their prey surround it | 48,800 parameters | 34 min | 479 of 480 against a perfect prey |
<!--/tabla-->

No GPU. No pretrained models, and no machine learning library in what runs on the page: the networks, their gradients, the trainers, the physics and the inference engines are written here, in C++ and C, plus GLSL for the letters.

## What it shows, beyond brute force

It can be measured. The hunter plays against a prey that is twice as fast and follows the exact solution of the game, which is also computed here. Same 480 games in every row:

<!--cuadro-->
| Who decides | Wins, out of 480 | Average time, when it wins |
|---|---|---|
| Nobody: they run straight at it | 0 |  |
| The network, no search, each body on its own | 38 | 29.7 s |
| 1,200 blind futures, no network and no rule | 0 |  |
| 1,200 futures with a similar hand-written rule | 440 | 22.7 s |
| The same, with the rule tuned and also saying which moves to look at first | 462 | 18 s |
| The network, no search, all three at once | 447 | 22.3 s |
| A hand-written rule, no search | 464 | 17.9 s |
| **1,200 futures with the trained network** | 479 | 14.4 s |
<!--/cuadro-->

A future is one simulation of the search, as in AlphaZero: it goes a few moves ahead, reaches a new position, and the network says what it expects from it. No rollouts to the end of the game.

With 1,200 blind futures and nothing to evaluate them, no game is won. With a hand-written rule evaluating them, 440, and 462 if the rule also says which moves to look at first. The network alone wins 38 if each body chooses on its own, and 447 if it is allowed to compare every joint move of the three, looking a single move ahead. The serious rival plays that way. It is a good hand-written rule (take ground from the prey and close in), which wins 464 with no search at all. What the network and the search add is the last stretch: they lose one game in 480 instead of 16, and catch the prey in 14.4 seconds instead of 17.9. The build that runs on the page, WebAssembly with rounded weights to cut the download, wins 476 in the same exam.

The network was never told that rule. It learned by playing against itself. It is, however, handed the fact the rule relies on, already computed: how much ground the prey has left. To measure its weight, others were trained from scratch with the same recipe, with that fact and without it. <!--terreno-->The networks that get the fact win 479, 473, 480 and 480 games out of 480; the ones that do not, 409, 415 and 398.<!--/terreno--> So it helps. Without it the network still hunts, but it wins fewer games than the hand-written rule, which does use it.

This game is small, and it can also be solved outright by sheer computation, about 140 million positions per world. That solution is here too: it drives the prey and grades the exam. The network was not trained on it, although a test with it is what led us to hand the network the ground.

Design decisions were also removed one at a time to see what happens:

![With and without each decision](docs/en/figures/quitar.svg)

- **The walker** is one network of 8,690 parameters copied into every body part. Only the centre is told where to go. The legs find out because each part reads the memory of the parts it touches, so the heading travels down segment by segment to the feet. Cut that wire and all 192 bodies in the exam stop. It was not always so: in the first version the messages were useless, and our own control showed it. The design was changed and trained again. Walking, getting up and putting itself back together do not call for a network. Two hand-written gaits that take turns, one while upright and the other while tipped over, go at 1.04 metres per second and get up 189 times out of 192. The network goes at 0.9 and gets up 184. The gaits have no action noise, which hinders them; with the noise the network has, 0.95 and 187. <!--anda-->And the one on the page is a good run, the best of four: trained three more times from scratch, it goes at 0.68, 0.75 and 0.69.<!--/anda--> With one more formula for the loose legs they always put themselves back together, in 9.6 seconds; the network, in 6.7. But the formulas need a shared clock, and every leg has to know the heading and which legs are missing. The network does it without the clock and without that list, with the same numbers in every part. The centre is also told how many legs it has left, but not which ones, and the first segment of a loose leg, where its body is. And its body can be changed without training it any further: it walks in 169 out of 192 randomly drawn bodies it never practised, with up to four centres, all of them told the heading, and twelve legs. The formula, with its clues, in 179. With all the legs on the same side it cannot: 1 out of 192. And with only three legs, which it did practise, 52.
- **The drawer** takes 3.4 MB, almost all of it at 6 bits per weight (4.6 on the page, which carries them as text) and makes 144 drawings per second on a single server core, on its own C engine compiled to WebAssembly SIMD; without caching what it has already read it would make 3.9. The first one we trained guessed well and drew poorly. This one also learned what a good drawing is, from the marks that AI reviewers, not people, gave to 39,552 drawings, and practised on its own endings. It gives itself a mark: it starts 48 drawings, drops the least promising ones, looks again at the best eight and shows one. With several to choose from, a separate network that only sees the picture recognises 82% of its drawings; if it showed the very first one it makes, 65%. The mark is not the best way to get that: making 32 and simply keeping the one it recognises best would give 89.6%. In a blind test whose conditions were written before it existed, other AI reviewers prefer it to the first network 359 times out of 384, and weak drawings drop from 60% to 7%. Those are 32 beginnings of very common things; in another test, run by whoever trained it, with 256 by people and of many more things, they drop from 57% to 16%. It is not recognised more often than the first one, that is a tie: according to those reviewers, the drawings are better made. The size, the marks, the practice and the way of choosing all changed at once, and we do not know how much each contributes. With the first network, the purpose-built trainer was 2.5 times faster than the best PyTorch version we could get, on the same machine.
- **The writer** stores no image: 8,320 shared parameters and 128 more per letter. Each cell only sees its eight neighbours. It is trained by breaking letters and keeping them alive from one training step to the next. In the exam, tearing a piece off leaves 60% of the target letter; 100 steps later the match is 79%. Trained the same way but without the breaking, 69%. Without either, 53%. Over many more steps they all deform: after 1,900 the match is 63%, little more than what the wound left. In other words, it holds on, it does not improve: 89 out of 100 are recognised when just wounded, and 81 at the end. For the other two networks, 76 and 29. Trained twice more from scratch, it comes out much the same after 100 steps, 77% both times. The end varies more from run to run: 70% and 71%, with 88 out of 100 recognised. The other two networks have only been trained once.

![What happens when a piece of the letter is torn off](docs/en/figures/repara.svg)

![What they learn](docs/en/figures/aprender.svg)

The jump in the writer's curve at training step 5,000 is when its letters start being damaged. The walker's drop at minute 35 is when the legs stop being told where to go.

## Check it

```
make prueba
```

About a minute, on Linux, with Node 22, g++, clang 18.1.3 and, for the drawing engine, ziglang 0.17.1. Whatever is missing is skipped and reported; without AVX-512, several tests are. It checks that the code in this repository is the code running on the page (all four engines, two of them the walker's, and the letters' in-browser exam, rebuild **byte for byte**), that the published weights are the ones that came out of training, that the hand-written gradients of three of the trainers match finite differences (the fourth needs a CPU with AMX: it was compared with PyTorch separately and does not pass our strictest check, see [Limits](docs/en/LIMITS.md)), that the networks still pass four small exams, that the walker's training, started again from scratch on one thread, goes in its first seconds through the same weights saved that day, that the shader growing the letters computes what the network computes, cell by cell (with Playwright), and that tables and charts, and the main figures in the page's own texts, are the same as in the data.

To see it running, `make web` and open `http://localhost:8000`.

## Layout

| Folder | What is in it |
|---|---|
| [`entrenamiento/`](docs/en/MODEL-CARDS.md#the-writer) | the writer: trainer, shapes, weights and logs |
| [`cuerpo/`](docs/en/MODEL-CARDS.md#the-walker) | the walker: physics, network, trainer, measurements and logs |
| [`dibujo/`](docs/en/MODEL-CARDS.md#the-drawer) | the drawer: data, trainer, engine, weights and logs |
| [`decide/`](docs/en/MODEL-CARDS.md#the-hunter) | the hunter: network, search, exact solution, trainer and logs |
| `web/` | the whole piece, as it is seen |
| `docs/`, `resultados/`, `pruebas/`, `herramientas/` | documents, second measurements, tests, and the programs that write the tables and charts |

## Credit

None of the four base ideas is ours and we claim no firsts. Neural cellular automata: Mordvintsev et al. (2020). Modular bodies: Pathak et al. (2019), Huang et al. (2020). Drawing: sketch-rnn (Ha and Eck, 2017) and the transformer (Vaswani et al., 2017). Hunting: AlphaZero (Silver et al., 2018). Drawings: Quick, Draw! by Google (CC BY 4.0). Full list, with licences, in [CREDITS.md](docs/en/CREDITS.md).

The page itself, the code, its comments, the training logs and the notes inside each folder (`LEEME.md`, `ORDENES.md`) are in Spanish only. The `FICHA.md` of each AI is in English in [Model cards](docs/en/MODEL-CARDS.md). Every document linked from this README is in English except the licence, and a test checks that both versions quote the same figures.

Built in one day and one night, 23 to 24 December 2026, with Claude Code. [How it was made](docs/en/HOW-IT-WAS-MADE.md) tells the story.

## Licence

All rights reserved. You may read this repository and run it to evaluate it. Copying it, changing it, redistributing it or using it in other products needs written permission. The data and the typeface of others keep their own licences. The full text is in [LICENSE](LICENSE), in Spanish.
