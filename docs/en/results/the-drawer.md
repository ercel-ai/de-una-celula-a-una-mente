# The drawer, measured in full

<!-- Written by herramientas/ingles.mjs from the Spanish version. Do not edit by hand. -->

From half a drawing it guesses what it is 55% of the time; searching a million for the closest match, 29.2%. At finishing drawings it beats sketch-rnn, Google's network, if both make 48 and choose one: reviewers who just say what they see get 84.6 out of 100 of ours right and 70.5 of theirs. With a single try it is a tie, 79.1 and 75.3. It wins by choosing better. The reviewers are other AIs, not people.

- [The exam](#the-exam)
- [Against searching for the closest drawing](#against-searching-for-the-closest-drawing)
- [The drawings Google discarded](#the-drawings-google-discarded)
- [Against our earlier networks](#against-our-earlier-networks)
  - [The last three, in the same test](#the-last-three-in-the-same-test)
  - [Where it comes from](#where-it-comes-from)
- [Against sketch-rnn, Google's network](#against-sketch-rnn-googles-network)
  - [Whether what they finish is recognised](#whether-what-they-finish-is-recognised)
  - [Which one they prefer](#which-one-they-prefer)
  - [With our earlier networks](#with-our-earlier-networks)
- [How many it makes and which one it keeps](#how-many-it-makes-and-which-one-it-keeps)
- [What happens when each decision is removed](#what-happens-when-each-decision-is-removed)
- [Where it fails](#where-it-fails)

All four, in short, in [Results](../RESULTS.md).

![Hits by how much it has seen](../figures/adivina.svg)

## The exam

**Does it guess what it is before you finish drawing it?** 25,600 drawings it has never seen, 100 of each of the 256 things. This measures guessing what it is, not finishing it. They are drawings that Google's game had already accepted. It uses the same 6-bit numbers and the same engine as the page.

| What it has seen | Top-1 (%) | Top-3 (%) |
|---|---|---|
| with 15% of the drawing | 20.0 | 37.8 |
| with 25% of the drawing | 31.7 | 53.0 |
| with 50% of the drawing | 55.8 | 77.4 |
| with 75% of the drawing | 75.8 | 91.3 |
| with 100% of the drawing | 82.1 | 94.7 |

## Against searching for the closest drawing

The rival: searching a million stored drawings for the ones most like what has been drawn so far.

- 5,120 exam drawings per row. 4,000 drawings of each thing, from the same ones the network was trained on, as 28x28-pixel pictures.
- The search keeps the best result of a vote among the 20 or the 50 closest; trusting only the closest one does worse. It is a simple search, not the best possible one.
- The network stores no drawings: it takes up 3.4 MB.

| What it has seen | The network (%) | Searching for the closest (%) |
|---|---|---|
| with 15% of the drawing | 20.2 | 6.9 |
| with 25% of the drawing | 32.6 | 13.2 |
| with 50% of the drawing | 55.0 | 29.2 |
| with 75% of the drawing | 76.0 | 42.5 |
| with 100% of the drawing | 82.0 | 48.8 |

## The drawings Google discarded

The exam only uses drawings that Google's game recognised when they were made. The ones it did not recognise (7 out of every 100) were removed before training. It gets far fewer of those right. 5,120 drawings per row.

| What it has seen | Top-1 (%) | Top-3 (%) |
|---|---|---|
| with 15% of the drawing | 7.7 | 15.6 |
| with 25% of the drawing | 11.1 | 22.5 |
| with 50% of the drawing | 20.1 | 36.3 |
| with 75% of the drawing | 26.2 | 42.9 |
| with 100% of the drawing | 27.7 | 44.1 |

## Against our earlier networks

The one on the page is the fourth network. The first only imitated people. The second also learned from the reviewers' marks. The third practised for a reward, and could be made out much better, but always drew almost the same thing. The fourth practised again, with a reward for not repeating itself too.

### The last three, in the same test

They are 1,024 beginnings that none of them had seen, four of each thing, and five conditions written beforehand for changing the third for the fourth. It meets them. In brackets, the 95% margin:

|  | The second | The third | The fourth | The fourth minus the third |
|---|---|---|---|---|
| Variety of 16 endings, without choosing | 0.469 | 0.363 | 0.430 | +0.067 (0.059 to 0.074) |
| Variety of 8 endings, each chosen out of 48 | 0.390 | 0.281 | 0.316 | +0.035 (0.027 to 0.043) |
| With one try, recognised out of 100, according to reviewers who say what they see | 59.4 | 80.3 | 81.7 | +1.5 (-0.9 to 3.9) |
| Choosing out of 48, according to the same reviewers |  | 86.7 | 85.4 | -1.4 (-4.9 to 2.1) |
| With one try, according to the picture judge | 63.4 | 85.4 | 87.8 | +2.4 (0.4 to 4.5) |
| Choosing out of 48, according to the picture judge |  | 91.5 | 93.7 | +2.1 (0.4 to 3.9) |

Variety goes from 0, the same drawing, to 1, nothing in common. And blind, according to other reviewers:

|  | Votes for the fourth | For the other | The fourth's share | Wins |
|---|---|---|---|---|
| Where the drawings differ more, against the third | 397 | 114 | 77.7% (72.7 to 82.5) | the fourth |
| Which one is better, with one try, against the third | 203 | 281 | 41.9% (35.9 to 47.7) | the third |
| The same, choosing out of 48 | 239 | 248 | 49.1% (43.2 to 55.1) | tie |
| Which one is better, with one try, against the second | 409 | 100 | 80.4% (75.7 to 84.8) | the fourth |
| The same, choosing out of 48 | 389 | 121 | 76.3% (71.3 to 81.0) | the fourth |

- **What it gains.** With one try it recovers 63% of the variety that had been lost, and can be made out just as well. Choosing out of 48, which is what the page shows, 32%: when it keeps only one, it chooses the most typical.
- It still varies less than people and, for most things, less than the second network.
- **What it costs.** With one try, the reviewers prefer the third's endings. Choosing out of 48, a tie. And with the whole drawing, it guesses 0.8 points fewer than the third.
- The reviewers are AIs, of the same kind as the ones that guided it. No person has voted. It has not been compared with the first network.
- The conditions, the votes and the drawings, in [`resultados/variedad/`](../../../resultados/variedad/LEEME.md) (in Spanish).

### Where it comes from

- **From the second to the third.** With 1,024 other beginnings and one try, the picture judge went from recognising 64.6 out of 100 to 86.5, and the reviewers voted for the third 437 times out of 508. It is in [`resultados/primer-intento/`](../../../resultados/primer-intento/LEEME.md) (in Spanish).
- **From the first to the second.** The reviewers prefer the second, but the picture judge recognises them almost equally, a tie. It is in [`resultados/a-ciegas/`](../../../resultados/a-ciegas/RESULTADO.md) (in Spanish).

## Against sketch-rnn, Google's network

- It is the public reference network for finishing drawings (Ha and Eck, 2017).
- Google published one per thing: the 94 in common add up to 234,492,202 parameters. 40 are large, with 4.3 million, and 54, small, with 1.1. Ours is a single one for 256 things, with 4,427,020.
- Both are given the same 752 beginnings by people, the first quarter of the stroke, and are told what thing it is. The picture judge looks at them all. The reviewers who say what they see, at 752 with one try and 376 out of 48.

**If both choose out of 48, ours wins, however it is measured.** Also against a single try of theirs, which is its best mode: doing its own choosing does not help it, 70.5 out of 100 when choosing out of 48 and 74.2 with one.

**With one try each, it is a tie** according to the reviewers who say what they see.

**It wins by choosing better.** In how often the drawings are recognised, according to the reviewers who say what they see, no difference shows. If ours also chooses among Google's 48, with the same rule, they recognise 83.9 out of 100 of ours and 82.4 of theirs.

The picture judge and the reviewers who vote between two do see an advantage in the drawing, in favour of ours. There are reasons not to trust that, and they are below each table.

### Whether what they finish is recognised

Out of 100, with the 95% margin of the difference:

|  | Ours | sketch-rnn | Difference | Wins |
|---|---|---|---|---|
| One try, according to reviewers who say what they see | 79.1 | 75.3 | +3.9 (-0.4 to 8.0) | tie |
| One try, according to the picture judge | 89.1 | 76.1 | +13.0 (9.2 to 17.0) | ours |
| Both out of 48, according to the reviewers | 84.6 | 70.5 | +14.1 (9.0 to 19.1) | ours |
| Both out of 48, according to the judge | 93.6 | 73.8 | +19.8 (15.6 to 24.1) | ours |
| Ours out of 48, theirs with one try, according to the reviewers | 84.6 | 74.2 | +10.4 (4.8 to 16.2) | ours |
| The same, according to the judge | 93.6 | 76.1 | +17.6 (14.0 to 21.4) | ours |
| Both out of 48, and ours always chooses, according to the reviewers | 83.9 | 82.4 | +1.5 (-3.1 to 5.9) | tie |
| The same, according to the judge | 94.9 | 89.5 | +5.5 (2.7 to 8.4) | ours |

The picture judge learned from the same collection of drawings as the one that gave part of the reward. With one try it recognises 10.0 out of 100 more of ours than the reviewers do, and of Google's, 0.8. In the last two rows, 11.0 and 7.0: that is 4.0 in favour of ours (-0.5 to 8.6), and the advantage it sees is 5.5.

### Which one they prefer

Blind, with the two endings side by side: 6 AI reviewers and 3 votes per pair.

|  | Pairs | Votes for ours | For sketch-rnn | Our share | Wins |
|---|---|---|---|---|---|
| A single try | 94 | 185 | 97 | 65.6% (56.4 to 74.8) | ours |
| Choosing out of 48, both | 188 | 476 | 87 | 84.5% (79.2 to 89.4) | ours |
| Ours out of 48, theirs with one try | 94 | 225 | 57 | 79.8% (72.0 to 87.2) | ours |

Marked from 0 to 3, blind:

|  | With one try | Choosing out of 48 |
|---|---|---|
| Ours | 1.97 | 2.30 |
| Theirs | 1.46 | 1.38 |
| The person who started it | 1.39 |  |

These reviewers are of the same kind as the ones who gave the marks it practised with: they may be rewarding what it learned to do.

### With our earlier networks

- The third already tied with one try, 77.0 to 75.1, and won out of 48, 81.6 to 70.7. It is in [`nombres-a-ciegas/`](../../../resultados/primer-intento/nombres-a-ciegas/LEEME.md) (in Spanish). If it chose for both, that was a tie too, 84.4 to 83.5: [`mismo-elector/`](../../../resultados/primer-intento/mismo-elector/LEEME.md) (in Spanish).
- The second lost with one try, 55.3 to 77.3 according to the picture judge. Out of 48 it won, 80.3 to 74.5, because it knew how to choose. Those are 752 other beginnings, and they are in [`resultados/sketch-rnn/`](../../../resultados/sketch-rnn/LEEME.md) (in Spanish).
- On those same ones, the third choosing among Google's 48 reached 89.9, and the whole page with it, 89.1: a tie. It is in [`con-la-tercera-red/`](../../../resultados/sketch-rnn/con-la-tercera-red/LEEME.md) (in Spanish).

## How many it makes and which one it keeps

| Attempts | Recognised, out of 100 |
|---|---|
| 1 | 87.8 |
| 4 | 93.1 |
| 16 | 92.4 |
| 32 | 92.8 |
| 48 | 93.7 |
| 64 | 93.1 |
| 48, choosing by the mark alone | 90.9 |
| the ones made by people | 79.1 |

- The judge is another network, with 1,618,016 parameters, trained separately. It only sees a picture of the finished drawing, and it is right on 79.8% of 25,600 drawings made by people.
- From four tries on, this judge sees no further improvement. The page still makes 32 or 48.
- The judge found a fault of ours in an earlier network: when it chose only by the mark it gives itself, some drawings came out pretty but could not be made out. Since then it looks at them again. With the current network, that raises it from 90.9 to 93.7 out of 100.

## What happens when each decision is removed

| Decision | What is measured | With | Without | Unit | Cases |
|---|---|---|---|---|---|
| Memory (a KV cache) | drawings finished per second on a single thread | 165.0 | 6.1 | drawings per second | median of five alternating batches |
| Making several, giving itself a mark and showing one | drawings recognised by a different judge: another network, trained separately, that only sees a picture of the finished drawing | 93.7 | 87.8 | % of drawings another AI recognises | 1,024 |
| The second network, whole, against the first | drawings with at least 1.5 out of 3 in a blind test: the second network, whole, against the first, whole, with the same beginnings, mixed up and without saying which is which | 93 | 40 | % of drawings that do not come out weak | 128 |
| Practising for a reward | on the first try, with the same beginnings: the network that came out of this practice against the same network before practising | 86.5 | 64.6 | % of drawings another AI recognises | 1,024 |
| Rewarding it for not repeating itself too | average difference between the pictures of 16 first tries at the same beginning, with the current network and with the one that repeated itself | 0.43 | 0.36 | of difference between its tries (0, the same drawing; 1, nothing in common) | 256 |
| Its own training program in C++, with gradients written by hand for this network and this processor | the same network (the first one, with 2.6 million parameters), with the same batches of drawings and on the same machine, against the fastest version we managed in PyTorch | 2,046 | 813 | drawings read per second |  |

*Memory (a KV cache).* Your stroke is read only once and every drawing starts from that reading; each one remembers its own part and only computes the new point.

- The processor does about as many multiplications per second in both cases; without the memory, each drawing needs many more. The drawings come out identical, bit for bit: the memory does not change what it draws, only what it costs.
- Measured with the current network, on one server core and with the same engine the page uses, 24 drawings at a time.

*Making several, giving itself a mark and showing one.* It starts several drawings at once, halfway it drops the least promising ones and follows the most promising along several paths. It looks again, in full, at the eight with the best marks, without telling itself what it meant to draw, and lowers the mark of those that not even it recognises.

- It is given the first quarter of each of 1,024 drawings it has not seen, four of each thing, and told what it has to be. "Without" is showing the first attempt.
- They are new beginnings, not used in any test before: they were set aside, along with the rules, before the last practice.
- With four tries as many can already be made out as with 48.
- The same drawings, finished by the people who started them, are recognised 79.1 out of 100 times. The network scoring higher does not mean it draws better: it chooses the most typical ones.
- The judge did not train the network.
- With the previous network, the one that repeated itself most, these same beginnings gave 85.4 on the first try and 91.5 with 48.
- The page starts 48 drawings of its favourite idea on a computer with six cores or more, and 32 on the others and on phones.
- The judge over-credits this network. AI reviewers who just say what they see, blind and on the same 512 beginnings, recognise 83.2 out of 100 with one try and 85.4 with 48: the difference fits within the margin.

*The second network, whole, against the first.* Teaching it what a good drawing is. AI reviewers, not people, marked 39,552 drawings, in four batches. Another network learned to mark like them: with the first two batches it scored the 20.2 million used for learning, and with the rest, 1,252,361 endings by the network itself, which practised with the best ones.

- More than one thing has been removed here: "with" is the second network, the one before practising for a reward, and "without", the first. The marks and the practice, the size (4.4 million parameters, up from 2.6), the time (207 minutes, up from 78), the number of attempts and the way of choosing all change at once, and we do not know how much each contributes.
- They are 32 beginnings of very common things, 16 by people and 16 made for the test, chosen and encrypted by someone who did not train the network (one of them had also come up, at random, in a test by whoever did train it). Each is finished four times.
- Three AI reviewers give the mark: from 1.23 to 2.46 on average. With the two endings side by side, they choose the second network's 359 times out of 384.
- In another blind test, by whoever trained it, with 256 beginnings by people and 161 different things, the improvement is smaller: 443 out of 512, and the weak drawings go down from 57 to 16%.
- What does not improve is being recognised: the judge that only sees the picture goes from 90.6 to 92.2 out of every 100, which with 128 drawings is a tie.
- They are AI reviewers, like the ones that guided it: we have not measured whether people like it better.

*Practising for a reward.* It finishes each beginning 16 times, without choosing, and other networks reward all 16: one that learned what the reviewers like, another that looks at the picture and says what it is, and a copy of itself that guesses it blind. It learns to repeat whatever beats the average of the 16 and to avoid whatever falls short. A brake keeps it from changing too much at once. In the last three runs of that practice, if whoever started the drawing finished it better than that average, it learns from their ending too.

- The judge that examines is not the network that gives the reward, although both learned from the same collection of drawings.
- Blind, AI reviewers choose the one that practised 437 times out of 508 on the first try and 385 out of 505 when choosing out of 48. With 48, the judge goes from 84.6 to 92.7.
- Along the way it found two tricks: an empty box in the middle of the bicycle got it a good mark and, later, three handlebars. It was fixed by marking 1,024 bicycles with those tricks in them. In all, 5,696 more drawings were given marks for this practice: 45,248 with the earlier ones.
- What got worse: its drawings were less varied, and that is what the next decision is about. The average difference between 16 tries at the same beginning dropped from 0.47 to 0.36, and between 16 drawings by people, which do not start from the same beginning, it is 0.61. And 13 of the 256 things lost one drawing in four.
- They are AI reviewers, like the ones that guided it: we have not measured whether people like it better.

*Rewarding it for not repeating itself too.* Of the 16 endings of each beginning, each one is also paid for how different it is from the other 15, going by the picture and by what the network that gives the reward sees in it, but only as far as it can be made out. And so that it had something to vary from, before practising its parameters were mixed with those of the network that had not yet practised for a reward.

- The five conditions for changing networks were written before training, with beginnings nobody had used, and the network was made final before opening them.
- With one try it recovers 63% of the lost variety: before practising for a reward it was 0.47. 225 things end up more varied and 31, less.
- It practised for 119 more minutes, in three runs: 132,000 beginnings and 2.0 million endings of its own.
- An earlier run, with this same reward and a looser hand but without mixing the parameters, varied more and could be made out less, and was thrown away.
- It still varies less than people (0.61, without starting from the same beginning), and some things still come out almost identical: the eye, the knife or the microphone.

*Its own training program in C++, with gradients written by hand for this network and this processor.*

- Median of three alternating rounds, one at a time, on a shared virtual machine and with the same 19,707 drawings: our own program, between 1,765 and 2,283; PyTorch, between 709 and 915.
- We gave PyTorch everything we could find: four processes, torch.compile, bf16 and huge pages. With its built-in attention, scaled_dot_product_attention, it was slower (506).
- The first trainer we wrote in PyTorch, the one we abandoned, gave 482. At first ours came out 5.5 times faster: PyTorch had not been tuned enough.
- The gradients of the two programs are not identical: they differ by a median of 2%.

## Where it fails

- With the whole drawing it gets 18 out of 100 wrong.
- What it recognises worst, with the whole drawing: violin (29 out of 100), potato (38 out of 100), bear (39 out of 100). It mixes them up with things that are drawn almost the same way.
