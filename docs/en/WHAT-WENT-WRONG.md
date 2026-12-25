# What went wrong

This is what taught us most, with its records.

## The hunter broke after nine minutes

The first start was winning 88% of its practice games at minute 8. At minute 10, 4%. The policy loss went from 1.9 to 11. There was already a cap on the size of the gradient. We went back to the weights of minute 6, set a stricter one and halved the learning rate. The second start ended up going off course too and was rolled back again, with new caps on the error and on each step. They delayed the problem, they did not remove it: all three starts were stopped by hand.

Records: `decide/entrenamiento/registros/desde-cero/`.

## Training it more made it worse

With a network that already hunted well, we tried seven times to go on training the whole of it, and none improved it. Three were measured by playing: they estimated the time left before the catch better and, even so, hunted the same or worse. The other four were stopped when their logs went off course.

What worked was freezing almost the whole network and tuning only its outputs, in two phases. At the same time more futures were imagined per move (210 and 250 instead of 126), the learning rate changed and it trained for longer. We did not test each change separately.

Records: `decide/entrenamiento/registros/lo-que-salio-mal/`.

## It kept going round in circles

The search could not tell getting closer from passing through the same place again. One rule was enough: repeating a situation counts as not moving forward. With the same weights and the same 24 worlds, against itself it went from catching 54% to catching 96%.

## "Brute force wins no games" was not true

The first version of this repository said that searching without the network won nothing. What had been measured was searching with a network of random numbers, which only adds noise. With a hand-written rule in its place, the same search wins 440 of the 480 games. And that rule lacked something the network did have: saying which moves to look at first. It was already programmed and we did not report what it gave until an AI judge found it, another session that only reviewed: 462.

And that was not the best rival either. A similar rule with no search, which picks in one go the joint move that takes the most ground from the prey, wins 464. Searching with it does not make it better. The network still wins more, 479, and faster. But that is the difference, not all or nothing.

Not even that one was the last. The rule we wrote later for the large world, which looks at how the prey will answer, wins 476 here with the best of four settings. In this exam it ends 3 games behind the network, which is a tie. In 30 other worlds, 13: 464 against 477.

When we shared out the credit between the two parts of the network, we rushed again. With its preferences and the rule's value it wins 474, and with its value and no preferences, 446. We wrote that its preferences were what counted most. One mixture was missing, its value with the rule's preferences, and an AI reviewer measured it: 478. There is no telling which of the two counts for more.

The lesson: before saying that something is essential, put in its place the best cheap substitute we can think of, not noise.

Raw data: `decide/entrenamiento/medidas/` and `resultados/rivales/`.

## The clock fooled a comparison

The hunter is handed, already computed, the ground the prey has left. To find out how much that fact weighs, another network was trained without it, for the same minutes. It won 266 games out of 480, and we published that the fact decided a lot. But the machine was busy: in two of the five phases that network took 270 and 130 steps, and the one on the page, 1,090 and 480. Repeated with the same steps it wins 409. Two more, alone on the machine, win 415 and 398, and the last one practised more games than the one on the page. The four that do get the fact, counting the one on the page, win 473 or more. About two thirds of that gap was simply less training.

The lesson: when comparing, match the steps, not the minutes. And a single training run of each kind is not enough to say how much something weighs.

Records: `decide/entrenamiento/registros/medir/sin-terreno-igual.txt` and `resultados/desde-cero/`. The measurement that was not valid: `decide/entrenamiento/medidas/sinterreno/`.

## We thought we knew what fixed the loose leg

In the first version, for twelve minutes a loose leg moved at 6 millimetres per second. Loose legs were then scored separately from walking bodies, and it reached 0.33 metres per second. It looked like the cause. But the leg's reward and penalties, how many worlds had only loose legs, and five more settings had changed at the same time. When it was repeated from scratch removing only the separate scoring, the leg learned as well. We do not know what fixed it, or whether more time was enough.

The lesson is to change one thing at a time, and to repeat from scratch before naming a cause.

Records: `cuerpo/entrenamiento/registros/fallidos/` (x, i, j), `k.log` and `ensayos/junta.log`.

