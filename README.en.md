<img src="marca/ercel_globe_SOLO-ICONO.svg" width="56" alt="">

# From a cell to a mind

**Ercel.** Four small AIs trained from scratch on a four-core server CPU, with no GPU and no pretrained models underneath. One writes, one walks, one finishes your drawings and one hunts. They run in your browser, with no server.

![Four moments of the piece, seen in a browser: it writes, walks, draws and hunts](docs/figuras/obra.jpg)

<!--tabla-->
|  | What it does | Size and training | In the exam | Compared with |
| --- | --- | --- | --- | --- |
| [Writes](docs/en/MODEL-CARDS.md#the-writer) | Grows a letter from a single cell, and partly heals it when broken | 8,320 parameters plus 128 per shape (36 shapes), 51,000 steps | a wound leaves 60% of its letter; 100 steps later, 80%, and after 1,900, 80%, thanks to a hand-written rule that puts it to sleep | after 100 steps, if it only practised growing, 55%; after 1,900, without that rule, 65% |
| [Walks](docs/en/MODEL-CARDS.md#the-walker) | A body that learns to walk and puts itself back together | 8,690 parameters, 44 minutes | 0.9 m/s when asked for 1 (192 bodies). It is the best of four runs: the others, 0.68 to 0.75. Another version, on three legs over broken ground, reaches the finish 349 times out of 384. It is the ground where they are furthest apart: in the test written beforehand, 197 and 131 out of 384 cross | a hand-written rule with a shared clock: 0.95 m/s. The rule wins. On three legs over broken ground, the formula that races beside it gets there 95 times, and the better of two more searched just for that race, 109: the network wins |
| [Draws](docs/en/MODEL-CARDS.md#the-drawer) | Finishes what you start drawing, hundreds of ways at once | 4,427,020 parameters, 475 minutes | it makes 48 and shows one: AI reviewers who just say what they see recognise 84.6% (376 beginnings by people, of the 94 things both know) | Google's sketch-rnn, also with 48: 70.5%; with a single try, which is its best mode, 74.2%. With one try each, on 752 beginnings, it is a tie: 79.1% and 75.3%. So is it when ours chooses among the 48 of each: 83.9% and 82.4% |
| [Hunts](docs/en/MODEL-CARDS.md#the-hunter) | Three bodies at half the speed of their prey surround it | 48,800 parameters, 34 minutes | 479 of 480 against a perfect prey. Another network, in a world we cannot solve and against a prey it moves itself, 211 of 240 | a good hand-written rule, 464; a smarter one, up to 476. In the other world, the best one we have: 173 |
<!--/tabla-->

The networks, their gradients, the trainers, the physics and the engines are all written here. The drawer also learned from marks given by AI reviewers. Not everything calls for a network: on flat ground a hand-written rule walks better, and we say so. Over broken ground and on three legs, the network wins. **[What it shows and what it does not](docs/en/WHAT-IT-SHOWS.md)** takes the main decisions away, one at a time, and tells what happens. The drawer has not been trained again without each of its parts.

## In ten minutes

1. **Read three files.** [`arbol.h`](decide/entrenamiento/arbol.h): how the hunter imagines before it moves. [`red.h`](cuerpo/entrenamiento/red.h): the network inside every part of the walker, with its gradients written by hand. [`ANTES_DE_MEDIR.md`](cuerpo/entrenamiento/terreno/ANTES_DE_MEDIR.md): what was written down before an exam, with the time, and the rule we skipped. The code and that note are in Spanish.
2. **Run one test.** `node --test pruebas/gradientes.test.mjs` compares those gradients with finite differences, in half a minute.
3. **Look at one failure.** [The trainer could not see a broken number](docs/en/WHAT-WENT-WRONG.md#the-trainer-could-not-see-a-broken-number): a compiler option removed the check, and nobody noticed.

## Check it

```
make prueba
```

It takes a couple of minutes, on Linux. It rebuilds the engines and checks that they match the ones on the page byte for byte. It checks the weights, the gradients, and that every table says what is in the data. [What it needs and what it checks](docs/en/REPRODUCE.md). To see the piece, `make web`.

## Where to go next

| Document | Code |
|---|---|
| [How it is built](docs/en/ENGINEERING.md) | [`entrenamiento/`](docs/en/MODEL-CARDS.md#the-writer), the writer |
| [Results, in short](docs/en/RESULTS.md) | [`cuerpo/`](docs/en/MODEL-CARDS.md#the-walker), the walker |
| [What went wrong](docs/en/WHAT-WENT-WRONG.md) | [`dibujo/`](docs/en/MODEL-CARDS.md#the-drawer), the drawer |
| [Limits](docs/en/LIMITS.md) | [`decide/`](docs/en/MODEL-CARDS.md#the-hunter), the hunter |
| [How it was made, with Claude Code](docs/en/HOW-IT-WAS-MADE.md) | `web/`, the piece as it is seen, version 39 |

[En español](README.md). The page, the code, its comments and the notes in its folders (`LEEME.md`, `ORDENES.md` and the like) are in Spanish. The base ideas and the sample drawings belong to others: [CREDITS.md](docs/en/CREDITS.md). All rights reserved: [LICENSE](LICENSE).
