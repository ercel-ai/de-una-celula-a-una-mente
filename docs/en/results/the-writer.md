# The writer, measured in full

<!-- Written by herramientas/ingles.mjs from the Spanish version. Do not edit by hand. -->

It heals in part. A wound leaves the letter at 60%, and 100 steps later it is at 80%; if it only practised growing, at 55%. Staying that way 1,900 steps later is not something it learned: a hand-written rule does that, and without the rule it drops to 65%.

- [The exam](#the-exam)
- [The trial that decided how to train it](#the-trial-that-decided-how-to-train-it)
- [What happens when each decision is removed](#what-happens-when-each-decision-is-removed)
- [Another exam, written separately](#another-exam-written-separately)
- [What happens when numbers are taken away](#what-happens-when-numbers-are-taken-away)
- [The symbol, in nine plates](#the-symbol-in-nine-plates)
- [Where it fails](#where-it-fails)

All four, in short, in [Results](../RESULTS.md).

![What happens when a piece is torn off](../figures/repara.svg)

## The exam

**You tear off a piece and leave it alone. Is the letter still there?**

- 36 shapes with 64 different wounds each: 2,304 cases per row.
- It grows for 100 steps from a single cell, a disc with a radius of 4 to 12 cells is erased at a random centre on the shape, and it is left alone until step 2,000.
- Match: cells visible where they should be, out of all those that are visible or should be. The bar of 0.90 was set before measuring any network: shifting the whole shape by one cell already brings it down to 0.79.
- All of them get the same wounds and the same randomness.
- Falling asleep is a hand-written rule, the same for every cell: when it is born, or when its light jumps, it has 90 waking steps left, and each step uses one up. Nobody tells it about a wound. Its numbers were chosen with other wounds, and what was asked of it was written down before running this exam.

| Case | Match | One in ten is below | 0.90 or more | Still recognised |
|---|---|---|---|---|
| Just grown, step 100 | 0.91 | 0.86 | 1,502 of 2,304 |  |
| Just wounded: what would remain if the network did nothing | 0.60 | 0.30 | 3 of 2,304 | 2,091 of 2,304 |
| Grows, heals and falls asleep (the one on the page): 100 steps after the wound | 0.80 | 0.64 | 732 of 2,304 | 2,158 of 2,304 |
| Grows, heals and falls asleep (the one on the page): 1,900 steps later | 0.80 | 0.64 | 725 of 2,304 | 2,159 of 2,304 |
| Grows, heals and falls asleep (the one on the page): step 2,000, never touched | 0.91 | 0.86 | 1,531 of 2,304 |  |
| Grows and heals, never sleeps: 100 steps after the wound | 0.80 | 0.65 | 733 of 2,304 | 2,163 of 2,304 |
| Grows and heals, never sleeps: 1,900 steps later | 0.65 | 0.38 | 56 of 2,304 | 2,032 of 2,304 |
| Grows and heals, never sleeps: step 2,000, never touched | 0.73 | 0.55 | 105 of 2,304 |  |
| Only practised growing, with the sleep rule: 100 steps after the wound | 0.55 | 0.00 | 53 of 2,304 | 1,724 of 2,304 |
| Only practised growing, with the sleep rule: 1,900 steps later | 0.45 | 0.00 | 29 of 2,304 | 1,384 of 2,304 |
| Only practised growing, with the sleep rule: step 2,000, never touched | 0.71 | 0.33 | 429 of 2,304 |  |
| Only practised growing, never sleeps: 100 steps after the wound | 0.55 | 0.00 | 46 of 2,304 | 1,722 of 2,304 |
| Only practised growing, never sleeps: 1,900 steps later | 0.30 | 0.00 | 0 of 2,304 | 908 of 2,304 |
| Only practised growing, never sleeps: step 2,000, never touched | 0.45 | 0.00 | 1 of 2,304 |  |

- "Still recognised": it looks more like its own shape than like any of the other 35. This is a softer measure, added after seeing the first network.
- The two networks have 51,000 training steps and share the first 5,000. The one that "only practised growing" always starts from a single cell and is never broken.
- What was asked of the sleep rule to accept it was written down before measuring it.

Programs and cases, in [`entrenamiento/sueno/`](../../../entrenamiento/sueno/LEEME.md).

## The trial that decided how to train it

Up to training step 30,000, before the letters of the brand and without falling asleep, there were three networks. With the same 2,304 wounds:

| Practised | 100 steps after the wound | 1,900 steps later | Still recognised | Step 2,000, untouched |
|---|---|---|---|---|
| only growing | 0.53 | 0.25 | 29.0% | 0.34 |
| growing and lasting | 0.69 | 0.57 | 76.2% | 0.80 |
| growing, lasting and rebuilding itself | 0.79 | 0.63 | 81.2% | 0.73 |

"Lasting" is staying alive from one training step to the next, without always starting from a single cell. The current network comes from the one that does all three. Cases, in [`entrenamiento/examen/`](../../../entrenamiento/examen/LEEME.md).

## What happens when each decision is removed

| Decision | What is measured | With | Without | Unit | Cases |
|---|---|---|---|---|---|
| Long memory (a sample pool): instead of always starting from one cell, it goes on living from where it was | match at step 2,000, untouched | 0.80 | 0.34 | match (1 is identical) | 2,304 |
| Damage: in at most three out of ten practice runs, a disc is erased before going on | match 100 steps after the wound. The wound leaves it at 0.60 | 0.79 | 0.69 | match (1 is identical) | 2,304 |
| First only growing, for 5,000 steps. Damage comes later | match at step 60, with no wound | 0.82 | 0.12 | match (1 is identical) | 288 |

*Long memory (a sample pool): instead of always starting from one cell, it goes on living from where it was.* Measured in the trial above, without falling asleep. The one with long memory has seen no damage: only one thing changes. The one that has also seen damage stays at 0.73.

*Damage: in at most three out of ten practice runs, a disc is erased before going on.*

- Both have long memory: only the damage changes. Out of every 100 cells torn off, 78 come back, against 46. The one that only practised growing puts back 61, but then falls apart.
- Untouched, at step 2,000 the one that saw damage holds up worse, 0.73 against 0.80. But that cannot be put down to the damage: the two repeats from scratch, which also saw it, stay at 0.80 and 0.84.

*First only growing, for 5,000 steps. Damage comes later.* The one that started with damage was stopped at step 2,800 and thrown away; it is compared with the other one at step 3,000. It is a single run of each. The previous network, with fewer shapes and without the logo, did start with damage from the beginning, although more slowly.

## Another exam, written separately

`entrenamiento/comprueba.cpp` has the network and the sleep rule written again, in plain C++ with no vector instructions, and other wounds: a circle with a radius of 8 cells at step 200, on 288 letters per network. The match:

| Network | Two hundred steps later | At step 3,000 |
|---|---|---|
| The one on the page | 0.81 | 0.81 |
| The one on the page, if it never sleeps | 0.80 | 0.60 |
| The one that only practised growing and never sleeps | 0.50 | 0.30 |

The full outputs, in `resultados/letras*.txt`.

## What happens when numbers are taken away

Of its 14,080 numbers, 8,832 take part in "ercel". We looked for the ones it can lose: a few are switched off, which means set to zero, and we check whether the four letters still come out after 100 steps, 64 times each, with different randomness from the one used to find them.

|  | Match | The worst letter | Recognised | Blank |
|---|---|---|---|---|
| With all of them | 0.92 | 0.87 | 256 of 256 | 0 of 256 |
| 3,095 switched off at once, the ones the search found | 0.81 | 0.68 | 256 of 256 | 0 of 256 |
| Only one switched off, number 6,204 | 0.00 | 0.00 | 0 of 256 | 256 of 256 |

That is after 100 steps. It then drops a little more before falling asleep: at step 2,000, with the 3,095 switched off, the match is 0.77 and the worst letter, 0.55; all of them are still recognised. The full network stays at 0.92.

If the 3,095 are picked at random, as many in each part of the network as in our list (input weights, biases, output weights and the four letters' own numbers), it writes with none of 64 lists: the average match is 0.13. And if the smallest ones are removed, which is the usual way, it is 0.26 and 38 of 256 are recognised.

Number 6,204 is the bias of neuron 60, which works as a threshold. That neuron listens mostly to the light of its own cell and takes it away: it is a brake. The bias is added to what comes in, and keeps it quiet until the cell is almost fully lit. Without it the brake comes on as soon as the cell has a little light: almost none ever becomes visible, and those that do go out.

That is not where the network keeps what it knows. With the whole neuron removed no letter comes out blank, although they come out worse: the match is 0.63, below the 0.74 we had set for saying that it still writes. The two networks trained again from scratch ended up with a similar one, in another neuron, and without theirs they do reach it. All this was measured after the exam, to understand it:

| Network | Neuron | How much it listens to the light | How much it changes the light | Bias | Without the bias, blank | Without the neuron, blank | Without the neuron, recognised |
|---|---|---|---|---|---|---|---|
| The one on the page | 60 | 1.12 | −0.88 | −0.89 | 256 of 256 | 0 of 256 | 206 of 256 |
| Another, from scratch | 93 | 1.04 | −0.85 | −0.94 | 245 of 256 | 0 of 256 | 253 of 256 |
| One more, from scratch | 49 | 0.68 | −0.23 | −0.98 | 256 of 256 | 0 of 256 | 248 of 256 |

Before measuring we wrote that we would say "without this number it writes nothing" if, across the 36 shapes, 99 in every 100 runs came out blank. They did not: it was 2,240 of 2,304, 97%. So we say it only of "ercel", and we decided that after seeing the result. Programs and measurements, in [`entrenamiento/poda/`](../../../entrenamiento/poda/LEEME.md).

## The symbol, in nine plates

Each plate is born from its own cell and has its own 128 numbers and its own region of the sheet, which it is given. 64 times, with the rules of the exam: 100 steps, a wound with a radius of 4 to 12 cells, and 1,900 more steps.

| Network | Just grown | Just wounded | 100 steps later | 1,900 later | End at 0.90 or more | Without sleeping |
|---|---|---|---|---|---|---|
| The one on the page | 0.93 | 0.80 | 0.90 | 0.90 | 42 of 64 | 53 of 64 |
| Only practised growing | 0.96 | 0.83 | 0.79 | 0.79 | 2 of 64 | 0 of 64 |

Here falling asleep costs something: 42 instead of 53. Without the outer edge of the regions, the logo does not come out ([`entrenamiento/placas/`](../../../entrenamiento/placas/LEEME.md)).

## Where it fails

- It does not heal completely. After the wound the average match comes back to 0.80, not to the 0.91 of a letter just grown, and only 725 of 2,304 reach 0.90. Whatever it has not put back before falling asleep remains as it is.
- It did not learn to last by itself: it needs the sleep rule, written by hand. Without the rule, 1,900 steps after the wound it drops to 0.65; untouched, to 0.73. And the rule alone is not enough: with it, the one that only practised growing ends at 0.45: it nearly always falls asleep, but already damaged, and 313 out of 2,304 times it was still moving at the end. We tried four times to make it learn to last without the rule, and it did not work.
- 119 wounds out of 2,304 left no cell in sight and none was in good shape again: at most, a piece grew back. All of them on the accent, the dot and the tilde, which are smaller than the wound.
- The one-piece logo never comes out perfect: 0.76 when just grown, and not one of the 64 times reaches 0.90.
  - That is why in the piece the symbol is nine plates, each with its own cell: 0.93 and 64 out of 64.
  - For the symbol, sleeping costs something: after a wound 42 out of 64 end almost identical; without sleeping, 53.
- What ends worst is what fits almost whole inside a wound: accent 0.07, dot 0.08 and tilde 0.34.
  - After those, logo 0.75, c 0.78, r 0.79, ¿ 0.79, C 0.80, e 0.81.
- A large wound can take a whole piece away, and then it sometimes closes the edge without rebuilding it. With a radius of 10 to 12 cells the match goes back up to 0.73; with a radius of 4 to 6, to 0.86.
