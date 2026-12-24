# What it shows and what it does not

Each of the four is compared with the best we could do without it, or without the decision that sets it apart. The figures come from the same data as [RESULTS.md](RESULTS.md).

## The hunter: is it just brute force?

It plays against a prey that is twice as fast and follows the exact solution of the game, which is also computed here. Same 480 games in every row:

<!--cuadro-->
| Who decides | Wins, out of 480 | Average time, when it wins |
| --- | --- | --- |
| Nobody: they run straight at it | 0 |  |
| The network, no search, each body on its own | 38 | 29.7 s |
| 1,200 blind futures, no network and no rule | 0 |  |
| 1,200 futures with a similar hand-written rule | 440 | 22.7 s |
| The same, with the rule tuned and also saying which moves to look at first | 462 | 18 s |
| The network looking a single step ahead, all three at once | 447 | 22.3 s |
| A hand-written rule, also looking a single step ahead | 464 | 17.9 s |
| **1,200 futures with the trained network** | 479 | 14.4 s |
<!--/cuadro-->

A future is one simulation of the search, as in AlphaZero: it goes a few moves ahead, reaches a new position, and the network says what it expects from it. No rollouts to the end of the game.

**Searching blind wins none.** With 1,200 futures and nothing to evaluate them, 0. With a hand-written rule evaluating them, 440, and 462 if the rule also says which moves to look at first.

**The network without search falls short.** It wins 38 if each body chooses on its own, and 447 if it is allowed to compare every joint move of the three, looking a single step ahead.

**The serious rival is a good hand-written rule**, which also looks a single step ahead: take ground from the prey and close in. It wins 464. What the network and the search add is the last stretch: they lose one game in 480 instead of 16, and catch the prey in 14.4 seconds instead of 17.9.

**The network was never told that rule, but it is handed the fact it relies on:** how much ground the prey has left. To measure its weight, others were trained from scratch with the same recipe, with that fact and without it. <!--terreno-->The networks that get the fact win 479, 473, 480 and 480 games out of 480; the ones that do not, 409, 415 and 398.<!--/terreno--> So it helps. Without it the network still hunts, but it wins fewer games than the hand-written rule, which does use it.

**The game is small and can be solved outright** by sheer computation, about 140 million positions per world. That solution is here too: it drives the prey and grades the exam. The network was not trained on it, although a test with it is what led us to hand the network the ground.

The build that runs on the page, WebAssembly with rounded weights to cut the download, wins 476 in the same exam.

## Taking the decisions away, one at a time

![With and without each decision](figures/quitar.svg)

## The walker: the heading travels through the body

It is one network of 8,690 parameters copied into every body part. Only the centre is told where to go. The legs find out because each part reads the memory of the parts it touches, so the heading travels down segment by segment to the feet. Cut that wire and all 192 bodies in the exam stop.

It was not always so: in the first version the messages were useless, and our own control showed it. The design was changed and trained again. The story is in [What went wrong](WHAT-WENT-WRONG.md#the-messages-were-useless).

**Walking, getting up and putting itself back together do not call for a network.** Two hand-written gaits that take turns, one while upright and the other while tipped over, go at 1.04 metres per second and get up 189 times out of 192. The network goes at 0.9 and gets up 184. The gaits have no action noise, which hinders them; with the noise the network has, 0.95 and 187. <!--anda-->And the one on the page is a good run, the best of four: trained three more times from scratch, it goes at 0.68, 0.75 and 0.69.<!--/anda--> With one more formula for the loose legs they always put themselves back together, in 9.6 seconds; the network, in 6.7.

**What the network does and the formulas do not** is manage without a shared clock and without every leg knowing the heading and which legs are missing, with the same numbers in every part. The centre is also told how many legs it has left, but not which ones, and the first segment of a loose leg, where its body is.

**Its body can be changed without training it any further.** It walks in 169 out of 192 randomly drawn bodies it never practised, with up to four centres, all of them told the heading, and twelve legs. The formula, with its clues, in 179. With all the legs on the same side it cannot: 1 out of 192. And with only three legs, which it did practise, 52.

## The drawer: it learns what a good drawing is

**Fast and small.** It takes 3.4 MB, almost all of it at 6 bits per weight (4.6 on the page, which carries them as text) and makes 144 drawings per second on a single server core, on its own C engine. Without caching what it has already read it would make 3.9. With the first network, the purpose-built trainer was 2.5 times faster than the best PyTorch version we could get, on the same machine.

**It learns from marks.** The first one we trained guessed well and drew poorly. This one also learned what a good drawing is, from the marks that AI reviewers, not people, gave to 39,552 drawings, and practised on its own endings. It gives itself a mark: it starts 48 drawings, drops the least promising ones, looks again at the best eight and shows one.

**Does choosing help?** With several to choose from, a separate network that only sees the picture recognises 82% of its drawings; if it showed the very first one it makes, 65%. The mark is not the best way to get that: making 32 and simply keeping the one it recognises best would give 89.6%.

**Does it draw better than the first one?** In a blind test whose conditions were written before it existed, other AI reviewers prefer it 359 times out of 384, and weak drawings drop from 60% to 7%. Those are 32 beginnings of very common things; in another test, run by whoever trained it, with 256 by people and of many more things, they drop from 57% to 16%. It is not recognised more often than the first one, that is a tie: according to those reviewers, the drawings are better made. The size, the marks, the practice and the way of choosing all changed at once, and we do not know how much each contributes.

## The writer: it holds on after a wound

It stores no image: 8,320 shared parameters and 128 more per letter. Each cell only sees its eight neighbours. It is trained by breaking letters and keeping them alive from one training step to the next.

**Breaking them in training helps.** In the exam, tearing a piece off leaves 60% of the target letter; 100 steps later the match is 79%. Trained the same way but without the breaking, 69%. Without either, 53%.

![What happens when a piece of the letter is torn off](figures/repara.svg)

**Over many more steps they all deform.** After 1,900 the match is 63%, little more than what the wound left. In other words, it holds on, it does not improve: 89 out of 100 are recognised when just wounded, and 81 at the end. For the other two networks, 76 and 29.

**Trained twice more from scratch**, it comes out much the same after 100 steps, 77% both times. The end varies more from run to run: 70% and 71%, with 88 out of 100 recognised. The other two networks have only been trained once.

## How they learn

![What they learn](figures/aprender.svg)

The jump in the writer's curve at training step 5,000 is when its letters start being damaged. The walker's drop at minute 35 is when the legs stop being told where to go.
