# The walker, measured in full

<!-- Written by herramientas/ingles.mjs from the Spanish version. Do not edit by hand. -->

It walks, gets up and puts itself back together; if the messages between its pieces are cut, it stops. But that does not need a network: two hand-written gaits that take turns, with the same randomness in their movements, go at 0.95 metres per second, and it goes at 0.90. They have a shared clock and more hints. Out of 192 randomly drawn bodies, the network walks in 167, and they walk in 183. Where it does show is on broken ground with three legs: in the race of the film it arrives 349 out of 384 times, and a formula with reflexes, 95.

- [The exam](#the-exam)
- [What happens when each decision is removed](#what-happens-when-each-decision-is-removed)
  - [Turning down the volume of the messages, with the body already walking](#turning-down-the-volume-of-the-messages-with-the-body-already-walking)
  - [Trained without being able to talk](#trained-without-being-able-to-talk)
  - [The first version](#the-first-version)
- [Against a hand-written gait](#against-a-hand-written-gait)
- [Who gets up if it starts tipped over](#who-gets-up-if-it-starts-tipped-over)
- [Putting itself back together](#putting-itself-back-together)
- [In other bodies](#in-other-bodies)
  - [How it is measured](#how-it-is-measured)
  - [How many walk](#how-many-walk)
  - [Who sees the light, with several centres](#who-sees-the-light-with-several-centres)
  - [With one centre and equal legs](#with-one-centre-and-equal-legs)
  - [A centipede of six joined centres, with its twelve legs detached](#a-centipede-of-six-joined-centres-with-its-twelve-legs-detached)
- [Over broken ground](#over-broken-ground)
  - [How it is measured](#how-it-is-measured)
  - [What comes out](#what-comes-out)
  - [What it does not show](#what-it-does-not-show)
- [Where it fails](#where-it-fails)

All four, in short, in [Results](../RESULTS.md).

![One dot per body](../figures/anda.svg)

## The exam

**How fast does it go where it is asked to, if it is asked for 1 metre per second?**

- 192 bodies per case, sampled with seeds that were not used in training:
  - size (from 0.85 to 1.15 times)
  - length of each segment (from 0.82 to 1.2)
  - position of each leg
  - strength (from 0.85 to 1.2)
  - friction with the ground (from 0.5 to 1.2)
- Mass follows from the dimensions.
- They are within the ranges it practised with. It is a single network, from a single training run: these are 192 different bodies, not 192 networks.
- Flat ground unless stated; hills and steps are one terrain each, the ones on the page.
- Actions are sampled with the same noise as at the end of training (0.15), which is also what the page uses.
- They get 6 seconds to start and are measured for 10; with legs just lost, from second 2 to second 10 after the loss.
- "Almost stopped": less than 0.2 m/s towards where they are asked to go.
- "Reversed knees": every knee bends the opposite way to what it is told.

| Case | Mean (m/s) | Median | Percentile 10 | Percentile 90 | Almost stopped |
|---|---|---|---|---|---|
| 5 legs | 0.90 | 0.90 | 0.78 | 1.03 | 0 of 192 |
| One leg just lost | 0.76 | 0.75 | 0.53 | 0.99 | 0 of 192 |
| Two just lost | 0.43 | 0.48 | 0.02 | 0.86 | 61 of 192 |
| Three just lost | 0.12 | 0.08 | 0.01 | 0.31 | 161 of 192 |
| No messages between parts | -0.01 | -0.01 | -0.03 | 0.02 | 192 of 192 |
| With another body's messages | 0.02 | -0.01 | -0.33 | 0.42 | 142 of 192 |
| Reversed knees (they bend the opposite way), no practice | 0.53 | 0.59 | -0.01 | 0.87 | 39 of 192 |
| Reversed knees and 16 more minutes of practice | 0.77 | 0.78 | 0.65 | 0.88 | 0 of 192 |
| 5 legs, no action noise | 0.70 | 0.71 | 0.46 | 0.90 | 1 of 192 |
| 6 legs | 0.89 | 0.88 | 0.77 | 1.01 | 0 of 192 |
| Born with 4 legs | 0.78 | 0.80 | 0.60 | 0.96 | 0 of 192 |
| Born with 3 legs | 0.62 | 0.60 | 0.41 | 0.85 | 2 of 192 |
| Ice | 1.10 | 1.11 | 0.97 | 1.25 | 0 of 192 |
| Moon gravity | 0.85 | 0.86 | 0.75 | 0.97 | 0 of 192 |
| Starts tipped over | 0.88 | 0.90 | 0.74 | 1.01 | 3 of 192 |
| Hills | 0.29 | 0.31 | 0.01 | 0.56 | 64 of 192 |
| Steps | 0.28 | 0.26 | 0.04 | 0.53 | 77 of 192 |
| The same hills, at a random height between none and full | 0.70 | 0.76 | 0.34 | 0.94 | 9 of 192 |
| The same hills at a random height, no messages | -0.01 | 0.00 | -0.08 | 0.07 | 192 of 192 |

## What happens when each decision is removed

| Decision | What is measured | With | Without | Unit | Cases |
|---|---|---|---|---|---|
| Each part reads the memory of the ones it touches, 24 numbers, 30 times per second | mean speed towards where it is asked to go, when asked for 1 m/s | 0.90 | -0.01 | m/s | 192 |
| For a while the network imitates what it was before, when every part was told where to go | mean speed after 8 million decisions without telling the legs the heading | 0.95 | 0.00 | m/s | 192 |
| Nothing new is programmed: it is made to practise again, for 16 minutes, with its knees already reversed | mean speed with reversed knees, after and before practising again | 0.77 | 0.53 | m/s | 192 |

*Each part reads the memory of the ones it touches, 24 numbers, 30 times per second.* The heading reaches the feet segment by segment. It is the same network, already trained, with the wire cut. Without messages, 192 of 192 do not move forward. And it is not enough for something to arrive: with another body's messages it goes at 0.02 m/s.

*For a while the network imitates what it was before, when every part was told where to go.* It already knew the movements: it only had to learn to pass the message on. Same starting network and same number of decisions. Without imitating itself, 192 of 192 almost stop. Loose legs did learn: their first segment is still told the heading. It is one training run of each kind.

*Nothing new is programmed: it is made to practise again, for 16 minutes, with its knees already reversed.* Without practice, 39 of 192 almost stop; afterwards, 0. It gets worse at first, because its randomness is raised so that it tries new things. And in learning this it forgets a good part of what it knew: with its knees the right way round, this network goes at 0.44 m/s. When you put them right, the page puts the earlier network back.

### Turning down the volume of the messages, with the body already walking

Here the messages are turned down on the move, after 6 seconds of walking, and it is measured from second 2 to second 12 after that.

| Volume | Speed (m/s) | Almost stopped |
|---|---|---|
| 100% | 0.90 | 0 of 192 |
| 80% | 0.53 | 0 of 192 |
| 60% | 0.23 | 44 of 192 |
| 40% | 0.09 | 192 of 192 |
| 20% | 0.02 | 192 of 192 |
| 0% | 0.00 | 192 of 192 |

### Trained without being able to talk

Another network that could never talk: the same first part and the same 8 million decisions after the legs lost the heading. It gets nowhere, because without messages its legs have no way of knowing where to go. The one that can talk, with that same number of decisions, was already at 0.95 m/s.

### The first version

- In the first version every part was told where to go.
- To check whether the messages were any use, we trained two networks from scratch with the same recipe, one with them and one without.
- The one that never talked walked about the same, 0.97 against 0.95 m/s, and coped better with losing a leg: 0.83 against 0.78. The messages were useless.
- So we changed the design: now only the centre knows the heading. It is a single network of each kind.

| First version, two networks from scratch (m/s) | With messages | Without messages | Bodies |
|---|---|---|---|
| 5 legs | 0.95 | 0.97 | 192 |
| One leg just lost | 0.78 | 0.83 | 192 |
| Two just lost | 0.41 | 0.52 | 192 |
| Born with 3 legs | 0.47 | 0.67 | 192 |
| Hills | 0.30 | 0.33 | 192 |

## Against a hand-written gait

One wave per leg and 18 numbers searched for in the same physics, with no network and no memory.

- "Two that take turns" are the upright one and another that practised getting up, and the latter is in charge while the body is tilted more than 60 degrees.
- "Practised everything" is a single one that practised flat ground, slopes, losing a leg and starting tipped over.
- The last one uses only 13 numbers and also practised tipped over.

They take the same exam, with the same bodies, but with no action noise, which helps the network and hinders them. In metres per second and, in brackets, how many out of 192 almost stop.

| Case | The network | Upright gait | Two taking turns | Practised everything | Not asked to stay upright | With 13 numbers |
|---|---|---|---|---|---|---|
| 5 legs | 0.90 (0) | 1.04 (0) | 1.04 (0) | 1.03 (0) | 1.03 (0) | 1.06 (0) |
| One leg just lost | 0.76 (0) | 1.00 (0) | 1.00 (0) | 0.76 (23) | 0.95 (1) | 0.86 (2) |
| Two just lost | 0.43 (61) | 0.52 (54) | 0.53 (41) | 0.16 (134) | 0.67 (29) | 0.60 (49) |
| Born with 4 legs | 0.78 (0) | 1.04 (0) | 1.04 (0) | 1.26 (2) | 0.97 (0) | 0.89 (0) |
| Born with 3 legs | 0.62 (2) | 0.82 (26) | 0.91 (5) | 0.25 (88) | 0.89 (10) | 0.57 (31) |
| Hills | 0.29 (64) | 0.42 (56) | 0.42 (56) | 0.06 (167) | 0.54 (26) | 0.31 (78) |
| Steps | 0.28 (77) | 0.43 (48) | 0.42 (49) | 0.09 (152) | 0.25 (91) | 0.24 (106) |
| Ice | 1.10 (0) | 0.92 (0) | 0.92 (0) | 1.05 (0) | 0.74 (1) | 0.96 (0) |
| Moon gravity | 0.85 (0) | 0.86 (51) | 0.89 (38) | 0.66 (49) | 1.32 (0) | 1.29 (0) |
| Reversed knees (they bend the opposite way), no practice | 0.53 (39) | 0.54 (45) | 0.50 (50) | 0.67 (12) | -0.09 (169) | -0.04 (140) |
| Starts tipped over | 0.88 (3) | 0.11 (165) | 1.04 (0) | 0.98 (4) | 0.55 (0) | 0.82 (3) |
| Time spent fallen or dragging on the ground, with 5 legs | 0% | 0.1% | 0.1% | 1.5% | 75.3% | 27.4% |
| Time spent fallen or dragging on the ground, if it starts tipped over | 2.5% | 85.9% | 0.7% | 5% | 97.8% | 87.6% |

With the same action noise as the network, the two that take turns go at 0.95 metres per second with 5 legs, at 0.87 just after losing one, at 0.30 on hills and at 0.29 on steps.

- Walking does not need a network, and neither does getting up: the two gaits that take turns go faster than it does on the flat and one leg short, and they get up about as often: 189 times out of 192, or 187 with the same action noise as the network, against 184 for the network. On hills, with that noise, they tie.
- With that same action noise, they do worse than the network on ice (at 0.81), with reversed knees (at -0.08, and 122 almost stand still) and on the Moon (at 0.66, and 36 almost stand still). Without it, one or other of the gaits beats it with reversed knees and on the Moon.
- A single gait with 18 numbers is not enough: the one that practised everything gets up, but gets stuck on slopes.
- Mind you, the gaits are given a shared clock, the heading in every leg and the list of the missing ones. The network is only given the heading at the centre, and with it, how many legs it has left.

The programs and the 192 bodies for each case are in [`cuerpo/entrenamiento/controles/marcha-18/`](../../../cuerpo/entrenamiento/controles/marcha-18/LEEME.md).

## Who gets up if it starts tipped over

The same 192 bodies, on their side or upside down. They have 6 seconds to get up and start, and the next 10 are measured.

- Walking means going at half a metre per second or more towards where it is asked.
- Being upright means having the centre 25 centimetres or more off the ground and the back facing up, nine out of every ten instants.
- 28 of the bodies start tilted by only 69 degrees, and that already counts as upright. The other 164 do not: those have to be got up, and they are also counted apart.
- Repeats 1 to 3 are the ones in [Trained again from scratch](repeated.md#trained-again-from-scratch).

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

The last column is misleading: the gait with 13 numbers reaches that speed almost as often as the network, but it moves along on its back. The two that take turns do not: they are upright. The program and the 192 bodies are in [`cuerpo/entrenamiento/controles/volcada/`](../../../cuerpo/entrenamiento/controles/volcada/LEEME.md).

## Putting itself back together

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
| A leg is torn off, with the page's help | 100 of 100 | 5.2 | 8.0 | With the help. In the piece, with the current engine: a median of 5.6 seconds, and 8.7 at worst. |
| One leg, with the help and the messages cut | 44 of 100 | 25.0 | 37.7 |  |
| One leg, with the help and its network switched off | 100 of 100 | 9.1 | 13.0 |  |

And with no network, with the two gaits that take turns and a 14-number formula for each loose leg. The same exam and with no help:

| With the formula | Succeeds | Median (s) | Worst (s) |
|---|---|---|---|
| Taken fully apart, it reassembles itself | 100 of 100 | 9.6 | 17.5 |
| A leg is torn off and the leg comes back | 100 of 100 | 5.9 | 11.5 |

Both the network and the formula get the action noise that the page carries, and the formula did not practise with it. Without that noise, taken fully apart, the formula takes a median of 8.3 seconds, and the network, 5.8.

So putting itself back together does not need a network either. Ours takes less time, and does not use the shared clock the formula needs. The idea of trying it came from an AI judge. The program and the measurements, in [`cuerpo/entrenamiento/controles/montarse/`](../../../cuerpo/entrenamiento/controles/montarse/LEEME.md).

## In other bodies

It practised with one centre, three to six equal legs; and with two, three and four centres, up to ten equal legs, all the right way up. Here it is given others.

### How it is measured

- With a single centre, the network that walks is the usual one, without one more minute of practice. With several, another just like it: it started from that one and practised for 28 more minutes, with bodies of two, three and four centres; never with six.
- 192 bodies per row, with sizes and ground friction drawn at random. The network carries some action noise, as on the page; the formula does not, because noise slows it down.
- They are asked for one metre per second towards one side; ten seconds are measured, after six to get going. They walk if they go at 0.5 metres per second or more and are upright nine out of every ten moments: the first centre 20 centimetres off the ground or more, scaled by the size of the body, and the back facing up.
- In the row "All random" the shape of each one is drawn: from one to four centres and from four to twelve legs. 43 of the 192 are like the ones it practised, with other measurements; the rest are not.
- With several centres, only one, drawn at random, is told where the light is. The others are told that they do not see it and how many centres they touch. The centres hear one another at full volume; their legs, as always, at a third.
- The formula is the usual one, two gaits of 18 numbers, without tuning it again; with several centres, each one goes half a step behind the previous one.
- It has an advantage: it is given a shared clock, the heading in every leg, how many there are, at what angle each one is and which ones are missing. And with several centres it gets one more rule: each centre repeats the heading it hears from the neighbour closest to the one that sees it.
- Where there are several centres, they are joined into a single creature. An upside-down leg is turned half a turn, with the knee pointing down.

### How many walk

| Body | The network walks | At (m/s) | Without messages | The formula walks | At (m/s) |
|---|---|---|---|---|---|
| Five legs, as it practised | 192 of 192 | 0.89 | 0 of 192 | 192 of 192 | 1.05 |
| Eight legs | 192 of 192 | 0.86 | 0 of 192 | 192 of 192 | 1.04 |
| Ten legs | 192 of 192 | 0.79 | 0 of 192 | 192 of 192 | 1.03 |
| Twelve legs | 192 of 192 | 0.78 | 0 of 192 | 192 of 192 | 1.03 |
| Each leg a different size | 190 of 192 | 0.83 | 0 of 192 | 190 of 192 | 0.96 |
| Two centres joined, eight legs | 192 of 192 | 0.91 | 0 of 192 | 192 of 192 | 1.11 |
| Three centres joined, nine legs | 192 of 192 | 0.91 | 0 of 192 | 192 of 192 | 1.10 |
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

- With another draw, the network walks in 167 out of 192, and the formula, in 178.
- The formula goes faster on average in every class. That is without action noise: with the same noise as the network it goes more slowly and walks in 183 of the drawn ones, almost the same, but in only 110 with one leg upside down and in 2 with all of them on the same side.
- The network, on the other hand, needs it: with no randomness at all it walks in 119, and with twelve legs on a single centre, in none.
- Where the network fails most is with upside-down legs or legs hanging from another. And with all of them on the same side of the body almost none walks.

### Who sees the light, with several centres

How many walk, out of 192:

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

- The earlier network could not do it: of the 159 drawn ones with several centres, with only one seeing the light 5 walked, and now 142 walk.
- It practised for 28 more minutes imitating the earlier one, which moved them with every centre seeing the light.
- With bodies of up to three centres it was not enough: the one with six walked in 130 out of 192. Practising the same as this one, but without the ones with four, in 152. With three, no centre practises hearing the message from one that does not see it either and passing it on to another. With four, it does. It is one training run of each kind.
- A formula only needs a one-line rule that repeats the heading.
- The network for several centres is kept apart and does not replace the one on the page: when tipped over it gets up 342 times out of 384, and the usual one, 361. Before training it we had written that to swap it, it had to reach 350.

### With one centre and equal legs

The same exam, with one centre and equal legs. Three to six is what it did practise, and even so with three it fails a lot:

| Body | The network walks | At (m/s) | The formula walks | At (m/s) |
|---|---|---|---|---|
| Two legs | 0 of 192 | 0.13 | 0 of 192 | -0.02 |
| Three legs | 52 of 192 | 0.62 | 170 of 192 | 0.91 |
| Four legs | 180 of 192 | 0.80 | 192 of 192 | 1.03 |
| Five legs | 192 of 192 | 0.89 | 192 of 192 | 1.05 |
| Six legs | 192 of 192 | 0.89 | 192 of 192 | 1.05 |

### A centipede of six joined centres, with its twelve legs detached

- It puts itself back together 100 times out of 100, in a median of 8.3 seconds (the worst, 12.9). There are two on each centre again, as before.
- Only one centre sees the light. Each loose leg is told where the closest centre that is missing one lies. The centres do not come apart.
- That said: 40 of the 100 times it ends up belly up and struggles to get up: after a minute, 16 are still like that. On the page, the program turns it over.
- With the messages cut, none is put back together.
- A formula also does it all 100 times, in a median of 9.6 seconds, with every centre seeing the light.
- The formula is the earlier one, without tuning it again, with the same action noise, and the worst time takes 14.1. Without that noise, a median of 9 and 16.7 for the worst.

The programs and each body are in [`cuerpo/entrenamiento/libre/`](../../../cuerpo/entrenamiento/libre/LEEME.md).

## Over broken ground

Blocks, cracks and stones, and the legs that come off along the way. Here it is moved by another version of the same network, which kept practising on these grounds: alone at first, then copying a formula, and then alone again. The rival is that formula, with its numbers searched again.

### How it is measured

- To cross is to advance 6 metres in 15 seconds, upright four out of every five instants. If it loses legs, the metres and the seconds are counted from the moment the last one comes off.
- There are 192 bodies per cell, with four, five and six legs, each on ground that nobody has stepped on. The same bodies, grounds and legs for both.
- Neither sees what lies ahead. Both sense how high the ground is under each end and whether they touch it.
- The formula has a shared clock, the heading in every leg, and reflexes: it lifts higher if it trips, feels around if it finds no ground, and waits for the foot to land. It has three sets of 45 numbers, depending on the legs it has left, the best of five searches on these same grounds.
- The grounds and what counts as winning were written beforehand, and were refined without having measured with the seed of the test. The second question was added after looking at other grounds. All of it, with its times, in [`ANTES_DE_MEDIR.md`](../../../cuerpo/entrenamiento/terreno/ANTES_DE_MEDIR.md) (in Spanish). The test was run once.

### What comes out

![How many cross, by how broken the ground is](../figures/suelo-roto.svg)

| What is measured | Cases | The network | The formula | Only the network | Only the formula | Wins |
|---|---|---|---|---|---|---|
| The race in the film: both on three legs that surround the body, over blocks of up to 34 cm | 384 | 349 | 95 | 262 | 8 | the network |
| First question: everything at once, hardness 0.6, with all its legs | 192 | 11 | 24 | 7 | 20 | tie |
| Second: blocks and stones, hardness 0.6, until only three legs are left | 384 | 197 | 131 | 100 | 34 | the network |
| Of those, if the three surround the body | 180 | 158 | 94 | 75 | 11 | the network |
| Of those, if all are left on one side | 204 | 39 | 37 | 25 | 23 | tie |

- The race is not an average: it is on the ground where they differ most and on three legs that surround the body. The formula runs with its legs where the network has put them back, and that way it gets there less often than when freshly assembled: 10 out of 60 and 23 out of 60, with other seeds and before the exam. Only the note is left of that test.
- Both start still, side by side and already on three legs. Up to version 35 of the page they set off while the legs were coming off, and the formula started from further back: they got there 169 and 28 times out of 192.
- Two formulas tuned just for that race get there only a little more often than the usual one: 109 and 103 out of 384, and the usual one, 95. They were tuned by the session that judges the project, not by the one that trained the network.
- In the first question, the written rule asked to cross 20 more. There are 13, and in favour of the formula: by that rule it is a tie, and by the sign test alone the formula would win.
- In the second, also counting those that reach 6 metres dragging themselves, 214 and 169.
- Of the 80 cells below, the network wins 30 and the formula 1: everything at once, hardness 0.4, losing one leg, 30 against 6. In the other 49 they tie. Winning there means crossing 20 more, and that it cannot be chance.

How many cross out of 192, the network and the formula, by the hardness of the ground:

| Ground | Legs | 0.2 | 0.4 | 0.6 | 0.8 | 1 |
|---|---|---|---|---|---|---|
| Blocks | With all | 192 and 185 | 192 and 181 | 192 and 187 | 186 and 169 | 170 and 145 |
| Blocks | Loses one | 174 and 163 | 167 and 149 | 170 and 146 | 145 and 120 | 114 and 89 |
| Blocks | Loses two | 146 and 130 | 131 and 115 | 135 and 102 | 104 and 67 | 63 and 33 |
| Blocks | Left with three | 117 and 97 | 105 and 78 | 104 and 69 | 75 and 28 | 38 and 5 |
| Cracks | With all | 185 and 180 | 86 and 85 | 0 and 0 | 0 and 0 | 0 and 0 |
| Cracks | Loses one | 153 and 122 | 1 and 8 | 0 and 0 | 0 and 0 | 0 and 0 |
| Cracks | Loses two | 97 and 61 | 1 and 1 | 0 and 0 | 0 and 0 | 0 and 0 |
| Cracks | Left with three | 69 and 24 | 2 and 0 | 0 and 0 | 0 and 0 | 0 and 0 |
| Stones | With all | 192 and 189 | 192 and 187 | 191 and 177 | 181 and 167 | 146 and 137 |
| Stones | Loses one | 177 and 162 | 166 and 156 | 158 and 142 | 148 and 120 | 103 and 76 |
| Stones | Loses two | 147 and 123 | 130 and 110 | 122 and 82 | 97 and 73 | 72 and 35 |
| Stones | Left with three | 117 and 91 | 104 and 81 | 93 and 62 | 73 and 32 | 49 and 16 |
| Everything at once | With all | 191 and 183 | 133 and 131 | 11 and 24 | 2 and 3 | 1 and 2 |
| Everything at once | Loses one | 153 and 127 | 6 and 30 | 0 and 0 | 0 and 0 | 0 and 0 |
| Everything at once | Loses two | 112 and 67 | 2 and 3 | 0 and 0 | 0 and 0 | 0 and 0 |
| Everything at once | Left with three | 73 and 29 | 2 and 0 | 0 and 0 | 0 and 0 | 0 and 0 |

### What it does not show

- That a formula cannot cope with broken ground. With all its legs they do almost the same, and with cracks of 37 centimetres or more neither makes it. The network's advantage is on blocks and stones, and it grows the fewer legs are left.
- That a single network does everything. In twelve trainings that tried, none got there: the one that crossed best walked worse with several centres and got up less often. That is why the walker carries several versions of the same network. The usual one, on these grounds, with all its legs and hardness 0.6, crosses 122 of 192 on blocks and 129 on stones; the new one, 192 and 191.
- That it was chosen by following the rules to the letter. There were two candidates, and the one on the page fails one of the three conditions that had been written for keeping it: on other grounds it crossed 17 bodies fewer than the other in the second question, and the limit was 10. It was chosen because the other got lost in the cracks: with hardness 0.4 it crosses 12, and the formula, 85. The test measured both. With the other one, the second question would come out the same, 201. The first would not: the formula would have won it, 24 to 2, and with the one chosen it is a tie.

On flat ground the network crosses 192 of 192 and the formula 188. With the messages between pieces cut, the network crosses 0 on flat ground. The programs, every body and the trainings, in [`cuerpo/entrenamiento/terreno/`](../../../cuerpo/entrenamiento/terreno/LEEME.md).

## Where it fails

- With two legs missing, 61 of 192 almost stop.
- On hills it goes at 0.29 m/s and 64 of 192 almost stop. On steps, at 0.28 and 77.
- If it loses three legs at once, 161 of 192 almost stop.
- With no action noise it is slower: 0.70 m/s instead of 0.90. With reversed knees, after practising, 0.39 instead of 0.77, and 79 of 192 almost stop.
- The one on the page is the best of four.
  - Trained three more times from scratch, with the same commands, it goes at 0.68, 0.75 and 0.69 m/s, and just after losing a leg 6, 31 and 21 of 192 almost stop; in this one, none.
  - What comes out every time: without messages they stop, and if they start tipped over 177, 160 and 159 of 192 get up (this one, 184).
- Walking, getting up and putting itself back together do not call for a network.
  - Two hand-written gaits that take turns, one while upright and the other while tipped over, go at 1.04 m/s (this one, 0.90) and get up 189 times out of 192 (this one, 184).
  - That is with no action noise, because noise hinders them; with the same noise as this one, 0.95 m/s and 187.
  - With another formula for the loose legs they put themselves back together 100 times out of 100, in a median of 9.6 seconds (this one, 6.7).
  - But they need a shared clock, and every leg has to know the heading and which legs are missing.
- With all five legs on the same side it does not walk: 1 out of 192. With one upside down, 128. And with three legs, although it practised with them, only 52 go upright and at half a metre per second or more; with four, 180.
- If the body leaves without waiting for its leg, 6 out of 100 do not catch up within 40 seconds. That is with the page's help; without it, 45.
- It is not a robot: it lives in simulated physics and its centre is handed the direction of the light. The loose leg knows where its body is and attaches with a magnet that reaches further after 9 seconds. If a leg or a body gets stuck, the program gives it a push. Its senses are perfect: it knows its exact speed and height, with no error and no delay.