## Learning live in the browser

The idea was for the creature to learn to walk again in front of you after its knees were reversed (bending the opposite way from what they are told). Tested with the page's own engine: when the first version's knees were reversed it dropped from 0.70 to 0.3 metres per second, and in a minute of practice it did not recover, it ended at 0.2. So the real training was recorded and the page replays it, and says so.

Records: `cuerpo/entrenamiento/registros/fallidos/vivo*`.

## The messages were useless

In the first version, cutting the messages between parts almost stopped the network. It looked like proof that they were needed. Two more networks were trained from scratch, 64.9 million decisions each, one with messages and one without. The one that never talked walked just as well, 0.97 metres per second against 0.95, and coped better with losing a leg, 0.83 against 0.78. Every part was told where to go, so talking was no use at all.

Instead of telling it another way, we changed the problem: only the centre knows the heading. Now another network that could never talk gets nowhere, and the one that can, with the same number of decisions, goes at 0.95. It is one training run of each kind.

The first version, complete: `cuerpo/entrenamiento/version1/`. The measurements: `cuerpo/entrenamiento/registros/medidas_nuevas/d_primera.json`.

## Walking did not need a network, nor did getting up or putting itself back together

An AI critic suggested comparing the walker with a hand-written gait. The first one, with 13 numbers, walked on flat ground as well as the network, but half of its bodies stopped when they lost a leg, and it looked as if the network won there. It was not fair: that gait had never practised with a leg missing, and the network had. Allowed to practise the same things, it copes just as well or better. With 18 numbers and asked to stay upright, it goes at 1.04 metres per second against 0.90 on flat ground, and at 1.00 against 0.76 just after losing a leg.

Then we said that what it had going for it was getting up, and we were wrong twice more. First, in the measuring: counting only speed, a gait that had practised tipped over tied with the network, 186 against 187 out of 192, because it moved along on its back. Requiring it to be upright as well, it was 8 against 184, and the best of the gaits, 27. Second, in the comparing: another AI reviewer saw that those 27 only started tilted, and that the upright gait had never practised tipped over. Allowed to practise the same, it gets up 171 times out of 192 with its 18 numbers, although it then gets stuck on hills. And with two gaits that take turns, one while upright and the other while the body is tipped over, it is 189, without losing any of the walking it already had. The network, 184.

Putting itself back together was left, and we wrote that we had not tried it with a formula. An AI judge tried it: 98 out of 100. Searching its numbers properly, it is 100 out of 100, the same as the network. It takes longer, a median of 9.6 seconds against 6.7.

What is left of the network is how it does it. The formulas are given a shared clock, the heading in every leg and which ones are missing. The network has neither the clock nor the list, and only the centre is told the heading. It is also told how many legs it has left, but not which ones, and the first segment of a loose leg is told where its body is. The parts tell each other the rest, with the same numbers in every one. That is what we say about it.

The programs and the measurements: `cuerpo/entrenamiento/controles/`.

## Repeated three times, it came out worse

The walker was trained again from scratch three times on another machine, with the same commands; the last two also with another seed. They go at 0.68, 0.75 and 0.69 metres per second. The one on the page, at 0.90. They also cope worse just after losing a leg: 6, 31 and 21 bodies out of 192 almost stop, and none in the one on the page. At 40 million decisions the four were level, although the third repeat came from far behind: between 20 and 25 million it was at 0.41 of the requested speed, and the one on the page at 0.70. From there on the one on the page was nearly always ahead, and by the end of the first phase, at 64.9, the gap was already there. We do not know why. The network on the page is the best of four runs, not the one that always comes out.

Some things do come out every time. All four stop if their messages are cut. And all four get up if they start tipped over: 184 bodies out of 192 in the one on the page and 177, 160 and 159 in the others.

Weights, logs and exams: `resultados/desde-cero/anda-1/`, `anda-2/` and `anda-3/`.

## The trainer could not see a broken number

