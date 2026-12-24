# Results

<!-- Written by herramientas/ingles.mjs from the Spanish version. Do not edit by hand. -->

Four small networks, each measured against the best we could do without it, or without one of its parts. All the tables, the conditions and the failures are in the appendices.

|  | What it does | Does it work? | Does it beat its rival? |
|---|---|---|---|
| Writer | Grows a letter and rebuilds it when broken | It heals in part | It is only compared with itself, minus one of its parts |
| Walker | Moves a body made of parts | Yes | No: two hand-written gaits walk faster |
| Drawer | Finishes what you start drawing | Yes | Google's network, yes, if both choose out of 48. With a single try, no |
| Hunter | Surrounds a faster prey with three bodies | Yes | A hand-written rule, yes, narrowly. Another network, in a larger world, by far |

## The writer

| What was measured | Cases | Result | Compared with | Wins |
|---|---|---|---|---|
| Match with its letter, 100 steps after a wound | 2,304 | 80% | just wounded, 60%; if it only practised growing, 55% | the network |
| The same, 1,900 steps later | 2,304 | 80% | without the sleep rule, 65% | the rule, written by hand |
| Letters that end at 90% or more | 2,304 | 746 | before the wound, 1,503 | neither: it only heals in part |

It does not show that the network learned to last: a rule that puts the cells to sleep does that. Nor has it been measured against other people's networks. [Everything measured](results/the-writer.md).

## The walker

| What was measured | Cases | Result | Compared with | Wins |
|---|---|---|---|---|
| Speed, when asked for 1 m/s | 192 | 0.9 m/s | two gaits taking turns, 0.95 m/s | the gaits |
| Getting up and walking, if it starts tipped over | 192 | 184 | the two gaits, 187 | the gaits |
| Putting itself back together, taken fully apart | 100 | 100, in 6.7 s | a formula, 100, in 9.6 s | the network, for speed |
| Walking in other bodies, drawn at random | 192 | 167 | the gaits, 183 | the gaits |

It does not show that this needs a network. Here the gaits carry the same action noise as the network, but they have a shared clock and are told more. And this is simulated physics, not a robot. [Everything measured](results/the-walker.md).

## The drawer

| What was measured | Cases | Result | Compared with | Wins |
|---|---|---|---|---|
| Guessing what it is, from half a drawing | 5,120 | 54.9% | searching a million drawings for the closest one, 29.2% | the network |
| Finished drawings that are recognised, both choosing out of 48 | 752 | 80.3% | sketch-rnn, 74.5% | ours |
| The same, with one try each | 752 | 55.3% | sketch-rnn, 77.3% | sketch-rnn |
| Our 48 against their single try | 752 | 80.3% | sketch-rnn, 77.3% | tie |
| Our 48 against Google's 48, with ours always choosing | 752 | 80.3% | sketch-rnn, 90.2% | sketch-rnn |
| Drawing better than our first network, in a blind test | 384 | 359 votes | the first one, 25 | the current one, according to other AIs |

It does not show that people like it more: the blind votes come from other AIs. Stroke by stroke Google's networks, one for each thing, draw better; ours wins by knowing how to choose. [Everything measured](results/the-drawer.md).

## The hunter

| What was measured | Cases | Result | Compared with | Wins |
|---|---|---|---|---|
| Catching a perfect prey, twice as fast | 480 | 479 | a hand-written rule, 464; a smarter one, 476 | the network, narrowly |
| The same, with no search: looking a single step ahead | 480 | 447 | the first rule, which also looks one ahead, 464 | the rule |
| Another network, in a larger world we cannot solve | 240 | 211 | our best rule, 173 | the network |
| The same, in an even larger one | 32 | 1 | the same rule, 9 | neither: almost all escape |

It does not show that the network is enough on its own: it needs to imagine 1,200 futures per move, and it is handed, already computed, the ground the prey has left. Without that fact it wins between 398 and 415, fewer than the rule. It has not played against people. [Everything measured](results/the-hunter.md).

## Repeated

**Trained again from scratch.** The hunter comes out almost the same: it wins 473, 480 and 480 of 480. The walker always comes out worse, at 0.68, 0.75 and 0.69 m/s: the one on the page is the best of four. The writer, repeated only in part, heals about as well, and the drawer has not been repeated.

**Second measurement.** On another machine and with the engines rebuilt, the hunter wins 477 of 480 in new worlds, and the exams of the walker and the drawer come out identical, byte for byte. The writer was not included. [Everything repeated](results/repeated.md).

The figures come from the `datos.js` files, the same ones the page shows, and from the measurements kept next to each program.
