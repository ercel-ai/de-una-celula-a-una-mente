# Results

<!-- Written by herramientas/ingles.mjs from the Spanish version. Do not edit by hand. -->

Four small networks, each against the best we could do without it, or without one of its parts. The figures come from the saved measurements; everything else is in the annexes.

|  | What it does | Does it work? | Does it beat its rival? |
|---|---|---|---|
| Writer | Grows a letter and heals it | It heals in part | It is only compared with itself, minus some part |
| Walker | Moves a body made of parts | On flat ground, yes. On hills one in three almost stops; on steps, two in five | No: two hand-written gaits walk faster |
| Drawer | Finishes what you start | Yes | Google's network, if both choose out of 48. With a single try, a tie |
| Hunter | Surrounds a faster prey with three bodies | Yes | A good hand-written rule, yes. With a smarter one it ties in the exam and wins in other worlds. Another network, in a larger world, wins; if the world grows a little more it ties, and in the largest it loses |

"Tie" means the difference could be chance: by the sign test or, for the drawer, by the 95% margin.

## The writer

| What was measured | Cases | Result | Compared with | Wins |
|---|---|---|---|---|
| Match with its letter, 100 steps after a wound | 2,304 | 80% | just wounded, 60%; if it only practised growing, 55% | the network |
| The same, 1,900 steps later | 2,304 | 80% | without the sleep rule, 65% | the rule, written by hand |
| Letters that end at 90% or more | 2,304 | 725 | before the wound, 1,502 | neither: it only heals in part |

What makes the letter last is a rule that puts the cells to sleep, not the network. It has not been measured against other people's networks. [Every measurement](results/the-writer.md).

## The walker

| What was measured | Cases | Result | Compared with | Wins |
|---|---|---|---|---|
| Speed, when asked for 1 m/s | 192 | 0.90 m/s | two gaits taking turns, 0.95 m/s | the gaits |
| Getting up and walking, if it starts tipped over | 192 | 184 | the two gaits, 187 | tie |
| Putting itself back together, taken fully apart | 100 | 100, in 6.7 s | a formula, 100, in 9.6 s | the network, for speed |
| Walking in other bodies, drawn at random | 192 | 167 | the gaits, 183 | the gaits |

This does not show that a network is needed for it. Here the gaits carry the same action noise as the network, but they have a shared clock and more clues. With only three legs, which it did practise, the network walks 52 times out of 192. This is simulated physics, not a robot. [Every measurement](results/the-walker.md).

## The drawer

| What was measured | Cases | Result | Compared with | Wins |
|---|---|---|---|---|
| Guessing what it is, from half a drawing | 5,120 | 55.1% | searching for the closest match among a million, 29.2% | the network |
| Finished drawings that are recognised, both choosing out of 48 | 376 | 81.6% | sketch-rnn, 70.7% | ours |
| The same, with one try each | 752 | 77% | sketch-rnn, 75.1% | tie |
| The same, with one try, according to the picture judge | 752 | 84.2% | sketch-rnn, 76.5% | ours |
| Practising for a reward: with one try, according to the picture judge | 1,024 | 86.5% | before practising, 64.6% | the current one |

In the second and third rows, AI reviewers say what they see without knowing whose it is. The picture judge is another network of ours, right on 79.8% of the drawings by people; with one try it says ours is better, but it scores it higher than the reviewers do, and we stay with the tie. Practising for a reward cost it variety: the endings of one beginning look more alike. From half a drawing, it is right on only 19.8% of the ones Google's game discarded. No person has voted. [Every measurement](results/the-drawer.md).

## The hunter

| What was measured | Cases | Result | Compared with | Wins |
|---|---|---|---|---|
| Catching a perfect prey, twice as fast | 480 | 479 | a good hand-written rule, 464 | the network |
| The same, against another, smarter rule | 480 | 479 | that one, 476 | tie |
| The same two, in 30 other worlds | 480 | 477 | the smarter one, 464 | the network |
| The network, looking a single step ahead | 480 | 447 | the first rule, which looks just as far, 464 | the rule |
| Another network, in a world we cannot solve | 240 | 211 | our best rule, 173 | the network |
| The same, in an even larger one | 32 | 1 | the same rule, 9 | the rule |

The network is not enough on its own: it needs to imagine 1,200 futures per move (on the page, with rounded numbers, it wins 476), and if each body chooses on its own, without looking a step ahead, it wins 38. It is also handed, already computed, the ground the prey has left. Without that input it wins between 398 and 415, fewer than the rule. It has not played against people. [Every measurement](results/the-hunter.md).

## Repeated

**Trained again from scratch.** The hunter wins 473, 480 and 480 out of 480. The walker always comes out worse, at 0.68, 0.75 and 0.69 m/s: the one on the page is the best of four. The writer, repeated up to step 30,000, heals about as well on average, but 100 steps after the wound fewer letters reach 90%: 432 and 406, against 714 for ours at that step. The drawer and the larger world's network have not been repeated.

**Examined on another machine.** The hunter wins 477 in new worlds; the walker comes out identical; the drawer gives the same figures. [Everything repeated](results/repeated.md).