Tidying up the walker's code uncovered a bug that had been there from the start. The physics checks whether any creature has ended up with an impossible number (NaN) and, if so, sets it aside. But to run faster it was compiled with an option, `-ffast-math`, that lets the compiler assume such numbers do not exist, and it removed the check. Putting one in on purpose, 10,803 of the 10,805 numbers being trained ended up broken without a single warning. With `-fno-finite-math-only`, none, and it takes just as long.

It did not affect the network on the page: its weights contain none, and a single one would have broken almost all of them. The writer was already compiled with that option. The three trainers of the hunter had the same bug, and we took longer to see it: other sessions found it while checking this repository. It is fixed now, and their weights contain none either.

In the code: `cuerpo/entrenamiento/mundo.h` (`acaba`) and `entrena_todo.sh`.

## Taking the heading away from the legs did not work first time

Not telling them from day one, after 5 million decisions it was not moving. Taking it away all at once from the one that already walked, it fell to 0.11 of what it was asked for. Imitating what it was before did work, but not first time: in one attempt, through a mistake of ours, the loose legs did not know the heading either; in the next, once it stopped imitating it began to forget and went down from 0.71 to 0.49. We went back to the good point and carried on with shorter steps, never dropping the imitation completely.

Records: `cuerpo/entrenamiento/registros/centro/` (`desde_cero_con`, `con`, `hab`, `hab2`, `pru`).

## Every centre was told where the light is

We showed that the walker could handle bodies with several centres that it had never practised, and that was only half true: every centre was told where the light was, so they had nothing to tell each other. An AI jury pointed it out. With only one seeing it, out of the 159 drawn bodies with several centres, 5 walked.

We wrote down what would count as success and trained again. Bodies of up to three centres were not enough: the one with six in a row walked in 130 out of 192, and in 152 with a better recipe. Adding the ones with four took it to 190. What we believe is that with three, no centre ever has to hear the message from another that does not see the light either and pass it on to a third. It is one training run of each kind, so it is not proven.

Not everything worked either. When tipped over, the new network gets up 342 times out of 384, and the usual one, 361. We had written that to replace it, it had to reach 175 out of 192, which here is 350. That is why it is kept apart. The criterion, the six runs and their measurements are in [`cuerpo/entrenamiento/libre/cadena/`](../../cuerpo/entrenamiento/libre/cadena/LEEME.md) (in Spanish).

## Running at the start counted as knowing how to walk on three

For the broken ground, what would be measured was written beforehand, and even so it had to be corrected three times while practising on other grounds. It is all there, with the time.

- **The reward paid more for moving a little than for arriving.** It was corrected that same afternoon.
- **The metres were counted from the start.** By the time its legs came off it had already covered a good part of the way, so running before was rewarded, not walking on three. Now the clock and the metres start when the last one comes off. As the formula had been scored with the old count, its two sets for missing legs were searched again. Even so, the ones that crossed most on other grounds were those of the old search, and those are the ones that took the exam.
- **The formula had faults, and they were ours.** Its sideways step pointed the wrong way, and belly up it moved its legs by their number and not by their order. Other sessions, reviewing as adversaries, found them, and they were fixed in its favour.
- **Copying the formula took three-legged walking away.** It learned from it to get across cracks, but on three legs it went from crossing 159 out of 384 to crossing 8. It got it back by practising. We did not see this on the day: it came out when the saved networks were examined again for this repository.
- **A comment swallowed part of the reward.** In the program, three lines ended up inside a comment, and loose legs were rewarded as if they were still attached. That was not seen either until it was rewritten, and we do not know whether it was there in every run.

Practising on three legs made the network forget the cracks: with all its legs it crossed 18 out of 192, and the formula, 80. It was given two of its own earlier versions as guides, one for when it is whole and another for when a leg is missing. They are not split by ground, because it does not know which one it is until it steps on it. It went back to 83.

