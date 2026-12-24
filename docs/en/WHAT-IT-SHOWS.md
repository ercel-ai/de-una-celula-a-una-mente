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

**The serious rival is a good hand-written rule.** The first one looks a single step ahead, taking ground from the prey and closing in, and wins 464. Another one, written later for a larger world, also looks at how the prey will answer: it wins between 465 and 476, depending on how it is tuned. The 476 is the best of the four settings that have been through this exam, and one of the two best out of the 21 settings tried in other worlds. At 3 games from the network, it is a tie. In 30 other worlds that version wins 464 and the network, 477, and there it no longer is. What the network and the search add is that last stretch. They are also faster than the first one: 14.4 seconds to the catch, against 17.9. The other takes 15.4, and that difference could be chance.

**The network was never told that rule, but it is handed the fact it relies on:** how much ground the prey has left. To measure its weight, others were trained from scratch with the same recipe, with that fact and without it. <!--terreno-->The networks that get the fact win 479, 473, 480 and 480 games out of 480; the ones that do not, 409, 415 and 398.<!--/terreno--> So it helps. Without it the network still hunts, but it wins fewer games than the hand-written rule, which does use it.

**The game is small and can be solved outright** by sheer computation, about 140 million positions per world. That solution is here too: it drives the prey and grades the exam. The network was not trained on it, although a test with it is what led us to hand the network the ground.

The build that runs on the page, WebAssembly with rounded weights to cut the download, wins 476 in the same exam.

