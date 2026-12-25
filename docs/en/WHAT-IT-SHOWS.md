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

**And if it cannot be solved?** In a world almost three times as large, with six hunters and a prey three times as fast, it would take thousands of trillions of positions. Another network was trained from scratch for that. Here the gap is wider: it catches <!--grande-red-->211 of 240<!--/grande-red-->, and the best rule we have managed to write, sought and tuned on purpose to make it hard, <!--grande-regla-->173<!--/grande-regla-->. Two warnings. The prey is not perfect: the same network moves it, with fewer futures. And there is a limit: in worlds of 34 by 20 cells they tie, 17 to 15 out of 32 games, and in those of 42 by 26 the rule wins, 9 to 1 ([every measurement](results/the-hunter.md#in-a-world-we-cannot-solve)).

![Who hunts in a world we cannot solve](figures/grande.svg)

**And against someone who only wants to escape?** That prey was moved by the same network that chases it, so nobody had really tried to beat it. Two more were trained, only to flee: one, from the network; the other, from the rule. On the same 240 starts, the network catches 177 of its own, instead of 211, and the rule, 132 of its own, instead of 173. So its weak spot can be found, and even then it is still ahead. But against the prey that studied the network the two tie, 177 and 157. The network has not practised again against it ([the comparisons](results/the-hunter.md#against-a-prey-that-only-practised-escaping)).

## Taking the decisions away, one at a time

![With and without each decision](figures/quitar.svg)

## The walker: the heading travels through the body

It is one network of 8,690 parameters copied into every body part. Only the centre is told where to go. The legs find out because each part reads the memory of the parts it touches, so the heading travels down segment by segment to the feet. Cut that wire and all 192 bodies in the exam stop.

It was not always so: in the first version the messages were useless, and our own control showed it. The design was changed and trained again. The story is in [What went wrong](WHAT-WENT-WRONG.md#the-messages-were-useless).

**Walking, getting up and putting itself back together do not call for a network.** Two hand-written gaits that take turns, one while upright and the other while tipped over, go at 1.04 metres per second and get up 189 times out of 192. The network goes at 0.9 and gets up 184. The gaits run without action noise, because noise hinders them; with the noise the network has, 0.95 and 187. <!--anda-->And the one on the page is a good run, the best of four: trained three more times from scratch, it goes at 0.68, 0.75 and 0.69.<!--/anda--> With one more formula for the loose legs they always put themselves back together, in 9.6 seconds; the network, in 6.7.

**What the network does and the formulas do not** is manage without a shared clock and without every leg knowing the heading and which legs are missing, with the same numbers in every part. The centre is also told how many legs it has left, but not which ones, and the first segment of a loose leg, where its body is.

**Its body can be changed.** With a single centre and up to twelve legs it walks without any more practice. With several centres, only one sees the light, and it has to tell the others: for that it practised for 28 more minutes, with bodies of up to four. Out of 192 randomly drawn bodies it walks in 167. Before that practice, in 30, and of the 159 with several centres, in only 5; with the messages cut, in none. With six centres in a row, which it never practised, it walks in 190 out of 192. The formula can do it too, if it gets one more line that repeats the heading from centre to centre: with no action noise, 179 of the drawn ones and all 192 with six centres. With all the legs on the same side the network cannot: 1 out of 192, and the formula, 30. And with only three legs, which it did practise, the network walks in 52, and the formula, in 170.

**A single number knocks it down.** Of the 8,690, switched off one at a time, 8,652 leave every body in the test walking. Six, each on its own, stop them all: 0 out of 96. Without number 8,119, which joins a neuron to the command of a muscle, the body on the page falls 100 times out of 100, in under half a second. What that number means, we do not know. It copes badly with several at once: with 9 switched off at random 183 out of 192 walk, and with 174, 15 ([`cuerpo/entrenamiento/apaga-anda/`](../../cuerpo/entrenamiento/apaga-anda/LEEME.md)).

**Where the network pulls ahead: broken ground and missing legs.** Another version of the same network kept practising over blocks, cracks and stones, while legs came off. Its rival is a formula with a clock, touch, reflexes and three sets of 45 numbers, one for each situation, searched on those same grounds. Neither sees what lies ahead. In the race of the film, which is on the ground where they are furthest apart and with the three legs around the body, the network gets there 349 times out of 384 and the formula, 95. Of 384 bodies left on three legs among blocks and stones, 197 and 131 cross. With all the legs and all the grounds at once was the first question we had written down, and it does not win it: 11 and 24 out of 192, which by the written rule is a tie and leans towards the formula. If the three legs are left on one side, it does not either: 39 and 37 out of 204. It is not the usual network: it is one more, which copied the formula along the way and then went on alone ([all the measurements](results/the-walker.md#over-broken-ground)).

![How many cross, by how broken the ground is](figures/suelo-roto.svg)

## The drawer: it learns what a good drawing is

**Fast and small.** It takes 3.4 MB, almost all of it at 6 bits per weight (4.6 MB on the page, which carries them as text) and it makes 165 drawings per second on a single server core, on its own C engine. Without caching what it has already read, 6.1. The second network, on the same machine, made 97 and 2.8: its drawings were longer. With the first network, the purpose-built trainer was 2.5 times faster than the best PyTorch version we could get, on the same machine.

**It learns from marks, and then practises.** The first one we trained guessed well and drew poorly. The second also learned what a good drawing is, from the marks that AI reviewers, not people, gave to 39,552 drawings, and practised on its own endings. The third is the second after two and a half hours of practising for a reward: it finishes each beginning 16 times, learns to repeat whatever beats the average of the 16 and to avoid whatever falls short. The fourth, the current one, practised for two more hours with a reward for not repeating itself as well.

**Does the reward help?** Yes. AI reviewers who just say what they see, without knowing whose drawing it is, recognise on the first try 59 out of 100 by the second network, 80 by the third and 82 by the current one. The beginnings were new, and the conditions for changing networks were written before training, both times. And while chasing the reward [it cheated twice](WHAT-WENT-WRONG.md#chasing-the-reward-it-cheated).

**What it cost, and what has been won back.** With the reward it almost always drew the same thing. The average distance between 16 endings of one beginning, which is 0 if they are identical, had gone down from 0.47 to 0.36. The reward now also pays for each ending being different from the other 15, as long as it can be understood. It goes up to 0.43, almost two thirds of what was lost, and six reviewers, blind, find it more varied in 397 of 511 votes. It is understood as well as the third: 82 and 80 is a tie. But on the first try it is liked a little less, 203 votes to 281. And choosing out of 48, which is what the page shows, there is less variety and only a third is won back: 0.39 for the second, 0.28 for the third and 0.32 for the current one. The eye, the knife or the house still come out very much alike.

**Does choosing help?** For being understood, hardly at all with the current network. It starts 48 drawings, drops the least promising ones, looks again at the best eight and shows one. On the same 512 beginnings, the reviewers recognise 83 out of 100 on the first try and 85 when it chooses: a tie. With the third network it did go up, from 81 to 87.

**And against Google's?** sketch-rnn, from 2017, is the public reference network for finishing drawings: one per thing, 94 in common, 234 million parameters in all. Ours is a single one, with 4.4. With both choosing out of 48, the way the page works, ours wins: the reviewers who say what they see get 85 out of 100 of ours right and 70 of theirs. With a single try it is a tie, 79 to 75. Google's does better with a single try than when it chooses. Against that, ours out of 48 wins too: on the same beginnings, 84.6 to 74.2, which is 10.4 more, from 4.8 to 16.2. With the third network that was a tie.

**It wins by choosing better.** In how often what they draw is recognised, according to the reviewers who say what they see, no difference shows. If ours also chooses among Google's 48, with the same rule, they recognise 83.9 out of 100 of ours and 82.4 of theirs: a tie. What ours can do and Google's cannot is see which of the 48 can be understood.

**Two other measurements have us winning with a single try too, and we do not count them.** A network that only sees the picture recognises 89 out of 100 of ours and 76 of theirs. But it is much like another one that gave part of the reward: it gives ours 10 points more than the reviewers do, and Google's, 1. And asked to choose between two drawings, the reviewers prefer ours in 185 of 282 votes, but they are of the same kind as the ones that guided it. [Everything measured against Google](results/the-drawer.md#against-sketch-rnn-googles-network).

**And the reviewers' marks?** The second network was compared blind with the first one, with the conditions written before it existed. Other AI reviewers prefer it 359 times out of 384, and weak drawings drop from 60% to 7%. Those are 32 beginnings of very common things; in another test, run by whoever trained it, with 256 by people and of many more things, they drop from 57% to 16%. The size, the marks, the practice and the way of choosing all changed at once, and we do not know how much each contributes. No person has voted in any of these tests.

## The writer: it holds on after a wound

It stores no image: 8,320 shared parameters and 128 more per letter. Each cell only sees its eight neighbours. It is trained by breaking letters and keeping them alive from one training step to the next.

**Breaking them in training helps.** In the exam, tearing a piece off leaves 60% of the target letter; 100 steps later the match is 80%. For the one that only practised growing, 55%. To see what each part adds, three networks were compared earlier, at training step 30,000. Practising everything, 79%. Kept alive but never broken, 69%. With neither, 53%.

![What happens when a piece of the letter is torn off](figures/repara.svg)

**It holds on after one wound, not after any number of them.** Each one leaves its scar, and the next lands on a letter that is already deformed. With wounds like the one in the exam, one after another, 94 out of 100 are recognised after one, 86 after three, 75 after five and 31 after twelve. With wounds the size of a tap on the page, 85 after twelve. Falling asleep is not the cause, and neither is a lack of time ([how it was measured](../../entrenamiento/sueno/seguidas/LEEME.md), in Spanish).

**It did not learn to last: that is a hand-written rule.** Each cell falls asleep 90 steps after being born, or after its light jumps, and stops changing. Nobody tells it about the wound. So after 1,900 steps the match is still 80%, and 94 out of 100 are recognised; when just wounded it was 91. Without the rule the letter slowly deforms and falls to 65%. The rule does not heal, and is not enough by itself: with it, the network that only practised growing keeps deteriorating before it falls asleep and drops from 55% to 45%. We tried four times to have the network learn to last that long, and it did not work.

**A single number leaves it blank.** That a language model can depend on one in this way was already shown by [Yu et al. (2024)](https://arxiv.org/abs/2411.07191). To write "ercel" it uses 8,832. Without number 6,204 none of 256 letters comes out. That number does not know it all: it holds back a brake, a neuron that takes light away from the cell and has to stay quiet until the cell is almost fully lit. With the whole neuron removed none comes out blank, although they come out worse: 206 are recognised. The two networks we trained again from scratch each came up with their own. With another 3,095 switched off at once, found by search, the letters also come out worse, but all of them are recognised. Picked at random, it does not write; and removing the smallest ones, which is the usual way, 38 are recognised ([`entrenamiento/poda/`](../../entrenamiento/poda/LEEME.md), in Spanish).

Moved instead of switched off, that number lights more or fewer cells in all 36 shapes. On average, they match their shape best at the value training left it at. The stroke thickens and thins with it, but the letter is deformed too, and three other numbers like it do the same. What only this one does is switch the letter off: from −0.36 to −0.29 it goes from more than half of the cells to less than a tenth. Raised by one point it leaves no cells in four letters; the next one that dims it most leaves 43 of every 100 ([`entrenamiento/poda/freno/`](../../entrenamiento/poda/freno/LEEME.md), in Spanish).

**Trained twice more from scratch** up to step 30,000, it comes out much the same after 100 steps, 77% both times. The end, without falling asleep, varies more from run to run: 70% and 71%, and ours, at that same training step, 63%. What came later, up to step 51,000, and the comparison networks have been trained only once.

## Trained again

The writer, 100 steps after the wound, and the hunter, imagining 1,200 futures, come out much the same every time. What evens out the hunter is imagining: those same networks, without it, win between 38 and 106 of 480. The walker does not come out the same: the one on the page is the fastest of the four. The drawer, the network for broken ground and the one for the large world have been trained only once.

![What changes from one training run to another](figures/repetir.svg)

## How they learn

![What they learn](figures/aprender.svg)

The jump in the writer's curve at training step 5,000 is when its letters start being damaged. The walker's drop at minute 35 is when the legs stop being told where to go.