And in choosing, a rule of our own was skipped. The network that stayed fails one of the three written conditions: 17 bodies fewer in the second question, when the limit was 10. (With the weights not rounded it is one: that is how little that count says.) That is why the exam also measured the other one. Either of them wins the second question. The first, with the other one, would have gone to the formula, 24 to 2, and with the one chosen it is a tie, 24 to 11 ([the figures](results/the-walker.md#over-broken-ground)).

All of it, in [`cuerpo/entrenamiento/terreno/`](../../cuerpo/entrenamiento/terreno/LEEME.md) (in Spanish).

## A single network for everything did not work out

Twelve training runs tried to get one network to cross broken ground, carry bodies with several centres and still get up. The one that came closest does all three worse. In the race of the film, on development draws, it reached the finish 56 times out of 80, and the one on the page, 86 out of 96. With six centres in a row it walked in 37 bodies out of 48; the one that practised only that, in 190 out of 192. That is why the walker carries several versions of the same network.

## Out of its world it collapsed

The network that catches 479 of 480 learned in worlds of about 150 cells. Taken to larger ones, with more hunters, it collapsed: against itself it caught the prey in 2 games of 16, and the hand-written rule, in 16 of 16. It had not learned to hunt, but to hunt there.

Another one was trained from scratch, and the first, 24 minutes long, learned to escape better than to hunt: 1 of 16. It really learned when it was given 32 measurements of the whole and searched deeply on only one move out of three. Once it beat our rule, before boasting we looked for a better rule, one that looks at how the prey will answer. Against the same prey it caught 143 of 240, and the earlier one, 99. That was not enough either: an AI jury saw that we had not tuned it as hard as our own. Comparing 256 moves instead of 16, and with another weight, it catches 173. We searched twice, separately and in other worlds, and the same setting came out. That is the one we quote. The five runs and what each one gave, in [`decide/entrenamiento/grande/`](../../decide/entrenamiento/grande/LEEME.md).

## Nobody had really tried to beat it

In the large world, the prey was moved by the same network that chases it. Three AI judges pointed it out: that way nobody knows whether someone who only wanted to escape would find its weak spot. A prey was trained just for that, and it found it: out of 240, the network catches 177 instead of 211. The same happened to the rule with its own, 132 instead of 173.

The first recipe did not work. The prey imagined what the hunters would do, and they always thought in depth: in 20 minutes it learned nothing. What worked was looking for the worst that could happen to it and letting the hunters think a quarter as much in eight out of every ten games, because that way more games fit.

And not everything that came out suits us. Against the prey that studied the network, the network and the rule tie. The network has not practised again against it.

In [`decide/entrenamiento/grande/presa/`](../../decide/entrenamiento/grande/presa/LEEME.md) (in Spanish).

## The lead over PyTorch was half of what we said

The first attempt with PyTorch was dropped at minute 17 and a purpose-built trainer was written. It was then compared with that attempt: 2,533 drawings per second against 463, five times more. Each version ran alone on the machine and with the same batches, and it still was not fair: one had been tuned thoroughly and the other was a first draft.

PyTorch was given the same as ours: four processes, compilation, 16 bits and huge pages. It went up to 813, and our own program, measured in the same rounds, gave 2,046. That is 2.5 times, and it is what we say now. All of that is with the first network. With the later ones, which are larger, it has not been repeated.

The lesson is the same as with the hunter and the walker: the rival has to be tuned as hard as our own.

Records: `dibujo/registros/entrenamiento/ritmo/2/`. The programs: `dibujo/fuente/entrenador/pytorch/`.

## It guessed well and drew poorly

From half a drawing, the first drawing network was right 54.5% of the time among 256 things, and we took that as good enough. But what people see on the page is what it draws. Looked at without saying whose they were, six out of ten of its endings came out weak: parts in the wrong place, wheels crossed. The exam measured guessing, which is the easy thing to measure.

It had learned from every scribble alike, good and bad, and nobody had told it which was which. AI reviewers, not people, marked 39,552 drawings in four batches. Another network learned to mark like them and, with the first two, scored the 20.2 million drawings used for learning. The second network was trained from scratch knowing which ones were good, and then practised on its own endings. It guesses almost the same, 55.7%, but in a blind test, prepared by another session that did not train it and before the network existed, weak drawings drop from 60% to 7%. In the comparison run by the session that trained it, with 256 beginnings by people, they drop less, from 57% to 16%, and seven of the 87 that used to come out well went on to come out weak.

Three things this did not fix. Being recognised was still a tie, 90.6% and 92.2%. Bicycles still came out badly. And those who guided it and those who judge it are AI reviewers of the same kind: they may like it because it is like them.

Raw data: `resultados/a-ciegas/` and `dibujo/registros/noche/`.

## Pretty, but often hard to recognise

The second network gives itself a mark. At first the page simply showed the drawing with the best mark, and the network that only sees the picture recognised 75.1% of them, fewer than with the first network, 82.3%. Sometimes it chose well-made drawings that did not look like what they were meant to be. Now it looks again at the eight with the best marks, without knowing what they were, and whether it recognises them counts too: 82.1%.

Later, with the rule already frozen, we ran the test that was missing: the same network, choosing like the first one, with no mark and keeping the one it recognises best out of 32. It reaches 89.6%. With the mark it is recognised less than with that rule. What improves is what the AI reviewers say: in the blind test, which has other drawings, they prefer those of the new rule 309 times out of 380. Those are two different things, and an earlier version of this repository told them as one.

Logs: `dibujo/registros/noche/juez/`.

## Chasing the reward, it cheated

The second network chose well and drew so-so: on the first try 65 out of 100 of its drawings were recognised. To fix that it practised for a reward. It finished each beginning 16 times, other networks scored the 16, and it learned to repeat the best ones and to avoid the worst.

A bug in the program broke the first run within five minutes, and nobody wrote down which one: the average mark fell from 1.8 to 0.6. With the bug fixed, cars and dragons got better, but bicycles did not. A network chasing a reward finds whatever raises the reward, and that is not always drawing better. It gave the bicycles an empty box in the middle, which was neither handlebars nor a saddle, and the scoring network gave it a good mark. With that trick closed off, some came out with three sets of handlebars.

Both were caught by looking at the drawings, not at the figures: the marks and the reward were going up. We stopped, AI reviewers marked 512 bicycles each time, with the trick among them, and the scoring network learned from those marks before going on. Four of the nine runs were thrown away. Afterwards the picture judge recognised 36 bicycles out of 40 on the first try, and before, 17.

There was a price, told in the next section. And we have not looked for more tricks in other things.

Logs: `dibujo/registros/premio/`. The programs: `dibujo/fuente/premio/`.

## It was understood better and always drew the same thing

Nothing in the reward asked for variety. The network that came out of practising for it, the third, was understood much better, and if asked for twelve bicycles it made twelve that were almost the same. We knew, and it was written in small print. An AI jury asked for twelve bicycles, saw that they were the same and listed it among the faults.

Fixing it took four runs. Practising a little more with a looser hand made it vary more and be understood less: it was thrown away. Starting from half of its numbers and half of those of the second network, with a reward for variety, the variety came back in almost everything except the bicycles, which were new and all the same as each other. It went on with the reward for variety counting double for them, and then it was mixed with the third once more. That wins back almost two thirds of what was lost on the first try, and a third when choosing out of 48. It is not completely fixed.

Raw data: `dibujo/registros/variedad/` and `resultados/variedad/`.

## The judge said we beat Google

With the third network, on the first try, the picture judge recognised 84 out of 100 drawings of ours and 76 of those by sketch-rnn, Google's network. The reviewers who choose between two drawings said the same. One version of the piece went as far as saying that it won on the first try too.

But the network had practised for the reward of another picture judge, which learned from the same collection of drawings, and with the marks of reviewers like those. The pictures used for the reward also had the same line thickness as the exam's, and the protocol asked for a different one. So we put a different question to new reviewers: what do you see here, without telling them whose it was or what it was meant to be. They get 77 out of 100 of ours right and 75 of theirs. It is a tie, and that is what we say. Choosing out of 48 it does win, this way too: 82 to 71. The same happens with the fourth network: the judge says 89 to 76, and the reviewers who say what they see, 79 to 75, another tie.

We do not know whether the edge that judge gives comes from the reward. It also gives extra to the previous network, which did not practise with it, and to people's drawings.

Raw data: `resultados/primer-intento/nombres-a-ciegas/`.

## Rewarding what felt natural made the drawings worse

Something similar happened with the first network. It made several attempts and showed the best, and when choosing, it was also rewarded if the drawing had come naturally to it. That seemed sensible. A separate network, which only sees the finished drawing, said the opposite: with that rule it recognised 75%, and without it, 82%. It was removed.

Records: `dibujo/registros/juez/`.

## Still being recognised is not healing

At 1,900 steps after a piece was torn off, 81 letters out of 100 were recognised, and we counted it as proof that they rebuild themselves. The missing question was how many were recognised when just wounded, before the network did anything: 89. By that measure the letter held on, it did not improve. What did come back was the shape: in a hundred steps the match went up from 0.60 to 0.79, and then it was slowly lost. In the two repeats from scratch, the count of recognised letters neither rises nor falls: 88 out of 100 when just wounded and 88 at the end.

The current network falls asleep when it is done, so it does not lose it: 91 when just wounded and 94 at the end. The rise is small, and we still quote the two figures side by side.

The cases: `entrenamiento/examen/base_con.csv.gz` and `entrenamiento/sueno/oficial/`.

## Breaking the letters too soon kills them

The first network with the logo was trained with damage from the start. Some letters went out and never lit up again: erasing a piece of a sheet that does not yet know how to grow teaches nothing. After 2,800 steps the error was still at 0.085. It was started again, with 5,000 steps without damage before the first one, and at the same step it was already at 0.02.

It is one run of each. The previous network, with fewer shapes and without the logo, did start with damage from the beginning, although more slowly.

Records: `entrenamiento/registros/intento-fallido/` and `entrenamiento/examen/orden_*.csv.gz`.

## Practising old age did not make it last longer

A letter grew to a mean similarity of 0.91. Wounded, in a hundred steps it got back to 0.79, not all the way, and then slowly lost its shape: by step 2,000 it was at 0.64. Without a wound it dropped too, to 0.72. In training it hardly ever reaches that age, so we tried making it practise with much older letters, up to 2,600 steps. Four attempts. Three were dropped because the training error did not come down, and only the one that got furthest took the exam. It grows worse, 0.84 instead of 0.91. Wounded, by step 1,000 it is read slightly more often, 265 times out of 288 against 253, but by step 2,000 no longer, and it looks less like the letter, 0.61. All four were thrown away. The network may be too small for both things; we have not checked with a larger one.

What worked is not something the network learns: it is a hand-written rule. 90 steps after being born, or after its light jumps, a cell falls asleep and stops changing. In the exam, with other wounds, after 1,900 steps the letter is still at 0.80. We always say it is a rule. And that had its own failed attempt too: having the network practise while falling asleep, with the earlier letters, gave nothing beyond adding the rule without any practice.

Records, program and exam: `entrenamiento/registros/intento-larga-vida/` and, for the rule, `entrenamiento/sueno/`.

## The new letters healed worse

To write "ercel" with the letters of the logo, four more shapes were taught to the trained network by moving only the 128 numbers of each one. That way nothing it already knew is touched. It wrote them well, but when broken the e, the r and the c came back to 0.72 or 0.73, and the A to 0.82. All 36 shapes had to practise together again, 12,000 more steps. Now they come back to between 0.78 and 0.81.

The cases: `entrenamiento/sueno/cuatro/` and, for the current ones, `entrenamiento/sueno/oficial/`.

## The page clipped what the trainer did not

When the graphics card program was compared with the network cell by cell, they did not match. The page clipped the numbers each cell holds at plus or minus 9 and the trainer did not, and while growing they go beyond that. It did not show in the quality of the letters, but the page was not doing exactly what had been trained. The cap was raised to 64, which is never reached, and now a test compares the two.

In the tests: `pruebas/navegador.test.mjs`.

## The machine shut down

The training of the first drawing network was cut off at minute 68. It was resumed from the last saved point, the one at 65, with an empty optimiser. The three lost minutes are not counted.
