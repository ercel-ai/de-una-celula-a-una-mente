# Results

<!-- Written by herramientas/ingles.mjs from the Spanish version. Do not edit by hand. -->

Four small networks, each measured against the best we could do without it, or without one of its parts. All the tables, the conditions and the failures are in the appendices.

|  | What it does | Does it work? | Does it beat its rival? |
|---|---|---|---|
| Writer | Grows a letter and rebuilds it when broken | It heals in part | It is only compared with itself, minus one of its parts |
| Walker | Moves a body made of parts | On the flat, yes. On hills one in three almost stands still | No: two hand-written gaits walk faster |
| Drawer | Finishes what you start drawing | Yes | Google's network, if both choose among 48. Against its best mode, a tie. With a single attempt, it loses |
| Hunter | Surrounds a faster prey with three bodies | Yes | A good hand-written rule, yes. With a smarter one it ties in the exam and wins in other worlds. Another network, in a larger world, wins by a wide margin, and in a larger one still it loses |

"Tie" means that the difference may be chance: by the sign test, or by the 95 % margin for the drawer, one like it comes up more than once in twenty.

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
| Speed, when asked for 1 m/s | 192 | 0.90 m/s | two gaits taking turns, 0.95 m/s | the gaits |
| Getting up and walking, if it starts tipped over | 192 | 184 | the two gaits, 187 | tie |
| Going up and down hills | 192 | 0.29 m/s, and 64 almost stand still | the two gaits, 0.30 m/s and 80 | tie |
| Putting itself back together, taken fully apart | 100 | 100, in 6.7 s | a formula, 100, in 9.6 s | the network, for speed |
| Walking in other bodies, drawn at random | 192 | 167 | the gaits, 183 | the gaits |

This does not show that a network is needed for it. Here the gaits carry the same action noise as the network, but they have a shared clock and more clues. With only three legs, which it did practise, the network walks 52 times out of 192. And this is simulated physics, not a robot. [Every measurement](results/the-walker.md).

## The drawer

| What was measured | Cases | Result | Compared with | Wins |
|---|---|---|---|---|
| Guessing what it is, from half a drawing | 5,120 | 54.9% | a simple search for the most similar one among a million, 29.2 % | the network |
| Finished drawings that are recognised, both choosing out of 48 | 752 | 80.3% | sketch-rnn, 74.5% | ours |
| The same, with one try each | 752 | 55.3% | sketch-rnn, 77.3% | sketch-rnn |
| Our 48 against their single try | 752 | 80.3% | sketch-rnn, 77.3% | tie |
| Our 48 against Google's 48, with ours always choosing | 752 | 80.3% | sketch-rnn, 90.2% | sketch-rnn |
| Drawing better than our first network, in a blind test | 128 pairs, from 32 beginnings | 359 of 384 votes | the first one, 25 | the current one, according to other AIs |

They are recognised by another network of ours, which only sees the picture of the finished drawing and gets 79.8% of people's drawings right. Of Google's 94 networks, 54 are of the small kind: against the large ones, with both choosing out of 48, it is a tie. And the drawings to be guessed are ones that Google's game recognised: on the ones it rejected, halfway through it gets 20% right.

It does not show that people like it more: the blind votes come from other AIs. Stroke by stroke Google's networks, one for each thing, draw better; ours wins by knowing how to choose. [Everything measured](results/the-drawer.md).

## The hunter

| What was measured | Cases | Result | Compared with | Wins |
|---|---|---|---|---|
| Catching a perfect prey, twice as fast | 480 | 479 | a good hand-written rule, 464 | the network |
| The same, against another, smarter rule | 480 | 479 | that one, 476 | tie |
| The same two, in 30 other worlds | 480 | 477 | the smarter one, 464 | the network |
| The network looking a single step ahead, imagining no futures | 480 | 447 | the first rule, which also looks one ahead, 464 | the rule |
| Another network, in a larger world we cannot solve | 240 | 211 | our best rule, 173 | the network |
| The same, in an even larger one | 32 | 1 | the same rule, 9 | the rule |

This does not show that the network is enough on its own: it needs to imagine 1,200 futures per move (rounded for the page it wins 476), and if each body chooses on its own, without looking even one step ahead, it wins 38. It is also handed, already computed, the ground the prey has left. Without that input it wins between 398 and 415, fewer than the rule. It has not played against people. [Every measurement](results/the-hunter.md).

## Repeated

**Trained again from scratch.** The hunter comes out almost the same: it wins 473, 480 and 480 out of 480. The walker always comes out worse, at 0.68, 0.75 and 0.69 m/s: the one on the page is the best of four. The writer, repeated only in part, heals about as well on average, but 100 steps later it leaves fewer letters in good shape: 432 and 406, and ours, 714. The drawer and the network for the larger world have not been repeated.

**Second measurement.** On another machine and with the engines rebuilt, the hunter wins 477 of 480 in new worlds, and the exams of the walker and the drawer come out identical, byte for byte. The writer was not included. [Everything repeated](results/repeated.md).

The figures come from the `datos.js` files, the same ones the page shows, and from the measurements kept next to each program.
