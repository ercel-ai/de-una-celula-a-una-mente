# Results

<!-- Written by herramientas/ingles.mjs from docs/RESULTADOS.md. Do not edit by hand. -->

Every figure comes from the `datos.js` files in each folder, which are also the ones the page shows. Each one says how many cases are behind it and under what conditions it was measured.

[The writer](#the-writer), [the walker](#the-walker), [the drawer](#the-drawer), [the hunter](#the-hunter), [the second measurement](#second-measurement) and [what was trained again from scratch](#trained-again-from-scratch).

## The writer

![What happens when a piece is torn off](figures/repara.svg)

**You tear off a piece and leave it alone. Is the letter still there?** 36 shapes with 64 different wounds each: 2,304 cases per row. It grows for 100 steps from a single cell, a disc with a radius of 4 to 12 cells is erased at a random centre on the shape, and it is left alone until step 2,000. Match: cells visible where they should be, out of all those that are visible or should be. The bar of 0.90 was set before measuring any network: shifting the whole shape by one cell already brings it down to 0.80. All of them get the same wounds and the same randomness. Falling asleep is a hand-written rule, the same for every cell: when it is born or touches a wound it has 120 waking steps left, and each step uses one up. Its two numbers were chosen with other wounds, and what was asked of it was written down before running this exam.

| Case | Match | One in ten is below | 0.90 or more | Still recognised |
|---|---|---|---|---|
| Just grown, step 100 | 0.91 | 0.86 | 1,503 of 2,304 |  |
| Just wounded: what would remain if the network did nothing | 0.6 | 0.3 | 3 of 2,304 | 2,090 of 2,304 |
| Grows, heals and falls asleep (the one on the page): 100 steps after the wound | 0.8 | 0.65 | 761 of 2,304 | 2,161 of 2,304 |
| Grows, heals and falls asleep (the one on the page): 1,900 steps later | 0.8 | 0.65 | 746 of 2,304 | 2,161 of 2,304 |
| Grows, heals and falls asleep (the one on the page): step 2,000, never touched | 0.91 | 0.86 | 1,519 of 2,304 |  |
| Grows and heals, never sleeps: 100 steps after the wound | 0.8 | 0.65 | 733 of 2,304 | 2,163 of 2,304 |
| Grows and heals, never sleeps: 1,900 steps later | 0.65 | 0.38 | 56 of 2,304 | 2,032 of 2,304 |
| Grows and heals, never sleeps: step 2,000, never touched | 0.73 | 0.55 | 105 of 2,304 |  |
| Only practised growing, and falls asleep: 100 steps after the wound | 0.55 | 0 | 45 of 2,304 | 1,721 of 2,304 |
| Only practised growing, and falls asleep: 1,900 steps later | 0.54 | 0 | 32 of 2,304 | 1,674 of 2,304 |
| Only practised growing, and falls asleep: step 2,000, never touched | 0.89 | 0.84 | 1,069 of 2,304 |  |
| Only practised growing, never sleeps: 100 steps after the wound | 0.55 | 0 | 46 of 2,304 | 1,722 of 2,304 |
| Only practised growing, never sleeps: 1,900 steps later | 0.3 | 0 | 0 of 2,304 | 908 of 2,304 |
| Only practised growing, never sleeps: step 2,000, never touched | 0.45 | 0 | 1 of 2,304 |  |

"Still recognised": it looks more like its own shape than like any of the other 35. This is a softer measure, added after seeing the first network. The two networks have 51,000 training steps and share the first 5,000. The one that "only practised growing" always starts from a single cell and is never broken. What was asked of the sleep rule to accept it was written down before measuring it. Programs and cases, in [`entrenamiento/sueno/`](../../entrenamiento/sueno/LEEME.md).

### The trial that decided how to train it

Up to training step 30,000, before the letters of the brand and without falling asleep, there were three networks. With the same 2,304 wounds:

| Practised | 100 steps after the wound | 1,900 steps later | Still recognised | Step 2,000, untouched |
|---|---|---|---|---|
| only growing | 0.53 | 0.25 | 29% | 0.34 |
| growing and lasting | 0.69 | 0.57 | 76.2% | 0.8 |
| growing, lasting and rebuilding itself | 0.79 | 0.63 | 81.2% | 0.73 |

"Lasting" is staying alive from one training step to the next, without always starting from a single cell. The current network comes from the one that does all three. Cases, in [`entrenamiento/examen/`](../../entrenamiento/examen/LEEME.md).

### What happens when each decision is removed

| Decision | With | Without | Unit | Cases |
|---|---|---|---|---|
| Long memory (a sample pool): instead of always starting from one cell, it goes on living from where it was. | 0.8 | 0.34 | match (1 is identical) | 2,304 |
| Damage: in at most three out of ten practice runs, a disc is erased before going on. | 0.79 | 0.69 | match (1 is identical) | 2,304 |
| First only growing, for 5,000 steps. Damage comes later. | 0.82 | 0.12 | match (1 is identical) | 288 |

*Long memory (a sample pool): instead of always starting from one cell, it goes on living from where it was.* The one with long memory here has seen no damage: only one thing changes. The one on the page, which has also seen damage, stays at 0.73.

*Damage: in at most three out of ten practice runs, a disc is erased before going on.* Both have long memory: only the damage changes. Out of every 100 cells torn off, 78 come back, against 46. Untouched, at step 2,000 the one on the page holds up worse, 0.73 against 0.80. But that cannot be put down to the damage: the two repeats from scratch, which also saw it, stay at 0.80 and 0.84.

*First only growing, for 5,000 steps. Damage comes later.* The one that started with damage was stopped at step 2,800 and thrown away; it is compared with the other one at step 3,000. It is a single run of each. The previous network, with fewer shapes and without the logo, did start with damage from the beginning, although more slowly.

**Another exam, written separately.** `entrenamiento/comprueba.cpp` has the network and the sleep rule programmed again, with no special instructions, and other wounds: a circle with a radius of 8 cells at step 200, on 288 letters per network. Two hundred steps later, the match is 0.81 for the network on the page, 0.8 if it never sleeps and 0.5 for the one that only practised growing and never sleeps. At step 3,000, 0.81, 0.6 and 0.3. The full outputs, in `resultados/letras*.txt`.

### The symbol, in nine plates

Each plate is born from its own cell and has its own 128 numbers and its own region of the sheet, which it is given. 64 times, with the rules of the exam: 100 steps, a wound with a radius of 4 to 12 cells, and 1,900 more steps.

| Network | Just grown | Just wounded | 100 steps later | 1,900 later | End at 0.90 or more | Without sleeping |
|---|---|---|---|---|---|---|
| The one on the page | 0.93 | 0.8 | 0.9 | 0.9 | 41 of 64 | 53 of 64 |
| Only practised growing | 0.96 | 0.83 | 0.78 | 0.77 | 0 of 64 | 0 of 64 |

Here falling asleep costs something: 41 instead of 53. Without the outer edge of the regions, the logo does not come out ([`entrenamiento/placas/`](../../entrenamiento/placas/LEEME.md)).

### Where it fails

- It does not heal completely. After the wound the average match comes back to 0.80, not to the 0.91 of a letter just grown, and only 746 of 2,304 reach 0.90. Whatever it does not put back in the 120 steps it stays awake remains as it is.
- Lasting is not something it learned: it is the sleep rule, written by hand. Without the rule, 1,900 steps after the wound it falls to 0.65; untouched, to 0.73. We tried four times to have it learn to last that long, and it did not work.
- 119 wounds out of 2,304 left no visible cell and none of those came back. All of them on the accent, the dot and the tilde, which are smaller than the wound.
- The logo in one piece never comes out perfect: 0.76 when just grown, and none of the 64 times does it reach 0.90. That is why in the piece the symbol is nine plates, each with its own cell: 0.93 and 64 out of 64.
- The worst letters at the end: logo 0.75, ¿ 0.79, r 0.79, C 0.79, c 0.80, e 0.81.
- A large wound can take a whole piece away, and then it sometimes closes the edge without rebuilding it. With a radius of 10 to 12 cells the match goes back up to 0.73; with a radius of 4 to 6, to 0.86.

## The walker

![One dot per body](figures/anda.svg)

**How fast does it go where it is asked to, if it is asked for 1 metre per second?** 192 bodies per case, sampled with seeds that were not used in training: size (from 0.85 to 1.15 times), length of each segment (from 0.82 to 1.2), position of each leg, strength (from 0.85 to 1.2) and friction with the ground (from 0.5 to 1.2); mass follows from the dimensions. They are within the ranges it practised with. It is a single network, from a single training run: these are 192 different bodies, not 192 networks. Flat ground unless stated; hills and steps are one terrain each, the ones on the page. Actions are sampled with the same noise as at the end of training (0.15), which is also what the page uses. They get 6 seconds to start and are measured for 10; with legs just lost, from second 2 to second 10 after the loss. "Almost stopped": less than 0.2 m/s towards where they are asked to go.

| Case | Mean (m/s) | Median | Percentile 10 | Percentile 90 | Almost stopped |
|---|---|---|---|---|---|
| 5 legs | 0.9 | 0.9 | 0.78 | 1.03 | 0 of 192 |
| One leg just lost | 0.76 | 0.75 | 0.53 | 0.99 | 0 of 192 |
| Two just lost | 0.43 | 0.48 | 0.02 | 0.86 | 61 of 192 |
| Three just lost | 0.12 | 0.08 | 0.01 | 0.31 | 161 of 192 |
| No messages between parts | -0.01 | -0.01 | -0.03 | 0.02 | 192 of 192 |
| With another body's messages | 0.02 | -0.01 | -0.33 | 0.42 | 142 of 192 |
| Reversed knees (they bend the opposite way), no practice | 0.53 | 0.59 | -0.01 | 0.87 | 39 of 192 |
| Reversed knees and 16 more minutes of practice | 0.77 | 0.78 | 0.65 | 0.88 | 0 of 192 |
| 5 legs, no action noise | 0.7 | 0.71 | 0.46 | 0.9 | 1 of 192 |
| 6 legs | 0.89 | 0.88 | 0.77 | 1.01 | 0 of 192 |
| Born with 4 legs | 0.78 | 0.8 | 0.6 | 0.96 | 0 of 192 |
| Born with 3 legs | 0.62 | 0.6 | 0.41 | 0.85 | 2 of 192 |
| Ice | 1.1 | 1.11 | 0.97 | 1.25 | 0 of 192 |
| Moon gravity | 0.85 | 0.86 | 0.75 | 0.97 | 0 of 192 |
| Starts tipped over | 0.88 | 0.9 | 0.74 | 1.01 | 3 of 192 |
| Hills | 0.29 | 0.31 | 0.01 | 0.56 | 64 of 192 |
| Steps | 0.28 | 0.26 | 0.04 | 0.53 | 77 of 192 |
| The same hills, at a random height between none and full | 0.7 | 0.76 | 0.34 | 0.94 | 9 of 192 |
| The same hills at a random height, no messages | -0.01 | 0 | -0.08 | 0.07 | 192 of 192 |

### What happens when each decision is removed

| Decision | With | Without | Unit | Cases |
|---|---|---|---|---|
| Each part reads the memory of the ones it touches, 24 numbers, 30 times per second. The heading reaches the feet segment by segment. | 0.9 | -0.01 | m/s | 192 |
| For a while the network imitates what it was before, when every part was told where to go. It already knew the movements: it only had to learn to pass the message on. | 0.95 | 0 | m/s | 192 |
| Nothing new is programmed: it is made to practise again, for 16 minutes, with its knees already reversed. | 0.77 | 0.53 | m/s | 192 |

*Each part reads the memory of the ones it touches, 24 numbers, 30 times per second. The heading reaches the feet segment by segment.* It is the same network, already trained, with the wire cut. Without messages, 192 of 192 do not move forward. And it is not enough for something to arrive: with another body's messages it goes at 0.02 m/s.

*For a while the network imitates what it was before, when every part was told where to go. It already knew the movements: it only had to learn to pass the message on.* Same starting network and same number of decisions. Without imitating itself, 192 of 192 almost stop. Loose legs did learn: their first segment is still told the heading. It is one training run of each kind.

*Nothing new is programmed: it is made to practise again, for 16 minutes, with its knees already reversed.* Without practice, 39 of 192 almost stop; afterwards, 0. It gets worse at first, because its randomness is raised so that it tries new things. And in learning this it forgets a good part of what it knew: with its knees the right way round, this network goes at 0.44 m/s. When you put them right, the page puts the earlier network back.

**Turning down the volume of the messages, with the body already walking.** Here the messages are turned down on the move, after 6 seconds of walking, and it is measured from second 2 to second 12 after that.

| Volume | Speed (m/s) | Almost stopped |
|---|---|---|
| 100% | 0.9 | 0 of 192 |
| 80% | 0.53 | 0 of 192 |
| 60% | 0.23 | 44 of 192 |
| 40% | 0.09 | 192 of 192 |
| 20% | 0.02 | 192 of 192 |
| 0% | 0 | 192 of 192 |

**Trained without being able to talk.** Another network that could never talk: the same first part and the same 8 million decisions after the legs lost the heading. It gets nowhere, because without messages its legs have no way of knowing where to go. The one that can talk, with that same number of decisions, was already at 0.95 m/s.

**The first version.** In the first version every part was told where to go. To check whether the messages were any use, we trained two networks from scratch with the same recipe, one with them and one without. The one that never talked walked about the same, 0.97 against 0.95 m/s, and coped better with losing a leg: 0.83 against 0.78. The messages were useless. So we changed the design: now only the centre knows the heading. It is a single network of each kind.

| First version, two networks from scratch (m/s) | With messages | Without messages | Bodies |
|---|---|---|---|
| 5 legs | 0.95 | 0.97 | 192 |
| One leg just lost | 0.78 | 0.83 | 192 |
| Two just lost | 0.41 | 0.52 | 192 |
| Born with 3 legs | 0.47 | 0.67 | 192 |
| Hills | 0.3 | 0.33 | 192 |

### Against a hand-written gait

One wave per leg and 18 numbers searched for in the same physics, with no network and no memory. «Two that take turns» are the upright one and another that practised getting up, and the latter is in charge while the body is tilted more than 60 degrees. «Practised everything» is a single one that practised flat ground, slopes, losing a leg and starting tipped over. The last one uses only 13 numbers and also practised tipped over. They take the same exam, with the same bodies, but with no action noise, which helps the network and hinders them. In metres per second and, in brackets, how many of 192 almost stop.

| Case | The network | Upright gait | Two taking turns | Practised everything | Not asked to stay upright | With 13 numbers |
|---|---|---|---|---|---|---|
| 5 legs | 0.9 (0) | 1.04 (0) | 1.04 (0) | 1.03 (0) | 1.03 (0) | 1.06 (0) |
| One leg just lost | 0.76 (0) | 1 (0) | 1 (0) | 0.76 (23) | 0.95 (1) | 0.86 (2) |
| Two just lost | 0.43 (61) | 0.52 (54) | 0.53 (41) | 0.16 (134) | 0.67 (29) | 0.6 (49) |
| Born with 4 legs | 0.78 (0) | 1.04 (0) | 1.04 (0) | 1.26 (2) | 0.97 (0) | 0.89 (0) |
| Born with 3 legs | 0.62 (2) | 0.82 (26) | 0.91 (5) | 0.25 (88) | 0.89 (10) | 0.57 (31) |
| Hills | 0.29 (64) | 0.42 (56) | 0.42 (56) | 0.06 (167) | 0.54 (26) | 0.31 (78) |
| Steps | 0.28 (77) | 0.43 (48) | 0.42 (49) | 0.09 (152) | 0.25 (91) | 0.24 (106) |
| Ice | 1.1 (0) | 0.92 (0) | 0.92 (0) | 1.05 (0) | 0.74 (1) | 0.96 (0) |
| Moon gravity | 0.85 (0) | 0.86 (51) | 0.89 (38) | 0.66 (49) | 1.32 (0) | 1.29 (0) |
| Reversed knees (they bend the opposite way), no practice | 0.53 (39) | 0.54 (45) | 0.5 (50) | 0.67 (12) | -0.09 (169) | -0.04 (140) |
| Starts tipped over | 0.88 (3) | 0.11 (165) | 1.04 (0) | 0.98 (4) | 0.55 (0) | 0.82 (3) |
| Time spent fallen or dragging on the ground, with 5 legs | 0% | 0.1% | 0.1% | 1.5% | 75.3% | 27.4% |
| Time spent fallen or dragging on the ground, if it starts tipped over | 2.5% | 85.9% | 0.7% | 5% | 97.8% | 87.6% |

With the same action noise as the network, the two that take turns go at 0.95 metres per second with 5 legs, at 0.87 just after losing one, at 0.3 on hills and at 0.29 on steps.

Walking does not need a network, and neither does getting up: the two gaits that take turns are faster than it on flat ground, with a leg missing and on slopes, and they get up more often, as shown just below. The network does better on ice and with reversed knees, and on the Moon it stops far less. A single gait with 18 numbers is not enough: the one that practised everything gets up, but gets stuck on slopes. Mind you, the gaits are given a shared clock, the heading in every leg and the list of the missing ones. The network is only given the heading at the centre, and with it, how many legs it has left. The programs and the 192 bodies for each case are in [`cuerpo/entrenamiento/controles/marcha-18/`](../../cuerpo/entrenamiento/controles/marcha-18/LEEME.md).

### Who gets up if it starts tipped over

The same 192 bodies, on their side or upside down. They have 6 seconds to get up and start, and the next 10 are measured. Walking means going at half a metre per second or more towards where it is asked. Being upright means having the centre 25 centimetres or more off the ground and the back facing up, nine out of every ten instants. 28 of the bodies start tilted by only 69 degrees, and that already counts as upright. The other 164 do not: those have to be got up, and they are also counted apart. Repeats 1 to 3 are the ones in [Trained again from scratch](#trained-again-from-scratch).

| Who is in charge | Upright and walking, out of 192 | Out of the 164 that have to be raised | Counting speed alone, out of 192 |
|---|---|---|---|
| The network | 184 | 156 | 187 |
| The network, without messages | 0 | 0 | 0 |
| The network, repeat 1 | 177 | 150 | 182 |
| The network, repeat 2 | 160 | 132 | 168 |
| The network, repeat 3 | 159 | 131 | 162 |
| Two gaits taking turns | 189 | 161 | 191 |
| Both, with the same action noise as the network | 187 | 159 | 191 |
| One gait that practised everything | 171 | 143 | 183 |
| Upright gait, which did not practise tipped over | 27 | 0 | 27 |
| Gait with 13 numbers, which did | 8 | 2 | 186 |
| Gait that only practised on flat ground | 6 | 4 | 39 |
| Gait not asked to stay upright | 1 | 1 | 102 |

The last column is misleading: the gait with 13 numbers reaches that speed almost as often as the network, but it moves along on its back. The two that take turns do not: they are upright. The program and the 192 bodies are in [`cuerpo/entrenamiento/controles/volcada/`](../../cuerpo/entrenamiento/controles/volcada/LEEME.md).

### Putting itself back together

| Test | Succeeds | Median (s) | Worst (s) | Note |
|---|---|---|---|---|
| Taken fully apart, it reassembles itself | 100 of 100 | 6.7 | 11.4 | No help. For the first 2.4 seconds the legs cannot attach. |
| The same, with the messages cut | 0 of 100 |  |  | No help. The same network, with no messages between parts from the moment it is taken apart. |
| The same, with the legs' network switched off | 0 of 100 |  |  | No help. The legs do not move their muscles: the magnet alone is not enough. |
| A leg is torn off and the leg comes back | 100 of 100 | 5.2 | 13.2 | No help. It cannot attach for the first 5 seconds. After 4.4 seconds the body also goes to meet it. |
| The same, with the messages cut | 33 of 100 | 25.7 | 38.2 | No help. The same network, with no messages between parts from the moment it is torn off. |
| The same, with that leg's network switched off | 72 of 100 | 9.5 | 38.9 | No help. The leg does not move: it is the body that goes to fetch it. |
| If the body leaves and does not wait, the leg catches up | 94 of 100 | 10.3 | 34.6 | With the page's help. The light is so far away that the body never stops walking. |
| Taken fully apart, with the page's help | 100 of 100 | 7.1 | 11.3 | With the help. In the piece, with the current engine: a median of 6.7 seconds, and 10.6 at worst. |
| With the help and the messages cut | 0 of 100 |  |  |  |
| With the help and the legs' network switched off | 12 of 100 | 28.2 | 29.9 |  |
| A leg is torn off, with the page's help | 100 of 100 | 5.2 | 8 | With the help. In the piece, with the current engine: a median of 5.6 seconds, and 8.7 at worst. |
| One leg, with the help and the messages cut | 44 of 100 | 25 | 37.7 |  |
| One leg, with the help and its network switched off | 100 of 100 | 9.1 | 13 |  |

And with no network, with the two gaits that take turns and a 14-number formula for each loose leg. The same exam and with no help:

| With the formula | Succeeds | Median (s) | Worst (s) |
|---|---|---|---|
| Taken fully apart, it reassembles itself | 100 of 100 | 9.6 | 17.5 |
| A leg is torn off and the leg comes back | 100 of 100 | 5.9 | 11.5 |

Both the network and the formula get the action noise that the page carries, and the formula did not practise with it. Without that noise, taken fully apart, the formula takes a median of 8.3 seconds, and the network, 5.8.

So putting itself back together does not need a network either. Ours takes less time, and does not use the shared clock the formula needs. The idea of trying it came from an AI judge. The program and the measurements, in [`cuerpo/entrenamiento/controles/montarse/`](../../cuerpo/entrenamiento/controles/montarse/LEEME.md).

### In other bodies

It practised with one centre, three to six equal legs; and with two, three and four centres, up to ten equal legs, all the right way up. Here it is given others. With a single centre, the network that walks is the usual one, without one more minute of practice. With several, it is the same network after practising for a while longer with bodies of two, three and four centres; never with six. 192 bodies per row, with randomly drawn measurements and ground friction. The network carries some action noise, as on the page; the formula does not, because it gets in its way. They are asked for one metre per second towards one side; ten seconds are measured, after six to get going. They walk if they go at 0.5 metres per second or more and are upright nine out of every ten moments: the first centre 20 centimetres off the ground or more, scaled by the size of the body, and the back facing up. In the row «All at random» the shape of each one is drawn: from one to four centres and from four to twelve legs. 43 of the 192 are like the ones it practised, with other measurements; the rest are not. With several centres, only one, drawn at random, is told where the light is. The others are told that they do not see it and how many centres they touch. The centres hear one another at full volume; their legs, as always, at a third. The formula is the usual one, two gaits of 18 numbers, without tuning it again; with several centres, each one goes half a step behind the previous one. It has an advantage: it is given a shared clock, the heading in every leg, how many there are, at what angle each one is and which ones are missing. And with several centres it gets one more rule: each centre repeats the heading it hears from the neighbour closest to the one that sees it. Where there are several centres, they are joined into a single creature. An upside-down leg is turned half a turn, with the knee pointing down.

| Body | The network walks | At (m/s) | Without messages | The formula walks | At (m/s) |
|---|---|---|---|---|---|
| Five legs, as it practised | 192 of 192 | 0.89 | 0 of 192 | 192 of 192 | 1.05 |
| Eight legs | 192 of 192 | 0.86 | 0 of 192 | 192 of 192 | 1.04 |
| Ten legs | 192 of 192 | 0.79 | 0 of 192 | 192 of 192 | 1.03 |
| Twelve legs | 192 of 192 | 0.78 | 0 of 192 | 192 of 192 | 1.03 |
| Each leg a different size | 190 of 192 | 0.83 | 0 of 192 | 190 of 192 | 0.96 |
| Two centres joined, eight legs | 192 of 192 | 0.91 | 0 of 192 | 192 of 192 | 1.11 |
| Three centres joined, nine legs | 192 of 192 | 0.91 | 0 of 192 | 192 of 192 | 1.1 |
| Four centres in a row, eight legs | 190 of 192 | 0.77 | 0 of 192 | 192 of 192 | 1.02 |
| Six centres in a row, twelve legs | 190 of 192 | 0.77 | 0 of 192 | 192 of 192 | 1.07 |
| All random | 167 of 192 | 0.75 | 0 of 192 | 179 of 192 | 0.95 |
| Six legs, two upside down | 156 of 192 | 0.64 | 0 of 192 | 189 of 192 | 0.87 |
| One leg hanging from another | 141 of 192 | 0.71 | 0 of 192 | 169 of 192 | 0.83 |
| Five legs, one upside down | 128 of 192 | 0.56 | 0 of 192 | 161 of 192 | 0.76 |
| All five legs on the same side | 1 of 192 | 0.18 | 0 of 192 | 30 of 192 | 0.23 |

Of the 43 drawn ones that resemble the ones it practised, 42 walk; of the other 149, 125. By how odd they are:

| Drawn at random | Bodies | The network walks | The formula walks |
|---|---|---|---|
| Only the number of legs and centres changes | 73 | 72 | 73 |
| Each leg is a different size as well | 59 | 53 | 57 |
| With a leg upside down, hanging from another, or both | 60 | 42 | 49 |

With another draw, the network walks in 167 out of 192, and the formula, in 178. On average the formula is faster in every class. That is without action noise: with the same as the network it walks in 183 of the drawn ones, but only in 110 with one upside-down leg and in 2 with all of them on the same side. The opposite happens to the network: without any noise it walks in 119, and with twelve legs on a single centre, in none. Where the network fails most is with upside-down legs or legs hanging from another. And with all of them on the same side of the body almost none walks.

**Who sees the light, with several centres.** How many walk, out of 192:

|  | At random | Three centres | Six in a row |
|---|---|---|---|
| The network, only one | 167 | 192 | 190 |
| Without messages | 0 | 0 | 0 |
| The network, all of them | 167 | 192 | 192 |
| The earlier network, only one | 30 | 5 | 1 |
| The earlier network, all of them | 169 | 192 | 189 |
| The formula, only one | 90 | 58 | 5 |
| And with the rule that repeats it | 179 | 192 | 192 |
| The formula, all of them | 179 | 192 | 192 |

The earlier network could not do it: of the 159 drawn ones with several centres, with only one seeing the light 5 walked, and now 142 walk. It practised for 29 more minutes imitating the earlier one, which moved them with every centre seeing the light. With bodies of up to three centres it was not enough: the one with six walked in 130 out of 192. Practising the same as this one, but without the ones with four, in 152. With three, no centre practises hearing the message from one that does not see it either and passing it on to another. With four, it does. It is one training run of each kind. A formula only needs a one-line rule that repeats the heading. The network for several centres is kept apart and does not replace the one on the page: when tipped over it gets up 342 times out of 384, and the usual one, 361. Before training it we had written that to swap it, it had to reach 350.

The same exam, with one centre and equal legs. Three to six is what it did practise, and even so with three it fails a lot:

| Body | The network walks | At (m/s) | The formula walks | At (m/s) |
|---|---|---|---|---|
| Two legs | 0 of 192 | 0.13 | 0 of 192 | -0.02 |
| Three legs | 52 of 192 | 0.62 | 170 of 192 | 0.91 |
| Four legs | 180 of 192 | 0.8 | 192 of 192 | 1.03 |
| Five legs | 192 of 192 | 0.89 | 192 of 192 | 1.05 |
| Six legs | 192 of 192 | 0.89 | 192 of 192 | 1.05 |

**A centipede of six joined centres, with its twelve legs detached.** It puts itself back together 100 times out of 100, in a median of 8.3 seconds (the worst, 12.9). There are two on each centre again, as before. Only one centre sees the light. Each loose leg is told where the closest centre that is missing one lies. The centres do not come apart. That said: 40 of the 100 times it ends up belly up and struggles to get up: after a minute, 16 are still like that. On the page, the program turns it over. With the messages cut, none is put back together. A formula also does it all 100 times, in a median of 9.6 seconds, with every centre seeing the light. The formula is the earlier one, without tuning it again, with the same action noise, and the worst time takes 14.1. Without that noise, a median of 9 and 16.7 for the worst. The programs and each body are in [`cuerpo/entrenamiento/libre/`](../../cuerpo/entrenamiento/libre/LEEME.md).

### Where it fails

- With two legs missing, 61 of 192 almost stop.
- On hills it goes at 0.29 m/s and 64 of 192 almost stop. On steps, at 0.28 and 77.
- If it loses three legs at once, 161 of 192 almost stop.
- With no action noise it is slower: 0.70 m/s instead of 0.90. With reversed knees, after practising, 0.39 instead of 0.77, and 79 of 192 almost stop.
- The one on the page is the best of four. Trained three more times from scratch, with the same commands, it goes at 0.68, 0.75 and 0.69 m/s, and just after losing a leg 6, 31 and 21 of 192 almost stop; in this one, none. What comes out every time: without messages they stop, and if they start tipped over 177, 160 and 159 of 192 get up (this one, 184).
- Walking, getting up and putting itself back together do not call for a network. Two hand-written gaits that take turns, one while upright and the other while tipped over, go at 1.04 m/s (this one, 0.90) and get up 189 times out of 192 (this one, 184). That is with no action noise, which hinders them; with the same noise as this one, 0.95 m/s and 187. With another formula for the loose legs they put themselves back together 100 times out of 100, in a median of 9.6 seconds (this one, 6.7). But they need a shared clock, and every leg has to know the heading and which legs are missing.
- With all five legs on the same side it does not walk: 1 out of 192. With one upside down, 128. And with three legs, although it practised with them, only 52 go upright and at half a metre per second or more; with four, 180.
- If the body leaves without waiting for its leg, 6 out of 100 do not catch up within 40 seconds.
- It is not a robot: it lives in simulated physics and its centre is handed the direction of the light. The loose leg knows where its body is and attaches with a magnet that reaches further after 9 seconds. If a leg or a body gets stuck, the program gives it a push. Its senses are perfect: it knows its exact speed and height, with no error and no delay.

## The drawer

![Hits by how much it has seen](figures/adivina.svg)

**Does it guess what it is before you finish drawing it?** 25,600 drawings it has never seen, 100 of each of the 256 things. This measures guessing what it is, not finishing it. They are drawings that Google's game had already accepted. It uses the same 6-bit numbers and the same engine as the page.

| What it has seen | Top-1 (%) | Top-3 (%) |
|---|---|---|
| with 15% of the drawing | 20 | 37.8 |
| with 25% of the drawing | 31.2 | 53 |
| with 50% of the drawing | 55.7 | 77.5 |
| with 75% of the drawing | 75.8 | 91.3 |
| with 100% of the drawing | 82.2 | 94.7 |

**Searching a million stored drawings for the ones most like what has been drawn so far.** 5,120 exam drawings per row. 4,000 drawings of each thing, from the same ones the network was trained on, as 28x28-pixel pictures. The search keeps the best result of a vote among the 20 or the 50 closest; trusting only the closest one does worse. It is a simple search, not the best possible one. The network stores no drawings: it takes up 3.4 MB.

| What it has seen | The network (%) | Searching for the closest (%) |
|---|---|---|
| with 15% of the drawing | 19.9 | 6.9 |
| with 25% of the drawing | 31.7 | 13.2 |
| with 50% of the drawing | 54.9 | 29.2 |
| with 75% of the drawing | 75.8 | 42.5 |
| with 100% of the drawing | 81.9 | 48.8 |

**The drawings Google discarded.** The exam only uses drawings that Google's game recognised when they were made. The ones it did not recognise (7 out of every 100) were removed before training. It gets far fewer of those right. 5,120 drawings per row.

| What it has seen | Top-1 (%) | Top-3 (%) |
|---|---|---|
| with 15% of the drawing | 7.5 | 15.3 |
| with 25% of the drawing | 11.2 | 22.5 |
| with 50% of the drawing | 20 | 36.3 |
| with 75% of the drawing | 26.4 | 43.5 |
| with 100% of the drawing | 27.8 | 44.2 |

### What happens when each decision is removed

| Decision | With | Without | Unit | Cases |
|---|---|---|---|---|
| Memory (a KV cache). Your stroke is read only once and every drawing starts from that reading; each one remembers its own part and only computes the new point. | 144 | 3.9 | drawings per second | median of five alternating batches |
| Making several, giving itself a mark and showing one. It starts several drawings at once, halfway it drops the least promising ones and follows the most promising along several paths. It looks again, in full, at the eight with the best marks, without telling itself what it meant to draw, and lowers the mark of those that not even it recognises. | 82.1 | 64.7 | % of drawings another AI recognises | 1,024 |
| The whole current network against the first one. Teaching it what a good drawing is. AI reviewers, not people, marked 39,552 drawings, in four batches. Another network learned to mark like them: with the first two batches it scored the 20.2 million used for learning, and with the rest, 1,252,361 endings by the network itself, which practised on the best. | 93 | 40 | % of drawings that do not come out weak | 128 |
| Its own training program in C++, with gradients written by hand for this network and this processor. | 2,046 | 813 | drawings read per second |  |

*Memory (a KV cache). Your stroke is read only once and every drawing starts from that reading; each one remembers its own part and only computes the new point.* The processor does about the same number of multiplications per second in both cases; without the memory, each drawing needs many more of them. The drawings come out identical, bit for bit: memory does not change what it draws, only what it costs. Measured on one server core at 2.1 GHz with the same engine the page uses, 24 drawings at a time.

*Making several, giving itself a mark and showing one. It starts several drawings at once, halfway it drops the least promising ones and follows the most promising along several paths. It looks again, in full, at the eight with the best marks, without telling itself what it meant to draw, and lowers the mark of those that not even it recognises.* It is given the first quarter of 1,024 drawings it has not seen, four of each thing, and told what each one has to be. “Without” means showing the first attempt. What raises the figure is making several and choosing one. Choosing by the mark alone already takes it from 64.7 to 75.1, but the first one's simple rule raises it more: with this same network, making 32 and keeping the one it recognises best, the judge recognises 89.6 out of every 100. That was measured after the rule was closed. What the new rule does improve is what the reviewers say, and that was measured on other drawings, those of the 32 beginnings of the blind test: they prefer it 309 times out of 380. There the judge recognises almost the same with both rules, 90.6 and 92.2. The 1,024 drawings, finished by the people who started them, are recognised by the judge 80.1 out of every 100 times. The network scoring higher does not mean it draws better: it picks the most typical ones. The judge did not train the network, but the rule was changed because of it: before, it chose by the mark alone. That was seen on these same 1,024 drawings, so the 82.1 is not independent. The page starts 48 drawings of its favourite idea on a computer with six cores or more, and 32 on the others and on phones.

*Teaching it what a good drawing is. AI reviewers, not people, marked 39,552 drawings, in four batches. Another network learned to mark like them: with the first two batches it scored the 20.2 million used for learning, and with the rest, 1,252,361 endings by the network itself, which practised on the best.* Here we did not take one single thing away: “with” is the current network and “without” is the first one. The marks and the practice, the size (4.4 million parameters, up from 2.6), the time (207 minutes, up from 78), the number of attempts and the way of choosing all change at once, and we do not know how much each one contributes. They are 32 beginnings of very common things, 16 by people and 16 made for the test, chosen and encrypted by someone who did not train the network (one had also come up, by chance, in a test by whoever did). Each is finished four times. The conditions for calling it better were written before the network existed. Three AI reviewers give the marks: from 1.23 to 2.46 on average. With the two endings side by side, they choose the current one 359 times out of 384. In another blind test, by whoever trained it, with 256 beginnings by people and 161 different things, the improvement is smaller: 443 out of 512, and the weak drawings go down from 57 to 16%. What does not improve is being recognised: the judge that only sees the picture goes from 90.6 to 92.2 out of every 100, which with 128 drawings is a tie. What it draws worst is bicycles. They are AI reviewers, like the ones that guided it: we have not measured whether people like it better.

*Its own training program in C++, with gradients written by hand for this network and this processor.* Measured with the first network, the one with 2.6 million parameters. Median of three alternating rounds, one at a time, on a shared virtual machine and with the same 19,707 drawings: our own program, between 1,765 and 2,283; PyTorch, between 709 and 915. We gave PyTorch everything we could find: four processes, torch.compile, bf16 and huge pages. With its built-in attention, scaled_dot_product_attention, it was slower (506). The first trainer we wrote in PyTorch, the one we abandoned, gave 482. At first we got 5.5 times: PyTorch had not been tuned enough. The gradients of the two programs are not identical: they differ by a median of 2%.

| Attempts | Choosing as the page does: with its own mark (%) | Keeping the one it recognises best on rereading (%) |
|---|---|---|
| 1 | 64.7 | 61.1 |
| 4 | 79.5 | 79 |
| 16 | 79.7 | 87.2 |
| 32 | 82 | 89.6 |
| 48 | 82.1 |  |
| 64 | 84.1 | 90.7 |
| the ones made by people | 80.1 |  |

The judge is another network, with 1,618,016 parameters, trained separately. It only sees a picture of the finished drawing, and it is right on 79.8% of 25,600 drawings made by people. The judge found a mistake of ours: when choosing only by the mark the network gives itself, some drawings looked pretty but were hard to recognise. Now it looks at them again too: from 75.1 to 82.1 out of every 100. With a single attempt there is nothing to choose: there the two columns differ only by chance.

### Does it draw better than the first one?

According to AI reviewers, yes. There are two blind tests, with different beginnings.

|  | 32 encrypted beginnings, of very common things | 256 beginnings by people, of 161 things |
|---|---|---|
| Who prepared it | another session, which did not train it | whoever trained it, with the network already closed |
| They choose the current one, side by side | 359 of 384 | 443 of 512 |
| Weak drawings (average mark below 1.5) | from 60 to 7% | from 57 to 16% |
| Average mark, from 0 to 3 | from 1.23 to 2.46 | from 1.34 to 2.15 |

The reviewers are AI, like the ones that guided it. The conditions, the votes and what this test does not prove are in [`resultados/a-ciegas/`](../../resultados/a-ciegas/RESULTADO.md) (in Spanish).

### Against sketch-rnn, Google's network

It is the public reference network for finishing drawings (Ha and Eck, 2017). Google published one per thing: the 94 in common add up to 234,492,202 parameters. Ours is a single one for 256 things, with 4,427,020. Both are given the same 752 beginnings by people, the first quarter of the stroke, and are told what it is. How many finished drawings the picture judge recognises, out of every 100, with the 95% margin of the difference:

|  | Ours | sketch-rnn | Difference | Wins |
|---|---|---|---|---|
| A single try | 55.3 | 77.3 | -21.9 (-27.4 to -16.5) | sketch-rnn |
| Choosing out of 48, both | 80.3 | 74.5 | 5.9 (1.3 to 10.5) | ours |
| Ours out of 48, theirs in its best mode: a single try | 80.3 | 77.3 | 3.1 (-1.6 to 7.7) | tie |

And what eight AI reviewers prefer, blind:

|  | Votes for ours | For sketch-rnn | Our share | Wins |
|---|---|---|---|---|
| A single try | 93 | 189 | 33% (23.8 to 42.2) | sketch-rnn |
| Choosing out of 48, both | 369 | 195 | 65.4% (58.7 to 72.2) | ours |
| Ours out of 48, theirs in its best mode | 163 | 119 | 57.8% (48.2 to 66.7) | tie |

Marked from 0 to 3, blind, ours gets 1.40 with one try and 1.98 choosing out of 48; theirs, 1.64 and 1.52; the person who started it, 1.53. Of the marks given to the drawings ours shows, 32% are poor, a 0 or a 1.

Of their 94 networks, 40 are large, with 4.3 million parameters, and 54 small, with 1.1. Where theirs is one of the large ones, with both choosing out of 48, 82.8 of ours and 79.7 of theirs are recognised: 3.1 more, from -3.8 to 9.7, which is already a tie.

Stroke by stroke theirs draw better: each one learned a single thing. Ours wins at choosing, because it learned to give itself marks. The rules were written before measuring, and sketch-rnn's settings were searched in its favour, with the same judge that decides. Everything that may tip the balance one way or the other, and the drawings, in [`resultados/sketch-rnn/`](../../resultados/sketch-rnn/LEEME.md) (in Spanish).

### Where it fails

- With the whole drawing it gets 18 out of 100 wrong.
- What it recognises worst, with the whole drawing: bear (32 out of 100), jumper (33 out of 100), violin (36 out of 100). It mixes them up with things that are drawn almost the same way.

## The hunter

![Games won by number of futures](figures/futuros.svg)

**Does it catch a prey that flees perfectly?** 480 games in 30 worlds it had not seen. The prey runs twice as fast and plays with the exact solution. One-minute limit. Worlds with more than 158 places are left out, one in six of those the generator makes. The seeds were chosen before looking at them. The other comparisons were made afterwards on the same worlds, and none was used to change the network. Seconds are the average over the games it wins.

| Who plays | Wins | Average seconds, when it wins |
|---|---|---|
| The network, imagining 1,200 futures before moving | 479 of 480 | 14.4 |
| No network and no search: a good hand-written rule | 464 of 480 | 17.9 |
| The same network alone, no search: each body chooses on its own | 38 of 480 | 29.7 |
| No network: all three go straight for it | 0 of 480 | does not catch it |

Perfect hunters would take 8.1 seconds on average. When estimating how long is left before the catch it is off by 0.78 seconds on average (1,440 situations). Always answering "8 seconds" would be off by 1.22.

A future is one simulation of the search, as in AlphaZero: it goes a few moves ahead, reaches a new position, and the network says what it expects from it. No rollouts to the end of the game. A turn is 0.2 seconds.

| Futures per move | Wins | Seconds |
|---|---|---|
| 0 | 38 of 480 | 29.7 |
| 10 | 200 of 480 | 27.5 |
| 50 | 384 of 480 | 24.2 |
| 200 | 460 of 480 | 17.8 |
| 1,200 | 479 of 480 | 14.4 |
| 5,000 | 479 of 480 | 13.6 |

### What does the network add, and what does the search add?

|  | Futures | Wins | Seconds |
|---|---|---|---|
| The network and its search | 1,200 | 479 of 480 | 14.4 |
| A good hand-written rule, no search | 0 | 464 of 480 | 17.9 |
| Imagining 1,200 futures with a similar rule | 1,200 | 440 of 480 | 22.7 |
| The network looking a single move ahead: the same terms as the rule | 0 | 447 of 480 | 22.3 |
| The network alone: each body chooses on its own | 0 | 38 of 480 | 29.7 |
| Imagining with the untrained network | 1,200 | 0 of 480 |  |
| Blind search: no network and no rule to evaluate positions | 1,200 | 0 of 480 |  |
| Straight for it | 0 | 0 of 480 |  |

The hand-written rule: each turn, the joint move of the three that leaves the prey the fewest sites and brings them closest, without repeating a situation. It wins more without imagining than imagining. The weight of the one that does not imagine was chosen in other worlds. The one that imagines weighs distances differently: it is the best of three versions tried on these same ones. It is in `decide/entrenamiento/mano.h`, and its games, one by one, in `decide/entrenamiento/medidas/` (`unpaso/` and `mano/`).

### What each part of the hunter contributes

The search needs two things: which moves to look at first (the preferences) and how long is left to catch the prey (the value). Either can come from the network or from the hand-written rule. The same 480 games:

| Preferences | Value | Futures | Wins | Mean seconds, when it wins |
|---|---|---|---|---|
| all equal | the rule, 1 and 1 | 1,200 | 440 of 480 | 22.7 |
| all equal | the rule, 1 and 0.6 | 1,200 | 426 of 480 | 22.5 |
| all equal | the network | 1,200 | 446 of 480 | 23.1 |
| the rule, 1 and 1 | the rule, 1 and 1 | 1,200 | 465 of 480 | 17.5 |
| the rule, 1 and 0.6 | the rule, 1 and 0.6 | 1,200 | 462 of 480 | 18 |
| the network | the rule, 1 and 1 | 1,200 | 470 of 480 | 15.8 |
| the network | the rule, 1 and 0.6 | 1,200 | 474 of 480 | 15.9 |
| the rule, 1 and 1 | the network | 1,200 | 476 of 480 | 15.4 |
| the rule, 1 and 0.6 | the network | 1,200 | 478 of 480 | 16.3 |
| the network | the network | 1,200 | 479 of 480 | 14.4 |
| none: compares every joint move in one go | the rule, 1 and 0.6 | 0 | 464 of 480 | 17.9 |
| none: compares every joint move in one go | the network | 0 | 447 of 480 | 22.3 |

The two numbers of the rule are the weight of each thing it adds up: how many sites the prey reaches before anyone else, and how far away the three are. Those of the one that guides itself were chosen in other worlds, 1 and 0.6: that is why we quote the one with 462.

Without preferences neither of the two gets there. With them, it is enough for the network to supply one of the two parts to come very close to the whole network, and the difference is a few games: there is no telling which counts for more. Imagining does not help the rule, not even when the rule itself guides the search. The games, one by one, in [`resultados/rivales/`](../../resultados/rivales/LEEME.md).

| No search, looking at how the prey will answer | In the exam | Seconds | In 30 other worlds |
|---|---|---|---|
| it does not look | 464 of 480 | 17.9 | 433 of 480 |
| it looks, weight 0.3 | 465 of 480 | 15.5 | 451 of 480 |
| it looks, weight 0.6 | 474 of 480 | 15.4 | 448 of 480 |
| it looks, weight 1 | 476 of 480 | 15.4 | 464 of 480 |

It is a rule written later, for the large world. The weight is what being close counts for against ground. It already carried the 0.3; the other two were tried on the exam itself, so 476 is the best of three. In those 30 other worlds the network wins 477.

To know whether it plays well, the whole game was solved in every world of the exam: 138 million situations on average. With three bodies played well the prey always falls. With two, in 29 of the 30 worlds it escapes from more than 91% of the positions if it moves first. In 1, two are enough.

### What happens when each decision is removed

| Decision | With | Without | Unit | Cases |
|---|---|---|---|---|
| Before each move it imagines 1,200 futures with its own network and chooses from what it sees. | 479 | 38 | games won out of 480 | 480 |
| Being handed, already computed, the ground the prey has left before it is cut off. | 479 | 409 | games won out of 480 | 480 |
| A rule given by hand: repeating a situation counts as never catching it. | 479 | 396 | games won out of 480 | 480 |

*Before every move it imagines 1,200 futures with its own network and chooses from what it sees.* With no search, each body chooses on its own. Looking a single move ahead, all three at once, the same network wins 447.

*Being handed, already computed, the ground the prey has left before it is cut off.* These are seven networks trained from scratch. With the fact, 479, 473, 480 and 480; without it, 409, 415 and 398. There was an earlier one, without it, that won 266: it had been trained less and does not count.

### Where it fails

- 1 out of 480 games got away: a minute circling the prey without closing in.
- It catches the prey, but not by the shortest path: it takes 14.4 seconds on average and 8.1 would be enough.
- It thinks it plays better than it does: before starting it estimates 8.7 seconds, and it takes 14.4. In 92% of the games it guesses too low.
- When estimating how long is left if both played perfectly it is off by 0.8 seconds on average. Always answering 8 would be off by 1.2: it is right, but not by much.
- Training the whole network further made it worse: from 471 games won out of 480 to 344 and 426, the two attempts that were measured on the full exam. It got out of there by freezing what it already knew how to see and tuning only how it chooses and how it works out the time: over the 470 games both of them win, it takes 14.2 seconds instead of 17.7.
- In the large world of the film, the start is chosen so that the hunt fits in the scene.
- It has not been measured against people.
- The figures come from the measuring program. As it runs on the page, with numbers rounded to 16 bits, it wins 476 of 480.
- The result moves by a few games depending on how the processor rounds: 479 here, 474 when compiled another way.
- In the animation, the start is chosen so that the hunt is short, and it begins to search when it works out that little is left. Not in the exam: there the three start at random and the prey where it lasts longest.
- The prey that flees on its own in the animation is moved by the same network and search. The perfect prey is only in the exam.
- It only knows this game, in worlds of this size.
- The training games cannot be repeated exactly: the clock was used as the seed.

### In a world we cannot solve

This is another network, trained from scratch for this: six hunters against a prey three times as fast, in worlds of 30 by 18 squares. Storing the answer to every position, as in the exam above, would take thousands of trillions of them. There is no perfect prey here: the same network moves it, imagining 400 futures. There are 240 games in 60 new worlds, with the same starts for everyone and a two-minute limit. The criterion was written beforehand and the exam was run once. Repeated later on another machine, the 480 games of the network and of the best rule last the same turns.

| Who hunts | Within two minutes | Within one | Average seconds, when it catches it |
|---|---|---|---|
| The network, imagining 1,200 futures | 211 of 240 | 174 | 44 |
| Our best hand-written rule: it looks at how the prey will answer | 143 of 240 | 89 | 55 |
| The earlier rule, which does not | 99 of 240 | 53 | 59 |
| The earlier rule, imagining 1,200 futures | 41 of 240 | 20 | 61 |
| The network, looking a single step ahead | 36 of 240 | 10 | 78 |
| The network, without imagining | 1 of 240 | 1 | 42 |

Start by start, in 78 only the network catches it and in 10, only the rule; in 133, both, and in 19, neither. If an earlier network moves the prey, the network catches 235 and the rule, 174. If a program that searches without a network moves it, 240 and 240.

| Squares in the world | The network | The best rule |
|---|---|---|
| 26 by 16 | 32 of 32 | 28 of 32 |
| 30 by 18 | 211 of 240 | 143 of 240 |
| 34 by 20 | 17 of 32 | 8 of 32 |
| 42 by 26 | 1 of 32 | 5 of 32 |

The larger the world, the more often it escapes, and in the largest one the network no longer beats the rule. Without imagining it catches almost none. The network has been trained only once, and we do not know how many of the ones that escape could have been caught. The programs, the games one by one and what was tried before, in [`decide/entrenamiento/grande/`](../../decide/entrenamiento/grande/LEEME.md).

## Second measurement

Done separately from the ones above, on another machine and with the engines rebuilt from source. It does not replace them: it says whether they hold.

Done on 23 December 2026, from 18:25 to 20:40 (UTC), on four Xeon cores at 2.8 GHz, with no graphics card. The data, in [`resultados/segunda-medida.json`](../../resultados/segunda-medida.json).

- Three of the page's five engines (the walking herd's, the drawer's and the hunter's small-world one), rebuilt from source, come out identical byte for byte.
- The hunter, 30 new worlds (seed 2026, never used before), 1,200 futures: it wins 477 of 480, in 15.9 s on average (minimum possible, 8.4). Going straight for the prey, with no network, wins 1. Every game, in `resultados/semilla-2026/`.
- The hunter, how many futures it imagines before moving. 10 new worlds (seed 2026), 16 games in each: with 1, 10, 40, 200 and 600 futures it wins 9, 60, 116, 149 and 158 of 160.
- The hunter, without the rule against repeating a situation: 125 of 160 instead of 149. 200 futures, the same 10 worlds and the same perfect prey with and without the rule.
- The walker, 192 bodies per case, with the engine rebuilt from source: the whole exam file comes out identical byte for byte.
- The drawer. With the current network and from this repository, on 24 December: the exam of 25,600 drawings gives all four files identical byte for byte, and the two networks of the blind test draw the same 256 endings again, point by point. With its memory it makes 118.5 drawings per second here, and without it, 3.2. For the first network, the exam of 5,120 was repeated from Google's data downloaded again, and so was the one of 25,600: identical too.

## Trained again from scratch

With the recipes in this repository. Other networks come out, with other numbers, and they are examined on the same cases as the ones on the page.

### The hunter, with and without being told the ground

The recipe of the page, in full, being handed or not the ground the prey has left, already computed. The ones that are not are still told who gets to each place first. They imagine 1,200 futures, in the same 480 games.

| Network | Is it given the ground? | Practice games | Wins | Seconds | Wins with no search |
|---|---|---|---|---|---|
| The one on the page | yes | 41,422 | 479 | 14.4 | 38 |
| Repeated | yes | 28,552 | 473 | 12.9 | 38 |
| Repeated | yes | 40,643 | 480 | 12.7 | 67 |
| Repeated | yes | 51,795 | 480 | 11.9 | 106 |
| Repeated | no | 37,274 | 409 | 22.5 | 14 |
| Repeated | no | 38,951 | 415 | 21.4 | 14 |
| Repeated | no | 50,569 | 398 | 23 | 15 |

With the fact they win between 473 and 480; without it, between 398 and 415. The one with 37,274 games took almost the same number of steps per phase as the one on the page. The other five repeats are cut by the clock, so some practise more games than others. That is not what separates the two groups: 50,569 practice games without the fact give less than 28,552 with it. The first time we measured 266 and it did not count, because that network had trained less (see [What went wrong](WHAT-WENT-WRONG.md#the-clock-fooled-a-comparison)). The games and the weights are in `resultados/desde-cero/` and `decide/entrenamiento/medidas/sinterreno-igual/`.

### The walker

Three more times, from scratch, with the same commands and, from the second one on, another seed. The seeds are in [`resultados/desde-cero/`](../../resultados/desde-cero/LEEME.md). In metres per second and, in brackets, how many out of 192 almost stop.

| Case | The one on the page | Repeat 1 | Repeat 2 | Repeat 3 |
|---|---|---|---|---|
| 5 legs | 0.9 (0) | 0.68 (0) | 0.75 (0) | 0.69 (0) |
| One leg just lost | 0.76 (0) | 0.61 (6) | 0.39 (31) | 0.46 (21) |
| Two just lost | 0.43 (61) | 0.45 (60) | 0.25 (82) | 0.22 (99) |
| Born with 4 legs | 0.78 (0) | 0.62 (0) | 0.51 (4) | 0.57 (3) |
| Born with 3 legs | 0.62 (2) | 0.49 (30) | 0.37 (21) | 0.26 (80) |
| Hills | 0.29 (64) | 0.19 (98) | 0.21 (96) | 0.23 (95) |
| Steps | 0.28 (77) | 0.18 (125) | 0.23 (92) | 0.22 (106) |
| Ice | 1.1 (0) | 0.72 (0) | 0.87 (0) | 0.87 (0) |
| Moon gravity | 0.85 (0) | 0.87 (0) | 1.03 (1) | 0.85 (0) |
| Starts tipped over | 0.88 (3) | 0.67 (1) | 0.67 (18) | 0.62 (16) |
| No messages between parts | -0.01 (192) | 0 (192) | 0 (192) | 0 (192) |
| 5 legs, no action noise | 0.7 (1) | 0.27 (71) | 0.59 (24) | 0.31 (87) |
| 5 legs, at the end of the first phase | 0.97 (0) | 0.74 (0) | 0.84 (0) | 0.72 (0) |

With the action noise they finished practising with, they all walk, and they all stop if their messages are cut. But they do not all go equally fast: the one on the page, at 0.9, and the repeats, at 0.68, 0.75 and 0.69. The gap was already there at the end of the first phase. With no action noise the repeats cope much worse: 71, 24 and 87 bodies out of 192 almost stop, and in the one on the page, 1. What does come out every time is getting up: see [Who gets up if it starts tipped over](#who-gets-up-if-it-starts-tipped-over). With reversed knees and 41 million more decisions, the one on the page goes at 0.77 and the repeat that also practised, at 0.72. The weights and the 192 bodies of each case are in `resultados/desde-cero/`.

### The writer

Two more times, from scratch, with the same commands and other seeds. The exam is the same: 2,304 wounds. As a percentage of match with the right shape.

| Moment | The one on the page | Repeat 1 | Repeat 2 |
|---|---|---|---|
| Just grown | 91.4 | 89.7 | 89.3 |
| Just wounded | 60 | 58.7 | 58.7 |
| 100 steps later | 78.6 | 77 | 76.6 |
| 1,900 steps later | 62.5 | 70.2 | 71.3 |
| Step 2,000, never touched | 72.7 | 80.1 | 83.5 |
| Recognised, 1,900 steps later | of 2,304 | 2,038 of 2,304 | 2,028 of 2,304 |
| Reach 0.90, just grown | 1,601 | 1,196 | 1,148 |
| Reach 0.90, 100 steps later | 714 | 432 | 406 |
| Reach 0.90, 1,900 steps later | 67 | 88 | 128 |

After 100 steps the repeats heal about as well on average, but noticeably fewer reach 0.90. At the end it is the other way round: they hold up better than the one on the page. The weights and the wounds, one by one, are in `resultados/desde-cero/`.
