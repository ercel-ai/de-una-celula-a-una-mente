<img src="marca/ercel_globe_SOLO-ICONO.svg" width="56" alt="">

# From a cell to a mind

**Ercel.** Four small AIs trained from scratch on a four-core server CPU, with no GPU and no pretrained models underneath. One writes, one walks, one finishes your drawings and one hunts. They run in your browser, with no server.

![Four moments of the piece, seen in a browser: it writes, walks, draws and hunts](docs/figuras/obra.jpg)

<!--tabla-->
|  | What it does | Size and training | In the exam | Compared with |
| --- | --- | --- | --- | --- |
| [Writes](docs/en/MODEL-CARDS.md#the-writer) | Grows a letter from a single cell, and partly heals it when broken | 8,320 parameters plus 128 per shape (36 shapes), 30,000 steps | a wound leaves 60% of its letter; 100 steps later, 79%; after 1,900, 63% | trained without breaking its letters: 69% after 100 steps |
| [Walks](docs/en/MODEL-CARDS.md#the-walker) | A body that learns to walk and puts itself back together | 8,690 parameters, 44 minutes | 0.9 m/s when asked for 1 (192 bodies) | a hand-written rule with a shared clock: 0.95 m/s. The rule wins |
| [Draws](docs/en/MODEL-CARDS.md#the-drawer) | Finishes what you start drawing, hundreds of ways at once | 4,427,020 parameters, 207 minutes | from half a drawing it names 55.7% among 256 things (25,600 drawings) | looking up the closest among a stored million: 29.2% (5,120 drawings) |
| [Hunts](docs/en/MODEL-CARDS.md#the-hunter) | Three bodies at half the speed of their prey surround it | 48,800 parameters, 34 minutes | 479 of 480 against a perfect prey | a good hand-written rule: 464 |
<!--/tabla-->

The networks, their gradients, the trainers, the physics and the engines are all written here. The drawer also learned from marks given by AI reviewers. Not everything calls for a network: a hand-written rule walks better, and we say so. **[What it shows and what it does not](docs/en/WHAT-IT-SHOWS.md)** takes each decision away, one at a time, and tells what happens.

## Check it

```
make prueba
```

It takes a minute, on Linux. It rebuilds the engines and checks that they match the ones on the page byte for byte. It checks the weights, the gradients, and that every table says what is in the data. [What it needs and what it checks](docs/en/REPRODUCE.md). To see the piece, `make web`.

## Where to go next

| Document | Code |
|---|---|
| [How it is built](docs/en/ENGINEERING.md) | [`entrenamiento/`](docs/en/MODEL-CARDS.md#the-writer), the writer |
| [All the results](docs/en/RESULTS.md) | [`cuerpo/`](docs/en/MODEL-CARDS.md#the-walker), the walker |
| [What went wrong](docs/en/WHAT-WENT-WRONG.md) | [`dibujo/`](docs/en/MODEL-CARDS.md#the-drawer), the drawer |
| [Limits](docs/en/LIMITS.md) | [`decide/`](docs/en/MODEL-CARDS.md#the-hunter), the hunter |
| [How it was made, with Claude Code](docs/en/HOW-IT-WAS-MADE.md) | `web/`, the piece as it is seen |

[En español](README.md). The page, the code and its comments are in Spanish. The base ideas and the sample drawings belong to others: [CREDITS.md](docs/en/CREDITS.md). All rights reserved: [LICENSE](LICENSE).
