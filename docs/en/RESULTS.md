# Results

<!-- Written by herramientas/ingles.mjs from the Spanish version. Do not edit by hand. -->

Four small networks, each against the best we could do without it, or without one of its parts.

|  | What it does | Does it work? | Does it beat its rival? |
|---|---|---|---|
| Writer | Grows a letter and heals it | It heals in part | It is only compared with itself, minus some part |
| Walker | Moves a body made of parts | On flat ground, yes. On hills, one in three almost stops | No: two hand-written gaits walk faster. On broken ground and on three legs, yes |
| Drawer | Finishes what you start | Yes | Google's network, if both choose out of 48. With a single try, a tie |
| Hunter | Surrounds a faster prey with three bodies | Yes | A good hand-written rule, yes. With a smarter one it ties. Another network, in a larger world, wins, and in the largest it loses |

"Tie": the difference may be chance, by the sign test or, for the drawer, by the 95% margin.

## The writer

| What was measured | Cases | Result | Compared with | Wins |
|---|---|---|---|---|
| Match with its letter, 100 steps after a wound | 2,304 | 80% | just wounded, 60%; if it only practised growing, 55% | the network |
| The same, 1,900 steps later | 2,304 | 80% | without the sleep rule, 65% | the rule, written by hand |
| Letters that end at 90% or more | 2,304 | 725 | before the wound, 1,502 | neither: it only heals in part |

What makes the letter last is a rule, not the network. It has not been measured against other people's networks. [Everything measured](results/the-writer.md).

## The walker

| What was measured | Cases | Result | Compared with | Wins |
|---|---|---|---|---|
| Speed, when asked for 1 m/s | 192 | 0.90 m/s | two gaits taking turns, 0.95 m/s | the gaits |
| Getting up and walking, if it starts tipped over | 192 | 184 | the two gaits, 187 | tie |
| Putting itself back together, taken fully apart | 100 | 100, in 6.7 s | a formula, 100, in 9.6 s | the network, for speed |
| Walking in other bodies, drawn at random | 192 | 167 | the gaits, 183 | the gaits |
| Making it across broken ground on three legs | 384 | 349 | another formula, 95 | the network |
| A harder ground, with all its legs | 192 | 11 | the same one, 24 | the formula; by the rule written beforehand, a tie |

Walking does not need a network. Born with three legs, the network walks 52 of 192. The one for broken ground is another version, and that is the ground where they are furthest apart: in the test written beforehand, 197 and 131 of 384, and with its three legs on one side, a tie. It is all simulated. [Everything measured](results/the-walker.md).

## The drawer

| What was measured | Cases | Result | Compared with | Wins |
|---|---|---|---|---|
| Guessing what it is, from half a drawing | 5,120 | 55% | looking up the closest one, 29.2% | the network |
| Finished drawings that are recognised, both choosing out of 48 | 376 | 84.6% | sketch-rnn, 70.5% | ours |
| The same, against a single try of theirs, its best mode | 376 | 84.6% | sketch-rnn, 74.2% | ours |
| The same, if ours chooses for both | 752 | 83.9% | sketch-rnn, 82.4% | tie |
| The same, with one try each | 752 | 79.1% | sketch-rnn, 75.3% | tie |

Against sketch-rnn, it is the 94 things both have. AI reviewers say, blind, what they see. It wins by choosing better: in how often the drawings are recognised, according to them, no difference shows. Of the variety it lost practising for a reward it has recovered almost two thirds, with one try. No person has voted. [Everything measured](results/the-drawer.md).

## The hunter

| What was measured | Cases | Result | Compared with | Wins |
|---|---|---|---|---|
| Catching a perfect prey, twice as fast | 480 | 479 | a good hand-written rule, 464 | the network |
| The same, against another, smarter rule | 480 | 479 | that one, 476 | tie |
| The same two, in 30 other worlds | 480 | 477 | the smarter one, 464 | the network |
| The network, looking a single step ahead | 480 | 447 | the first rule, which looks just as far, 464 | the rule |
| Another network, in a world we cannot solve | 240 | 211 | our best rule, 173 | the network |
| There, against a prey trained to escape | 240 | 177 | the rule, against its own, 132 | the network |
| The usual prey, in an even larger one | 32 | 1 | the same rule, 9 | the rule |

The network is not enough on its own: it needs to imagine 1,200 futures per move (on the page, with rounded numbers, it wins 476); if each body chooses without looking even one step ahead, it wins 38. It is given, already worked out, the ground left to the prey; without that figure it wins between 398 and 415, fewer than the rule. Against the same prey, the one that practised with the network, the two tie. It has not played against people. [Everything measured](results/the-hunter.md).

## Repeated

**Trained again from scratch.** The hunter wins 473, 480 and 480 out of 480. The walker always comes out worse, at 0.68, 0.75 and 0.69 m/s: the one on the page is the best of four. The writer, up to step 30,000, heals about as well on average, but 100 steps after the wound fewer letters reach 90%: 432 and 406; ours, at that step, 714. The drawer, the one for broken ground and the larger world's network have not been repeated.

**Examined on another machine.** The hunter wins 477 in new worlds; the walker comes out identical; the drawer gives the same figures. [Everything repeated](results/repeated.md).
