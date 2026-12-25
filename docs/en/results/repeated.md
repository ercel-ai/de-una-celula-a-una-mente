# What was repeated: measured and trained again

<!-- Written by herramientas/ingles.mjs from the Spanish version. Do not edit by hand. -->

There are two kinds of repetition. The second measurement examines the walker, the drawer and the hunter again on another machine, and the figures hold; the writer was repeated separately, with one in every four wounds and the network from step 30,000. The other kind is training them again from scratch: the hunter comes out almost the same, the writer heals about as well and the walker comes out worse all three times. The drawer and the network for the large world have not been trained again.

- [Second measurement](#second-measurement)
- [Trained again from scratch](#trained-again-from-scratch)
  - [The hunter, with and without being told how much ground the prey has left](#the-hunter-with-and-without-being-told-how-much-ground-the-prey-has-left)
  - [The walker](#the-walker)
  - [The writer](#the-writer)

All four, in short, in [Results](../RESULTS.md).

## Second measurement

Done separately from the other measurements, on another machine and with the engines rebuilt from source. It does not replace them: it says whether they hold.

Done on 23 December 2026, from 18:25 to 20:40 (UTC), on four Xeon cores at 2.8 GHz, with no graphics card. The data, in [`resultados/segunda-medida.json`](../../../resultados/segunda-medida.json).

- Three of the page's five engines (the walking herd's, the drawer's and the hunter's small-world one), rebuilt from source, come out identical byte for byte.
- The hunter, 30 new worlds (seed 2026, never used before), 1,200 futures.
  - It wins 477 of 480, in 15.9 s on average (minimum possible, 8.4).
  - Going straight for the prey, with no network, wins 1.
  - Every game, in `resultados/semilla-2026/`.
- The hunter, without the rule against repeating a situation: 125 of 160 instead of 149. 200 futures, the same 10 worlds and the same perfect prey with and without the rule.
- The walker, 192 bodies per case, with the engine rebuilt from source: the whole exam file comes out identical byte for byte.
- The drawer.
  - With the current network and from this repository, on 25 December: its 3,040 drawings from the test that decided the change come out identical, point by point, and the exam of 25,600 gives the same figures.
  - With the third network, on 24 December, the same goes for the 6,080 drawings of the previous test, which are its own and the second's.
  - With the second network, also on 24 December, the exam gives the four files identical byte by byte, and the two networks of the blind test draw the same 256 endings again.
  - With its memory, the third network makes 165 drawings per second here, and without it, 6.1. The second one, 97 and 2.8.
  - For the first network, the exam of 5,120 was repeated from Google's data downloaded again, and so was the one of 25,600: identical too.

The hunter, how many futures it imagines before moving. 10 new worlds (seed 2026), 16 games in each:

| Futures | Wins |
|---|---|
| 1 | 9 of 160 |
| 10 | 60 of 160 |
| 40 | 116 of 160 |
| 200 | 149 of 160 |
| 600 | 158 of 160 |

## Trained again from scratch

With the recipes in this repository. Other networks come out, with other numbers, and they are examined on the same cases as the ones on the page.

### The hunter, with and without being told how much ground the prey has left

The recipe of the page, in full, being handed or not the ground the prey has left, already computed. The ones that are not are still told who gets to each place first. They imagine 1,200 futures, in the same 480 games.

| Network | Is it told the ground left? | Practice games | Wins | Seconds | Wins with no search |
|---|---|---|---|---|---|
| The one on the page | yes | 41,422 | 479 | 14.4 | 38 |
| Repeated | yes | 28,552 | 473 | 12.95 | 38 |
| Repeated | yes | 40,643 | 480 | 12.66 | 67 |
| Repeated | yes | 51,795 | 480 | 11.86 | 106 |
| Repeated | no | 37,274 | 409 | 22.48 | 14 |
| Repeated | no | 38,951 | 415 | 21.42 | 14 |
| Repeated | no | 50,569 | 398 | 23.02 | 15 |

- With that input they win between 473 and 480; without it, between 398 and 415.
- The one with 37,274 games took almost the same number of steps per phase as the one on the page. The other five repeats are cut by the clock, so some practise more games than others.
- That is not what separates the two groups: 50,569 practice games without that input give less than 28,552 with it.
- The first time we measured 266 and it did not count, because that network had trained less (see [What went wrong](../WHAT-WENT-WRONG.md#the-clock-fooled-a-comparison)).

The games and the weights are in `resultados/desde-cero/` and `decide/entrenamiento/medidas/sinterreno-igual/`.

### The walker

Three more times, from scratch, with the same commands and, from the second one on, another seed. The seeds are in [`resultados/desde-cero/`](../../../resultados/desde-cero/LEEME.md). In metres per second and, in brackets, how many out of 192 almost stop.

| Case | The one on the page | Repeat 1 | Repeat 2 | Repeat 3 |
|---|---|---|---|---|
| 5 legs | 0.90 (0) | 0.68 (0) | 0.75 (0) | 0.69 (0) |
| One leg just lost | 0.76 (0) | 0.61 (6) | 0.39 (31) | 0.46 (21) |
| Two just lost | 0.43 (61) | 0.45 (60) | 0.25 (82) | 0.22 (99) |
| Born with 4 legs | 0.78 (0) | 0.62 (0) | 0.51 (4) | 0.57 (3) |
| Born with 3 legs | 0.62 (2) | 0.49 (30) | 0.37 (21) | 0.26 (80) |
| Hills | 0.29 (64) | 0.19 (98) | 0.21 (96) | 0.23 (95) |
| Steps | 0.28 (77) | 0.18 (125) | 0.23 (92) | 0.22 (106) |
| Ice | 1.10 (0) | 0.72 (0) | 0.87 (0) | 0.87 (0) |
| Moon gravity | 0.85 (0) | 0.87 (0) | 1.03 (1) | 0.85 (0) |
| Starts tipped over | 0.88 (3) | 0.67 (1) | 0.67 (18) | 0.62 (16) |
| No messages between parts | -0.01 (192) | 0.00 (192) | 0.00 (192) | 0.00 (192) |
| 5 legs, no action noise | 0.70 (1) | 0.27 (71) | 0.59 (24) | 0.31 (87) |
| 5 legs, at the end of the first phase | 0.97 (0) | 0.74 (0) | 0.84 (0) | 0.72 (0) |

- With the action noise they finished practising with, they all walk, and they all stop if their messages are cut.
- But they do not all go equally fast: the one on the page, at 0.9, and the repeats, at 0.68, 0.75 and 0.69. The gap was already there at the end of the first phase.
- With no action noise the repeats cope much worse: 71, 24 and 87 bodies out of 192 almost stop, and in the one on the page, 1.
- What does come out every time is getting up: see [Who gets up if it starts tipped over](the-walker.md#who-gets-up-if-it-starts-tipped-over).
- With reversed knees and 41 million more decisions, the one on the page goes at 0.77 and the repeat that also practised, at 0.72.

The weights and the 192 bodies of each case are in `resultados/desde-cero/`.

### The writer

Two more times, from scratch, with the same commands and other seeds. The exam is the same: 2,304 wounds. As a percentage of match with the right shape.

The repeats go up to step 30,000 and never sleep. That is why they are compared with ours at that step, and not with the one on the page, which went on to step 51,000 and does sleep.

| Moment | Ours, at step 30,000 | Repeat 1 | Repeat 2 |
|---|---|---|---|
| Just grown | 91.4 | 89.7 | 89.3 |
| Just wounded | 60 | 58.7 | 58.7 |
| 100 steps later | 78.6 | 77 | 76.6 |
| 1,900 steps later | 62.5 | 70.2 | 71.3 |
| Step 2,000, never touched | 72.7 | 80.1 | 83.5 |
| Recognised, 1,900 steps later | 1,870 of 2,304 | 2,038 of 2,304 | 2,028 of 2,304 |
| Reach 0.90, just grown | 1,601 | 1,196 | 1,148 |
| Reach 0.90, 100 steps later | 714 | 432 | 406 |
| Reach 0.90, 1,900 steps later | 67 | 88 | 128 |

After 100 steps the repeats heal about as well on average, but noticeably fewer reach 0.90. At the end it is the other way round: they hold up better than ours. The weights and the wounds, one by one, are in `resultados/desde-cero/`.
