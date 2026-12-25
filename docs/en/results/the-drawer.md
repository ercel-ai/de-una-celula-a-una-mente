# The drawer, measured in full

<!-- Written by herramientas/ingles.mjs from the Spanish version. Do not edit by hand. -->

From half a drawing it guesses what it is 55.1% of the time; searching a million for the closest match, 29.2%. At finishing drawings it beats sketch-rnn, Google's network, if both make 48 and choose one: reviewers who just say what they see get 81.6 out of 100 of ours right and 70.7 of theirs. With a single try it is a tie, 77 and 75.1. The ones saying that it draws better than our earlier networks are other AIs, not people.

- [The exam](#the-exam)
- [Against searching for the closest drawing](#against-searching-for-the-closest-drawing)
- [The drawings Google discarded](#the-drawings-google-discarded)
- [What happens when each decision is removed](#what-happens-when-each-decision-is-removed)
- [How many it makes and which one it keeps](#how-many-it-makes-and-which-one-it-keeps)
- [Does it draw better than the two before it?](#does-it-draw-better-than-the-two-before-it)
  - [The current one against the second](#the-current-one-against-the-second)
  - [The second against the first](#the-second-against-the-first)
- [Against sketch-rnn, Google's network](#against-sketch-rnn-googles-network)
  - [Whether what they finish is recognised](#whether-what-they-finish-is-recognised)
  - [Which one they prefer](#which-one-they-prefer)
  - [With the previous network](#with-the-previous-network)
- [Where it fails](#where-it-fails)

All four, in short, in [Results](../RESULTS.md).

![Hits by how much it has seen](../figures/adivina.svg)

## The exam

**Does it guess what it is before you finish drawing it?** 25,600 drawings it has never seen, 100 of each of the 256 things. This measures guessing what it is, not finishing it. They are drawings that Google's game had already accepted. It uses the same 6-bit numbers and the same engine as the page.

| What it has seen | Top-1 (%) | Top-3 (%) |
|---|---|---|
| with 15% of the drawing | 20.2 | 37.9 |
| with 25% of the drawing | 31.5 | 53.0 |
| with 50% of the drawing | 55.9 | 77.7 |
| with 75% of the drawing | 76.2 | 91.5 |
| with 100% of the drawing | 82.9 | 94.9 |

## Against searching for the closest drawing

The rival: searching a million stored drawings for the ones most like what has been drawn so far.

- 5,120 exam drawings per row. 4,000 drawings of each thing, from the same ones the network was trained on, as 28x28-pixel pictures.
- The search keeps the best result of a vote among the 20 or the 50 closest; trusting only the closest one does worse. It is a simple search, not the best possible one.
- The network stores no drawings: it takes up 3.4 MB.

| What it has seen | The network (%) | Searching for the closest (%) |
|---|---|---|
| with 15% of the drawing | 20.4 | 6.9 |
| with 25% of the drawing | 32.2 | 13.2 |
| with 50% of the drawing | 55.1 | 29.2 |
| with 75% of the drawing | 76.2 | 42.5 |
| with 100% of the drawing | 82.1 | 48.8 |

## The drawings Google discarded

The exam only uses drawings that Google's game recognised when they were made. The ones it did not recognise (7 out of every 100) were removed before training. It gets far fewer of those right. 5,120 drawings per row.

| What it has seen | Top-1 (%) | Top-3 (%) |
|---|---|---|
| with 15% of the drawing | 7.4 | 15.3 |
| with 25% of the drawing | 11.2 | 22.3 |
| with 50% of the drawing | 19.8 | 36.9 |
| with 75% of the drawing | 26.6 | 43.3 |
| with 100% of the drawing | 28.1 | 44.9 |

## What happens when each decision is removed

| Decision | What is measured | With | Without | Unit | Cases |
|---|---|---|---|---|---|
| Memory (a KV cache) | drawings finished per second on a single thread | 144.0 | 3.9 | drawings per second | median of five alternating batches |
| Making several, giving itself a mark and showing one | drawings recognised by a different judge: another network, trained separately, that only sees a picture of the finished drawing | 92.7 | 86.5 | % of drawings another AI recognises | 1,024 |
| The second network, whole, against the first | drawings with at least 1.5 out of 3 in a blind test: the second network, whole, against the first, whole, with the same beginnings, mixed up and without saying which is which | 93 | 40 | % of drawings that do not come out weak | 128 |
| Practising for a reward | on the first try, with the same beginnings: the current network against the same network before this practice | 86.5 | 64.6 | % of drawings another AI recognises | 1,024 |
| Its own training program in C++, with gradients written by hand for this network and this processor | the same network (the first one, with 2.6 million parameters), with the same batches of drawings and on the same machine, against the fastest version we managed in PyTorch | 2,046 | 813 | drawings read per second |  |

*Memory (a KV cache).* Your stroke is read only once and every drawing starts from that reading; each one remembers its own part and only computes the new point.

- The processor does about as many multiplications per second in both cases; without the memory, each drawing needs many more. The drawings come out identical, bit for bit: the memory does not change what it draws, only what it costs.
- Measured with the second network, on a server core at 2.1 GHz and with the same engine the page uses, 24 drawings at a time.

*Making several, giving itself a mark and showing one.* It starts several drawings at once, halfway it drops the least promising ones and follows the most promising along several paths. It looks again, in full, at the eight with the best marks, without telling itself what it meant to draw, and lowers the mark of those that not even it recognises.

- It is given the first quarter of each of 1,024 drawings it has not seen, four of each thing, and told what it has to be. "Without" is showing the first attempt.
- They are new beginnings, not used in any test before: they were set aside, along with the rules, before the last practice.
- With four tries as many can already be made out as with 48.
- The same drawings, finished by the people who started them, are recognised 79.8 out of 100 times. The network scoring higher does not mean it draws better: it chooses the most typical ones.
- The judge did not train the network.
- With the previous network, these same beginnings gave 64.6 on the first try and 84.6 with 48.
- The page starts 48 drawings of its favourite idea on a computer with six cores or more, and 32 on the others and on phones.

*The second network, whole, against the first.* Teaching it what a good drawing is. AI reviewers, not people, marked 39,552 drawings, in four batches. Another network learned to mark like them: with the first two batches it scored the 20.2 million used for learning, and with the rest, 1,252,361 endings by the network itself, which practised with the best ones.

- More than one thing has been removed here: "with" is the second network, the one before practising for a reward, and "without", the first. The marks and the practice, the size (4.4 million parameters, up from 2.6), the time (207 minutes, up from 78), the number of attempts and the way of choosing all change at once, and we do not know how much each contributes.
- They are 32 beginnings of very common things, 16 by people and 16 made for the test, chosen and encrypted by someone who did not train the network (one of them had also come up, at random, in a test by whoever did train it). Each is finished four times.
- The conditions for calling it better were written before the network existed.
- Three AI reviewers give the mark: from 1.23 to 2.46 on average. With the two endings side by side, they choose the second network's 359 times out of 384.
- In another blind test, by whoever trained it, with 256 beginnings by people and 161 different things, the improvement is smaller: 443 out of 512, and the weak drawings go down from 57 to 16%.
- What does not improve is being recognised: the judge that only sees the picture goes from 90.6 to 92.2 out of every 100, which with 128 drawings is a tie.
- What came out worst was bicycles: practising for a reward fixes that.
- They are AI reviewers, like the ones that guided it: we have not measured whether people like it better.

*Practising for a reward.* It finishes each beginning 16 times, without choosing, and other networks reward all 16: one that learned what the reviewers like, another that looks at the picture and says what it is, and a copy of itself that guesses it blind. It learns to repeat whatever beats the average of the 16 and to avoid whatever falls short. A brake keeps it from changing too much at once. In the last three runs, if whoever started the drawing finished it better than that average, it learns from their ending too.

- The five conditions for changing networks were written before training, and the beginnings were set aside at the same time.
- The judge that examines is not the network that gives the reward, although both learned from the same collection of drawings.
- Blind, AI reviewers choose the new one 437 times out of 508 on the first try and 385 out of 505 when choosing out of 48. With 48, the judge goes from 84.6 to 92.7.
- Eight reviewers who just say what they see, blind and over 94 things, recognise on the first try 76 out of 100 of the new one's and 48 of the previous one's.
- It practised for 2 h 29 min more: 180,000 beginnings and 2.8 million endings of its own.
- Along the way it found two tricks: an empty box in the middle of the bicycle got it a good mark and, later, three handlebars. It was fixed by marking 1,024 bicycles with those tricks in them. In all, 5,696 more drawings were given marks for this practice: 45,248 with the earlier ones.
- Out of 40 bicycles, the judge now recognises 36 on the first try, up from 17; out of 40 cars, 39, up from 28; out of 40 dragons, 30, up from 3.
- What gets worse: its drawings are less varied. The average difference between 16 tries at the same beginning drops from 0.47 to 0.36, and between 16 drawings by people, which do not start from the same beginning, it is 0.61. And 13 of the 256 things lose one drawing in four.
- They are AI reviewers, like the ones that guided it: we have not measured whether people like it better.

*Its own training program in C++, with gradients written by hand for this network and this processor.*

- Median of three alternating rounds, one at a time, on a shared virtual machine and with the same 19,707 drawings: our own program, between 1,765 and 2,283; PyTorch, between 709 and 915.
- We gave PyTorch everything we could find: four processes, torch.compile, bf16 and huge pages. With its built-in attention, scaled_dot_product_attention, it was slower (506).
- The first trainer we wrote in PyTorch, the one we abandoned, gave 482. At first ours came out 5.5 times faster: PyTorch had not been tuned enough.
- The gradients of the two programs are not identical: they differ by a median of 2%.

## How many it makes and which one it keeps

| Attempts | Recognised, out of 100 |
|---|---|
| 1 | 86.5 |
| 4 | 92.7 |
| 16 | 92.4 |
| 32 | 91.8 |
| 48 | 92.7 |
| 64 | 92.2 |
| 48, choosing by the mark alone | 89.9 |
| the ones made by people | 79.8 |

- The judge is another network, with 1,618,016 parameters, trained separately. It only sees a picture of the finished drawing, and it is right on 79.8% of 25,600 drawings made by people.
- From four tries on, this judge sees no further improvement. The page still makes 32 or 48.
- The judge found a fault of ours in the previous network: when it chose only by the mark it gives itself, some drawings came out pretty but could not be made out. Since then it looks at them again. With the current network, that raises it from 89.9 to 92.7 out of 100.

## Does it draw better than the two before it?

Better than the second, yes, according to the picture judge and to AI reviewers. It has not been compared with the first. The second was: the reviewers prefer it, but the picture judge recognises them almost equally, a tie. The reviewers are of the same kind as the ones that guided it: no person has voted.

### The current one against the second

It is the same network before and after practising for a reward, with 1,024 beginnings that neither had seen. The reviewers voted on 256 of them, one per thing, twice in each case. In brackets, the 95% margin:

|  | The second | The current one | Difference |
|---|---|---|---|
| With one try, recognised out of 100 | 64.6 | 86.5 | +22 (18.7 to 25.3) |
| With one try, the reviewers' votes | 71 | 437 | 86% (81.9 to 89.8) for the current one |
| Choosing out of 48, recognised out of 100 | 84.6 | 92.7 | +8.1 (5.9 to 10.4) |
| Choosing out of 48, the reviewers' votes | 120 | 385 | 76.2% (71.1 to 81.1) for the current one |

- Its drawings are less varied: the average distance between 16 endings of the same beginning drops from 0.47 to 0.36. Starting from different beginnings of the same thing, its drawings are 0.52 apart; those of the previous one, 0.59, and those by people, 0.61.
- With one try, 143 of the 256 things go up and 13 go down.
- The five conditions for changing networks, written beforehand, the votes and the drawings, in [`resultados/primer-intento/`](../../../resultados/primer-intento/LEEME.md) (in Spanish).

### The second against the first

The second is the one that learned from the reviewers' marks and practised without a reward. They are two blind tests with different beginnings.

|  | 32 encrypted beginnings, of very common things | 256 beginnings by people, of 161 things |
|---|---|---|
| Who prepared it | another session, which did not train it | whoever trained it, with the network already final |
| They choose the second, side by side | 359 of 384 | 443 of 512 |
| Weak drawings (average mark below 1.5) | from 60 to 7% | from 57 to 16% |
| Average mark, from 0 to 3 | from 1.23 to 2.46 | from 1.34 to 2.15 |

The conditions, the votes and what this test does not prove, in [`resultados/a-ciegas/`](../../../resultados/a-ciegas/RESULTADO.md) (in Spanish).

## Against sketch-rnn, Google's network

- It is the public reference network for finishing drawings (Ha and Eck, 2017).
- Google published one per thing: the 94 in common add up to 234,492,202 parameters. 40 are large, with 4.3 million, and 54, small, with 1.1. Ours is a single one for 256 things, with 4,427,020.
- Both are given the same 752 beginnings by people, the first quarter of the stroke, and are told what thing it is. The picture judge looks at them all. The reviewers who say what they see, at the 752 with a single try and at 376 out of 48.

**Choosing out of 48, ours wins, however it is measured. With one try, a tie:** the picture judge and the votes say ours is better, but when the reviewers have to say what they see, they recognise the two almost equally often.

### Whether what they finish is recognised

Out of 100, with the 95% margin of the difference:

|  | Ours | sketch-rnn | Difference | Wins |
|---|---|---|---|---|
| One try, according to reviewers who say what they see | 77.0 | 75.1 | +1.9 (-2.4 to 6.1) | tie |
| One try, according to the picture judge | 84.2 | 76.5 | +7.7 (2.8 to 12.8) | ours |
| Both out of 48, according to reviewers who say what they see | 81.6 | 70.7 | +10.9 (4.8 to 17) | ours |
| Both out of 48, according to the picture judge | 93.0 | 74.5 | +18.5 (14.1 to 23) | ours |
| Ours out of 48, theirs in its best mode, according to the judge | 93.0 | 76.5 | +16.5 (11.6 to 21.5) | ours |

The picture judge learned from the same collection of drawings as the one that gave part of the reward. It recognises more of ours than the reviewers do: +7.2 (2.4 to 12.2) out of 100. But it also does so with the previous network, which did not practise with it, +9 (3.7 to 14.6), and with people's drawings, +7.7 (1.3 to 14.1). That is why, with one try, what the reviewers say is what counts. The briefs and the answers are in [`nombres-a-ciegas/`](../../../resultados/primer-intento/nombres-a-ciegas/LEEME.md) (in Spanish).

### Which one they prefer

Three AI reviewers, blind, with the two endings side by side. They are 94 pairs with a single try, 188 out of 48 and 94 with theirs in its best mode:

|  | Votes for ours | For sketch-rnn | Our share | Wins |
|---|---|---|---|---|
| A single try | 179 | 103 | 63.5% (53.9 to 72.7) | ours |
| Choosing out of 48, both | 491 | 73 | 87.1% (81.9 to 91.8) | ours |
| Ours out of 48, theirs in its best mode | 211 | 71 | 74.8% (66.3 to 82.6) | ours |

Marked from 0 to 3, blind:

|  | With one try | Choosing out of 48 |
|---|---|---|
| Ours | 2.05 | 2.42 |
| Theirs | 1.50 | 1.30 |
| The person who started it | 1.35 |  |

These reviewers are of the same kind as the ones who gave the marks it practised with: they may be rewarding what it learned to do.

### With the previous network

- With one try Google's won, 77.3 to 55.3. With 48 ours won, 80.3 to 74.5, because it knew how to choose.
- When our network chose among Google's 48 drawings, 90.2 out of 100 were recognised. With the current one it has not been measured.
- Those are 752 other beginnings. Everything is in [`resultados/sketch-rnn/`](../../../resultados/sketch-rnn/LEEME.md) (in Spanish).

## Where it fails

- With the whole drawing it gets 17 out of 100 wrong.
- What it recognises worst, with the whole drawing: bear (24 out of 100), potato (36 out of 100), violin (36 out of 100). It mixes them up with things that are drawn almost the same way.
