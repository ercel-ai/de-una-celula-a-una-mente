# The drawer, measured in full

<!-- Written by herramientas/ingles.mjs from the Spanish version. Do not edit by hand. -->

Halfway through a drawing it guesses what it is 54.9% of the time; searching for the closest match among a million, 29.2%. When finishing drawings it beats sketch-rnn, Google's network, if both make 48 and choose one: 80.3 out of every 100 are recognised, and 74.5 of the other's. With a single try Google's wins, as it draws better; ours wins by knowing how to choose. Those who say it draws better than our first network are other AIs, not people.

- [The exam](#the-exam)
- [Against searching for the closest drawing](#against-searching-for-the-closest-drawing)
- [The drawings Google discarded](#the-drawings-google-discarded)
- [What happens when each decision is removed](#what-happens-when-each-decision-is-removed)
- [How many it makes and which one it keeps](#how-many-it-makes-and-which-one-it-keeps)
- [Does it draw better than the first one?](#does-it-draw-better-than-the-first-one)
- [Against sketch-rnn, Google's network](#against-sketch-rnn-googles-network)
  - [Who draws and who chooses](#who-draws-and-who-chooses)
- [Where it fails](#where-it-fails)

All four, in short, in [Results](../RESULTS.md).

![Hits by how much it has seen](../figures/adivina.svg)

## The exam

**Does it guess what it is before you finish drawing it?** 25,600 drawings it has never seen, 100 of each of the 256 things. This measures guessing what it is, not finishing it. They are drawings that Google's game had already accepted. It uses the same 6-bit numbers and the same engine as the page.

| What it has seen | Top-1 (%) | Top-3 (%) |
|---|---|---|
| with 15% of the drawing | 20.0 | 37.8 |
| with 25% of the drawing | 31.2 | 53.0 |
| with 50% of the drawing | 55.7 | 77.5 |
| with 75% of the drawing | 75.8 | 91.3 |
| with 100% of the drawing | 82.2 | 94.7 |

## Against searching for the closest drawing

The rival: searching a million stored drawings for the ones most like what has been drawn so far.

- 5,120 exam drawings per row. 4,000 drawings of each thing, from the same ones the network was trained on, as 28x28-pixel pictures.
- The search keeps the best result of a vote among the 20 or the 50 closest; trusting only the closest one does worse. It is a simple search, not the best possible one.
- The network stores no drawings: it takes up 3.4 MB.

| What it has seen | The network (%) | Searching for the closest (%) |
|---|---|---|
| with 15% of the drawing | 19.9 | 6.9 |
| with 25% of the drawing | 31.7 | 13.2 |
| with 50% of the drawing | 54.9 | 29.2 |
| with 75% of the drawing | 75.8 | 42.5 |
| with 100% of the drawing | 81.9 | 48.8 |

## The drawings Google discarded

The exam only uses drawings that Google's game recognised when they were made. The ones it did not recognise (7 out of every 100) were removed before training. It gets far fewer of those right. 5,120 drawings per row.

| What it has seen | Top-1 (%) | Top-3 (%) |
|---|---|---|
| with 15% of the drawing | 7.5 | 15.3 |
| with 25% of the drawing | 11.2 | 22.5 |
| with 50% of the drawing | 20.0 | 36.3 |
| with 75% of the drawing | 26.4 | 43.5 |
| with 100% of the drawing | 27.8 | 44.2 |

## What happens when each decision is removed

| Decision | What is measured | With | Without | Unit | Cases |
|---|---|---|---|---|---|
| Memory (a KV cache) | drawings finished per second on a single thread | 144.0 | 3.9 | drawings per second | median of five alternating batches |
| Making several, giving itself a mark and showing one | drawings recognised by a different judge: another network, trained separately, that only sees a picture of the finished drawing | 82.1 | 64.7 | % of drawings another AI recognises | 1,024 |
| The whole current network against the first one | drawings with at least 1.5 out of 3 in a blind test: the whole current network against the whole first one, with the same beginnings, mixed together and without saying which is which | 93 | 40 | % of drawings that do not come out weak | 128 |
| Its own training program in C++, with gradients written by hand for this network and this processor | the same network (the first one, with 2.6 million parameters), with the same batches of drawings and on the same machine, against the fastest version we managed in PyTorch | 2,046 | 813 | drawings read per second |  |

*Memory (a KV cache).* Your stroke is read only once and every drawing starts from that reading; each one remembers its own part and only computes the new point.

- The processor does about as many multiplications per second in both cases; without the memory, each drawing needs many more. The drawings come out identical, bit for bit: the memory does not change what it draws, only what it costs.
- Measured on one server core at 2.1 GHz with the same engine the page uses, 24 drawings at a time.

*Making several, giving itself a mark and showing one.* It starts several drawings at once, halfway it drops the least promising ones and follows the most promising along several paths. It looks again, in full, at the eight with the best marks, without telling itself what it meant to draw, and lowers the mark of those that not even it recognises.

- It is given the first quarter of each of 1,024 drawings it has not seen, four of each thing, and told what it has to be. "Without" is showing the first attempt.
- What raises the figure is making several and choosing one. Choosing by the mark alone already takes it from 64.7 to 75.1, but the first one's simple rule raises it more: with this same network, making 32 and keeping the one it recognises best, the judge recognises 89.6 out of every 100. That was measured after the rule was frozen.
- What the new rule does improve is what the reviewers say, and that was measured on other drawings, those of the 32 beginnings of the blind test: they prefer it 309 times out of 380. There the judge recognises almost the same with both rules, 90.6 and 92.2.
- The 1,024 drawings, finished by the people who started them, are recognised by the judge 80.1 out of every 100 times. The network scoring higher does not mean it draws better: it picks the most typical ones.
- The judge did not train the network, but the rule was changed because of it: before, it chose by the mark alone. That was seen on these same 1,024 drawings, so the 82.1 is not independent.
- The page starts 48 drawings of its favourite idea on a computer with six cores or more, and 32 on the others and on phones.

*The whole current network against the first one.* Teaching it what a good drawing is. AI reviewers, not people, marked 39,552 drawings, in four batches. Another network learned to mark like them: with the first two batches it scored the 20.2 million used for learning, and with the rest, 1,252,361 endings by the network itself, which practised on the best.

- Here we did not take one single thing away: “with” is the current network and “without” is the first one. The marks and the practice, the size (4.4 million parameters, up from 2.6), the time (207 minutes, up from 78), the number of attempts and the way of choosing all change at once, and we do not know how much each one contributes.
- They are 32 beginnings of very common things, 16 by people and 16 made for the test, chosen and encrypted by someone who did not train the network (one of them had also come up, at random, in a test by whoever did train it). Each is finished four times.
- The conditions for calling it better were written before the network existed.
- Three AI reviewers give the marks: from 1.23 to 2.46 on average. With the two endings side by side, they choose the current one 359 times out of 384.
- In another blind test, by whoever trained it, with 256 beginnings by people and 161 different things, the improvement is smaller: 443 out of 512, and the weak drawings go down from 57 to 16%.
- What does not improve is being recognised: the judge that only sees the picture goes from 90.6 to 92.2 out of every 100, which with 128 drawings is a tie.
- What it draws worst is bicycles.
- They are AI reviewers, like the ones that guided it: we have not measured whether people like it better.

*Its own training program in C++, with gradients written by hand for this network and this processor.*

- Median of three alternating rounds, one at a time, on a shared virtual machine and with the same 19,707 drawings: our own program, between 1,765 and 2,283; PyTorch, between 709 and 915.
- We gave PyTorch everything we could find: four processes, torch.compile, bf16 and huge pages. With its built-in attention, scaled_dot_product_attention, it was slower (506).
- The first trainer we wrote in PyTorch, the one we abandoned, gave 482. At first ours came out 5.5 times faster: PyTorch had not been tuned enough.
- The gradients of the two programs are not identical: they differ by a median of 2%.

## How many it makes and which one it keeps

| Attempts | Choosing as the page does: with its own mark (%) | Keeping the one it recognises best on rereading (%) |
|---|---|---|
| 1 | 64.7 | 61.1 |
| 4 | 79.5 | 79.0 |
| 16 | 79.7 | 87.2 |
| 32 | 82.0 | 89.6 |
| 48 | 82.1 |  |
| 64 | 84.1 | 90.7 |
| the ones made by people | 80.1 |  |

- The judge is another network, with 1,618,016 parameters, trained separately. It only sees a picture of the finished drawing, and it is right on 79.8% of 25,600 drawings made by people.
- The judge found a mistake of ours: when choosing only by the mark the network gives itself, some drawings looked pretty but were hard to recognise. Now it looks at them again too: from 75.1 to 82.1 out of every 100.
- With a single attempt there is nothing to choose: there the two columns differ only by chance.

## Does it draw better than the first one?

According to AI reviewers, yes. There are two blind tests, with different beginnings.

|  | 32 encrypted beginnings, of very common things | 256 beginnings by people, of 161 things |
|---|---|---|
| Who prepared it | another session, which did not train it | whoever trained it, with the network already final |
| They choose the current one, side by side | 359 of 384 | 443 of 512 |
| Weak drawings (average mark below 1.5) | from 60 to 7% | from 57 to 16% |
| Average mark, from 0 to 3 | from 1.23 to 2.46 | from 1.34 to 2.15 |

The reviewers are AI, like the ones that guided it. The conditions, the votes and what this test does not prove are in [`resultados/a-ciegas/`](../../../resultados/a-ciegas/RESULTADO.md) (in Spanish).

## Against sketch-rnn, Google's network

- It is the public reference network for finishing drawings (Ha and Eck, 2017).
- Google published one per thing: the 94 in common add up to 234,492,202 parameters. Ours is a single one for 256 things, with 4,427,020.
- Both are given the same 752 beginnings by people, the first quarter of the stroke, and are told what it is.

How many finished drawings the picture judge recognises, out of every 100, with the 95% margin of the difference:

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

Marked from 0 to 3, blind:

|  | With one try | Choosing out of 48 |
|---|---|---|
| Ours | 1.40 | 1.98 |
| Theirs | 1.64 | 1.52 |
| The person who started it | 1.53 |  |

Of the marks given to the drawings ours shows, 32% are poor, a 0 or a 1.

- Of their 94 networks, 40 are large, with 4.3 million parameters, and 54 small, with 1.1.
- Where theirs is one of the large ones, with both choosing out of 48, 82.8 of ours and 79.7 of theirs are recognised: 3.1 more, from -3.8 to 9.7, which is already a tie.
- The rules were written before measuring, and sketch-rnn's settings were searched in its favour, with the same judge that decides.

### Who draws and who chooses

Measured afterwards, at the request of whoever reviewed the test. The 48 endings of each network, chosen in several ways; how many are recognised, out of every 100:

| Who chooses, out of 48 | Ours draws | sketch-rnn draws |
|---|---|---|
| Nobody: any one of them | 55.3 | 73.9 |
| The probability it gave to each point, like sketch-rnn | 55.2 | 74.5 |
| The mark ours gives | 69.0 | 86.4 |
| The mark ours gives and whether it recognises it, like the page | 81.0 | 90.2 |
| Ours, only by whether it recognises it | 87.8 | 91.2 |

- Stroke by stroke theirs draw better: each one learned a single thing. Ours wins at choosing. The mark alone would not be enough: 69, against 74.5 for Google's. What puts it ahead is looking at the drawings again to see whether it recognises them.
- Here ours finishes its 48 drawings; on the page it drops the least promising ones halfway, and that is why it is 81 and not 80.3. And sketch-rnn draws its 48 with more randomness than its single attempt: that is why one picked at random gives 73.9 and not 77.3.
- With Google's drawings chosen by ours, 9.8 more out of every 100 are recognised (from 5.1 to 14.8) than on the page, where it is 80.3.
- The probability score is, for each network, the one that suits it best of the three tried.
- Only the picture judge says so. The reviewers have not seen these drawings.

Everything that may tip the balance one way or the other, and the drawings, in [`resultados/sketch-rnn/`](../../../resultados/sketch-rnn/LEEME.md) (in Spanish).

## Where it fails

- With the whole drawing it gets 18 out of 100 wrong.
- What it recognises worst, with the whole drawing: bear (32 out of 100), jumper (33 out of 100), violin (36 out of 100). It mixes them up with things that are drawn almost the same way.
