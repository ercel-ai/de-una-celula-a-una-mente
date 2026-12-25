# The hunter, measured in full

<!-- Written by herramientas/ingles.mjs from the Spanish version. Do not edit by hand. -->

Against a perfect prey, twice as fast, it wins 479 of 480. A good hand-written rule comes close, with 464, and a smarter one, with 476; without imagining futures before it moves, the network falls below both. Another network, in a larger world we cannot solve, has a wider lead: 211 of 240, against 173 for our best rule. Against a prey trained only to escape from it, it drops to 177, and there it ties with that rule, 157.

- [The exam](#the-exam)
- [How many futures it imagines](#how-many-futures-it-imagines)
- [What does the network add, and what does the search add?](#what-does-the-network-add-and-what-does-the-search-add)
- [What each part of the hunter contributes](#what-each-part-of-the-hunter-contributes)
- [Against a rule that looks at what the prey will answer](#against-a-rule-that-looks-at-what-the-prey-will-answer)
- [The game, solved in full](#the-game-solved-in-full)
- [What happens when each decision is removed](#what-happens-when-each-decision-is-removed)
- [How often the ring is right](#how-often-the-ring-is-right)
- [In a world we cannot solve](#in-a-world-we-cannot-solve)
  - [Against a prey that only practised escaping](#against-a-prey-that-only-practised-escaping)
- [Where it fails](#where-it-fails)

All four, in short, in [Results](../RESULTS.md).

![Games won by number of futures](../figures/futuros.svg)

## The exam

**Does it catch a prey that flees perfectly?**

- 480 games in 30 worlds it had not seen. The prey runs twice as fast and plays with the exact solution. One-minute limit.
- Worlds with more than 158 places are left out, one in six of those the generator makes. The seeds were chosen before looking at them.
- The other comparisons were made afterwards on the same worlds, and none was used to change the network.
- Seconds are the average over the games it wins.

| Who plays | Wins | Average seconds, when it wins |
|---|---|---|
| The network, imagining 1,200 futures before moving | 479 of 480 | 14.4 |
| No network and no search: a good hand-written rule | 464 of 480 | 17.9 |
| The same network alone, no search: each body chooses on its own | 38 of 480 | 29.7 |
| No network: all three go straight for it | 0 of 480 | does not catch it |

- Perfect hunters would take 8.1 seconds on average.
- When estimating how long is left before the catch it is off by 0.78 seconds on average (1,440 situations). Always answering "8 seconds" would be off by 1.22.

## How many futures it imagines

A future is one simulation of the search, as in AlphaZero: it goes a few moves ahead, reaches a new position, and the network says what it expects from it. No rollouts to the end of the game. A turn is 0.2 seconds.

| Futures per move | Wins | Seconds |
|---|---|---|
| 0 | 38 of 480 | 29.7 |
| 10 | 200 of 480 | 27.5 |
| 50 | 384 of 480 | 24.2 |
| 200 | 460 of 480 | 17.8 |
| 1,200 | 479 of 480 | 14.4 |
| 5,000 | 479 of 480 | 13.6 |

## What does the network add, and what does the search add?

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

- The hand-written rule: each turn, the joint move of the three that leaves the prey the fewest sites and brings them closest, without repeating a situation.
- It wins more without imagining than imagining.
- The weight of the one that does not imagine was chosen in other worlds. The one that imagines weighs distances differently: it is the best of three versions tried on these same ones.

The rule is in `decide/entrenamiento/mano.h`, and its games, one by one, in `decide/entrenamiento/medidas/` (`unpaso/` and `mano/`).

## What each part of the hunter contributes

The search needs two things: which moves to look at first (the preferences) and how long is left to catch the prey (the value). Either can come from the network or from the hand-written rule. The same 480 games:

| Preferences | Value | Futures | Wins | Mean seconds, when it wins |
|---|---|---|---|---|
| all equal | the rule, 1 and 1 | 1,200 | 440 of 480 | 22.7 |
| all equal | the rule, 1 and 0.6 | 1,200 | 426 of 480 | 22.5 |
| all equal | the network | 1,200 | 446 of 480 | 23.1 |
| the rule, 1 and 1 | the rule, 1 and 1 | 1,200 | 465 of 480 | 17.5 |
| the rule, 1 and 0.6 | the rule, 1 and 0.6 | 1,200 | 462 of 480 | 18.0 |
| the network | the rule, 1 and 1 | 1,200 | 470 of 480 | 15.8 |
| the network | the rule, 1 and 0.6 | 1,200 | 474 of 480 | 15.9 |
| the rule, 1 and 1 | the network | 1,200 | 476 of 480 | 15.4 |
| the rule, 1 and 0.6 | the network | 1,200 | 478 of 480 | 16.3 |
| the network | the network | 1,200 | 479 of 480 | 14.4 |
| none: compares every joint move in one go | the rule, 1 and 0.6 | 0 | 464 of 480 | 17.9 |
| none: compares every joint move in one go | the network | 0 | 447 of 480 | 22.3 |

- The two numbers of the rule are the weight of each thing it adds up: how many sites the prey reaches before anyone else, and how far away the three are. Those of the one that guides itself were chosen in other worlds, 1 and 0.6: that is why we quote the one with 462.
- Without preferences neither of the two gets there. With them, it is enough for the network to supply one of the two parts to come very close to the whole network, and the difference is a few games: there is no telling which counts for more.
- Imagining does not help the rule, not even when the rule itself guides the search.

The games, one by one, in [`resultados/rivales/`](../../../resultados/rivales/LEEME.md).

## Against a rule that looks at what the prey will answer

| No search, looking at how the prey will answer | In the exam | Seconds | In 30 other worlds |
|---|---|---|---|
| it does not look | 464 of 480 | 17.9 | 433 of 480 |
| it does, weight 0.3 and 16 moves | 465 of 480 | 15.5 | 451 of 480 |
| it does, weight 0.6 and 16 moves | 474 of 480 | 15.4 | 448 of 480 |
| it does, weight 1 and 16 moves | 476 of 480 | 15.4 | 464 of 480 |
| it does, weight 0.1 and 256 moves | 471 of 480 | 15.0 | 456 of 480 |

This rule was written later, for the large world. The weight is how much being close counts against the ground left, and the moves, how many it compares. In those other 30 worlds the network wins 477.

- The one with weight 0.3 is the setting the rule already had in the large world. The next two were tried in the exam itself.
- It was tuned afterwards in other worlds, with 21 settings and 320 games. The two best ones tie: weight 1 with 16 moves, and weight 0.1 with 256, both with 317. The network, there, wins 319.
- So the one with 476 is the best of the four settings that have been through the exam. Comparing more moves, which improves it a lot in the large world, does not help here.

## The game, solved in full

To know whether it plays well, the whole game was solved in every world of the exam: 138 million situations on average. With three bodies played well the prey always falls. With two, in 29 of the 30 worlds it escapes from more than 91% of the positions if it moves first. In 1, two are enough.

## What happens when each decision is removed

| Decision | What is measured | With | Without | Unit | Cases |
|---|---|---|---|---|---|
| Before each move it imagines 1,200 futures with its own network and chooses from what it sees | games won against the perfect prey | 479 | 38 | games won out of 480 | 480 |
| Being handed, already computed, the ground the prey has left before it is cut off | games won against the perfect prey | 479 | 409 | games won out of 480 | 480 |
| A rule given by hand: repeating a situation counts as never catching it | games won against the perfect prey | 479 | 396 | games won out of 480 | 480 |

*Before each move it imagines 1,200 futures with its own network and chooses from what it sees.* With no search, each body chooses on its own. Looking a single move ahead, all three at once, the same network wins 447.

*Being handed, already computed, the ground the prey has left before it is cut off.*

- These are seven networks trained from scratch. With the fact, 479, 473, 480 and 480; without it, 409, 415 and 398.
- There was an earlier one, without it, that won 266: it had been trained less and does not count.

## How often the ring is right

In the film, a ring marks the spot where most of the futures it imagines end in a catch. It was noted down right before each move of the prey, with the engine on the page at the speed of the film, from the 480 starts of the exam. It is right if the catch happens on that cell or on one next to it. The criterion was written down before measuring, although it was uploaded together with the results.

| Seconds | With that much time really left, it is right | The exact cell | Saying "where it is now" | When the ring says that much is left, it is right |
|---|---|---|---|---|
| 1 | 81% | 24% | 52% | 79% |
| 2 | 69% | 22% | 14% | 58% |
| 3 | 56% | 18% | 6% | 41% |
| 4 | 43% | 14% | 6% | 27% |
| 5 | 36% | 12% | 5% | 23% |
| 6 | 27% | 10% | 2% | 18% |
| 7 | 22% | 7% | 1% | 16% |
| 8 | 19% | 6% | 2% | 16% |

This is against the perfect prey, which at that speed got away in 3 games. "With that much time really left" looks backwards, from the catch. "When the ring says that much is left" is what someone watching sees, who only knows what the ring says: from 3 seconds on, most of the time there is more time left. When it says five, half of the time more than 7.6 are left. That column was added after measuring.

Before measuring we wrote that we would split it into intervals: less than 1 second, from 1 to 2, and so on up to more than 8. The table is something else: what happens at exactly those seconds. By intervals, which were counted afterwards, the ring is right 87, 77, 63, 50, 40, 33, 27, 20 and 13% of the time, and "where it is now", 85, 32, 9, 6, 6, 3, 2, 1 and 1%. In the last two moves of the prey, saying "where it is now" wins: at 0.2 seconds, 100% against 95%; at 0.4, 91% against 85%.

The seconds the ring gives are also off. Two seconds before the catch, nine times out of ten it is wrong by 0.4 at most; five seconds before, by 2.0, and eight seconds before, by 4.0.

From afar it is wrong more often than right, and that is why it is redone at every move. Against the prey of the film, moved by the same network, two seconds before it is right 71% of the time, and when it says two are left, 65%. Programs and games, in [`decide/entrenamiento/anillo/`](../../../decide/entrenamiento/anillo/LEEME.md).

## In a world we cannot solve

- This is another network, trained from scratch for this: six hunters against a prey three times as fast, in worlds of 30 by 18 cells. Storing the answer to every position, as in the exam above, would take thousands of trillions of them.
- There is no perfect prey here: the same network moves it, imagining 400 futures.
- There are 240 games in 60 new worlds, with the same starts for everyone and a two-minute limit.
- The criterion was written beforehand and the exam was run once. Repeated later on another machine, the games of the network and of the two rules that look at how the prey will answer last the same turns.
- The rule was tuned after the exam, because an AI jury saw that we had not treated it the same way as the network. Two searches in other worlds, with 14 settings each, chose the same one: it compares 256 moves, not 16. By the time the second one started we already knew, from the exam itself, that comparing more helped. Four settings have been through the exam, and they catch 143, 141, 165 and 173. We quote the highest, which is the one both searches chose. Comparing even more moves does not help: in the worlds of those searches, with 512 it catches 66 of 96, with 1,024, 67, and with 256, 77.

| Who hunts | Within two minutes | Within one | Average seconds, when it catches it |
|---|---|---|---|
| The network, imagining 1,200 futures | 211 of 240 | 174 | 44 |
| Our best hand-written rule: it looks at how the prey will answer | 173 of 240 | 112 | 51 |
| The same rule, before tuning it | 143 of 240 | 89 | 55 |
| An earlier rule, which does not look at that | 99 of 240 | 53 | 59 |
| The earlier one, imagining 1,200 futures | 41 of 240 | 20 | 61 |
| The network, looking a single step ahead | 36 of 240 | 10 | 78 |
| The network, without imagining | 1 of 240 | 1 | 42 |

| Start by start, who catches it | Games |
|---|---|
| Only the network | 52 |
| Only the rule | 14 |
| Both | 159 |
| Neither | 15 |

| Who moves the prey | The network | The best rule |
|---|---|---|
| The same network, imagining 400 futures | 211 of 240 | 173 of 240 |
| An earlier network | 235 of 240 | 208 of 240 |
| A program that searches without a network | 240 of 240 | 240 of 240 |

| Squares in the world | The network | The best rule |
|---|---|---|
| 26 by 16 | 32 of 32 | 29 of 32 |
| 30 by 18 | 211 of 240 | 173 of 240 |
| 34 by 20 | 17 of 32 | 15 of 32 |
| 42 by 26 | 1 of 32 | 9 of 32 |

The larger the world, the more often the prey escapes it. In the 26 by 16 and 34 by 20 worlds the difference could be chance: it is a tie. In the largest one the rule wins. Without imagining it catches almost none. The network has been trained only once, and we do not know how many of the ones that escape could have been caught. The programs, the games one by one and what was tried before, in [`decide/entrenamiento/grande/`](../../../decide/entrenamiento/grande/LEEME.md).

### Against a prey that only practised escaping

The prey of this world is moved by the same network that hunts, and nobody had really tried to beat it. Three AI judges asked for it. Two preys were trained, each against hunters that do not change: one, against the network; the other, against our best rule. The same recipe for both and the same 240 starts, with the criterion written beforehand.

| Who hunts, in two minutes | The usual prey | The one that practised against the network | The one that practised against the rule |
|---|---|---|---|
| The network | 211 of 240 | 177 of 240 | 210 of 240 |
| The best rule | 173 of 240 | 157 of 240 | 132 of 240 |

Start by start, with the sign test. The criterion says that above p = 0.01 it is a tie:

| Compared | The first catches | The second | Only the first | Only the second | What comes out |
|---|---|---|---|---|---|
| The network against the usual prey, and against its own | 211 | 177 | 40 | 6 | its own escapes more |
| The rule against the usual prey, and against its own | 173 | 132 | 67 | 26 | its own escapes more |
| The network against its own, and the rule against its own | 177 | 132 | 64 | 19 | the network catches more |
| Both against the prey that practised with the network | 177 | 157 | 50 | 30 | tie |
| Both against the prey that practised with the rule | 210 | 132 | 84 | 6 | the network catches more |
| The network against the usual prey, and against the one that practised with the rule | 211 | 210 | 10 | 9 | tie |

- The network loses 34 catches and the rule 41. Each against the prey that studied it, the network is still ahead. But against the one that studied the network, the two tie.
- They are not perfect preys. It is one training of each, an hour and a half long, and with more practice they might escape more. They start from the weights of the usual prey, which grew up playing against this same network.
- A first attempt, with another recipe, was learning nothing after 20 minutes and was thrown away.
- The network has not practised again against the new prey: we do not know whether it would learn to catch it.
- The idea is not ours: training a rival against a network that does not change is from [Gleave et al. (2020)](https://arxiv.org/abs/1905.10615), and against Go programs, from [Wang, Gleave et al. (2023)](https://arxiv.org/abs/2211.00241).

The programs, the criterion and the games, in [`decide/entrenamiento/grande/presa/`](../../../decide/entrenamiento/grande/presa/LEEME.md).

## Where it fails

- 1 out of 480 games got away: a minute circling the prey without closing in.
- It catches the prey, but not by the shortest path: it takes 14.4 seconds on average and 8.1 would be enough.
- It thinks it plays better than it does: before starting it estimates 8.7 seconds, and it takes 14.4. In 92% of the games it guesses too low.
- When estimating how long is left if both played perfectly it is off by 0.8 seconds on average. Always answering 8 would be off by 1.2: it is right, but not by much.
- Training the whole network further made it worse: from 471 games won out of 480 to 344 and 426, the two attempts that were measured on the full exam. What worked was freezing the part that already knew how to see and tuning only how it chooses and how it works out the time: over the 470 games both of them win, it takes 14.2 seconds instead of 17.7.
- In the big world of the film, the start is chosen: in two minutes the rule does not catch it, and the network does, in under 25 seconds, so that it fits in the scene. In the exam, out of 240 starts, only the network catches it in 52 and only the rule in 14, and the network takes 44 seconds on average. In the film, the big world runs at more than twice the speed: the label counts game seconds.
- It has not been measured against people.
- The figures come from the measuring program. As it runs on the page, with numbers rounded to 16 bits, it wins 476 of 480.
- The result moves by a few games depending on how the processor rounds: 479 here, 474 when compiled another way.
- In the animation, the start is chosen so that the hunt is short, and it begins to search when it works out that little is left. Not in the exam: there the three start at random and the prey where it lasts longest.
- The prey that flees on its own in the animation is moved by the same network and search. The perfect prey is only in the exam.
- It only knows this game, in worlds of this size.
- The training games cannot be repeated exactly: the clock was used as the seed.