**And if it cannot be solved?** In a world almost three times as large, with six hunters and a prey three times as fast, it would take thousands of trillions of positions. Another network was trained from scratch for that. Here the gap is wider: it catches <!--grande-red-->211 of 240<!--/grande-red-->, and the best rule we have managed to write, sought and tuned on purpose to make it hard, <!--grande-regla-->173<!--/grande-regla-->. Two warnings. The prey is not perfect: the same network moves it, with fewer futures. And there is a limit: in worlds of 34 by 20 squares they tie, 17 to 15 out of 32 games, and in those of 42 by 26 the rule wins, 9 to 1 ([every measurement](results/the-hunter.md#in-a-world-we-cannot-solve)).

![Who hunts in a world we cannot solve](figures/grande.svg)

## Taking the decisions away, one at a time

![With and without each decision](figures/quitar.svg)

## The walker: the heading travels through the body

It is one network of 8,690 parameters copied into every body part. Only the centre is told where to go. The legs find out because each part reads the memory of the parts it touches, so the heading travels down segment by segment to the feet. Cut that wire and all 192 bodies in the exam stop.

It was not always so: in the first version the messages were useless, and our own control showed it. The design was changed and trained again. The story is in [What went wrong](WHAT-WENT-WRONG.md#the-messages-were-useless).

**Walking, getting up and putting itself back together do not call for a network.** Two hand-written gaits that take turns, one while upright and the other while tipped over, go at 1.04 metres per second and get up 189 times out of 192. The network goes at 0.9 and gets up 184. The gaits run without action noise, because noise hinders them; with the noise the network has, 0.95 and 187. <!--anda-->And the one on the page is a good run, the best of four: trained three more times from scratch, it goes at 0.68, 0.75 and 0.69.<!--/anda--> With one more formula for the loose legs they always put themselves back together, in 9.6 seconds; the network, in 6.7.

**What the network does and the formulas do not** is manage without a shared clock and without every leg knowing the heading and which legs are missing, with the same numbers in every part. The centre is also told how many legs it has left, but not which ones, and the first segment of a loose leg, where its body is.

**Its body can be changed.** With a single centre and up to twelve legs it walks without any more practice. With several centres, only one sees the light, and it has to tell the others: for that it practised for 28 more minutes, with bodies of up to four. Out of 192 randomly drawn bodies it walks in 167. Before that practice, in 30, and of the 159 with several centres, in only 5; with the messages cut, in none. With six centres in a row, which it never practised, it walks in 190 out of 192. The formula can do it too, if it gets one more line that repeats the heading from centre to centre: with no action noise, 179 of the drawn ones and all 192 with six centres. With all the legs on the same side it cannot: 1 out of 192. And with only three legs, which it did practise, 52.

## The drawer: it learns what a good drawing is

**Fast and small.** It takes 3.4 MB, almost all of it at 6 bits per weight (4.6 on the page, which carries them as text) and makes 144 drawings per second on a single server core, on its own C engine. Without caching what it has already read it would make 3.9. With the first network, the purpose-built trainer was 2.5 times faster than the best PyTorch version we could get, on the same machine.

**It learns from marks.** The first one we trained guessed well and drew poorly. This one also learned what a good drawing is, from the marks that AI reviewers, not people, gave to 39,552 drawings, and practised on its own endings. It gives itself a mark: it starts 48 drawings, drops the least promising ones, looks again at the best eight and shows one.

**Does choosing help?** With several to choose from, a separate network that only sees the picture recognises 82% of its drawings; if it showed the very first one it makes, 65%. The mark is not the best way to get that: making 32 and simply keeping the one it recognises best would give 89.6%.

**Does it draw better than the first one?** In a blind test whose conditions were written before it existed, other AI reviewers prefer it 359 times out of 384, and weak drawings drop from 60% to 7%. Those are 32 beginnings of very common things; in another test, run by whoever trained it, with 256 by people and of many more things, they drop from 57% to 16%. It is not recognised more often than the first one, that is a tie: according to those reviewers, the drawings are better made. The size, the marks, the practice and the way of choosing all changed at once, and we do not know how much each contributes.

**And against Google's?** sketch-rnn, from 2017, is the public reference network for finishing drawings: one per thing, 94 in common, 234 million parameters in all. Ours is a single one, with 4.4. With the rules written before measuring and 752 beginnings by people, on the first try Google's wins: 77% of its drawings are recognised and 55% of ours. Choosing out of 48, the way the page works, ours wins, 80 to 74. And against the best mode of theirs, which is not to choose, 80 to 77: a tie. The AI reviewers, blind, say the same in those three cases. On the 40 things where Google's network is one of the large ones, with 4.3 million parameters, with both choosing out of 48 almost as many are recognised, 83 to 80, and that is another tie; the reviewers still prefer ours, 157 votes to 83.

**Does it win because it draws better?** No: because it chooses better. If ours chooses among Google's 48 drawings, 90 out of 100 are recognised, ten more than when it chooses among its own. Stroke by stroke Google's networks draw better. What ours does better is see which of the 48 can be recognised, and not by its mark alone, which is not enough to win: by looking at them again. That is what the picture judge says; the reviewers were not asked. [The rules, the votes, the drawings and this control](../../resultados/sketch-rnn/LEEME.md) (in Spanish).

## The writer: it holds on after a wound

It stores no image: 8,320 shared parameters and 128 more per letter. Each cell only sees its eight neighbours. It is trained by breaking letters and keeping them alive from one training step to the next.

**Breaking them in training helps.** In the exam, tearing a piece off leaves 60% of the target letter; 100 steps later the match is 80%. For the one that only practised growing, 55%. To see what each part adds, three networks were compared earlier, at training step 30,000. Practising everything, 79%. Kept alive but never broken, 69%. With neither, 53%.

![What happens when a piece of the letter is torn off](figures/repara.svg)

**It did not learn to last: that is a hand-written rule.** Each cell falls asleep 90 steps after being born, or after its light jumps, and stops changing. Nobody tells it about the wound. So after 1,900 steps the match is still 80%, and 94 out of 100 are recognised; when just wounded it was 91. Without the rule the letter slowly deforms and falls to 65%. The rule does not heal, and is not enough by itself: with it, the network that only practised growing keeps deteriorating before it falls asleep and drops from 55% to 45%. We tried four times to have the network learn to last that long, and it did not work.

**A single number leaves it blank.** To write "ercel" it uses 8,832. Without number 6,204 none of 256 letters comes out. That number does not know it all: it holds back a brake, a neuron that takes light away from the cell and has to stay quiet until the cell is almost fully lit. With the whole neuron removed none comes out blank, although they come out worse: 206 are recognised. The two networks we trained again from scratch each came up with their own. With another 3,095 switched off at once, found by search, the letters also come out worse, but all of them are recognised. Picked at random, it does not write; and removing the smallest ones, which is the usual way, 38 are recognised ([`entrenamiento/poda/`](../../entrenamiento/poda/LEEME.md), in Spanish).

**Trained twice more from scratch** up to step 30,000, it comes out much the same after 100 steps, 77% both times. The end, without falling asleep, varies more from run to run: 70% and 71%, and ours, at that same training step, 63%. What came later, up to step 51,000, and the comparison networks have been trained only once.

## Trained again

The writer, 100 steps after the wound, and the hunter, imagining 1,200 futures, come out much the same every time. What evens out the hunter is imagining: those same networks, without it, win between 38 and 106 of 480. The walker does not come out the same: the one on the page is the fastest of the four. The drawer and the network for the large world have been trained only once.

![What changes from one training run to another](figures/repetir.svg)

## How they learn

![What they learn](figures/aprender.svg)

The jump in the writer's curve at training step 5,000 is when its letters start being damaged. The walker's drop at minute 35 is when the legs stop being told where to go.
