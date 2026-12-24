# Limits

## What we do not claim

- That these are the first or the only ones. The four underlying ideas belong to others ([CREDITS.md](CREDITS.md)).
- That they "understand" or "want" anything. They are networks of between 8,000 and 2.6 million parameters, each good at one single thing.
- That the walker is a robot. It lives in simulated physics.
- That walking needs a network. A hand-written gait, with 18 numbers, is faster ([RESULTS.md](RESULTS.md#against-a-hand-written-gait)).
- That PyTorch is 2.5 times slower in general. That holds for the best PyTorch version of this network we could get, on that processor and with those batches. Someone who knows it better may get more out of it.
- That our letters trainer is faster than JAX. There is a test with both versions, but not on equal terms.

## What they are handed

- **The writer**: which shape to make (its 128 numbers) and where the first cell starts. The nine plates of the symbol also get a plot they cannot leave. Without the outer edge, the logo comes out none of 64 times; with it, all 64 ([`placas/`](../../entrenamiento/placas/LEEME.md)).
- **The walker**: at the centre, the direction of the light; and a push from the program if it gets stuck. The loose leg is also told where its body is, and gets a magnet that attaches from close by, and from further away after 9 seconds.
- **The hunter**: the rules, the distances between places, who gets to each one first, how much ground the prey has left, the shape of the world around each place, and that going back to a situation already seen is a waste of time. With those facts, a hand-written rule already wins 464 of 480.
- **The drawer**: drawings that Google's game had already accepted. Scribbles nobody would recognise are neither in the practice nor in the exam; on the ones Google discarded, from half a drawing, its top-1 accuracy is 19.1% instead of 54.5% (see [RESULTS.md](RESULTS.md#the-drawer)). The most complicated ones are missing too: those with more than 100 points or 24 strokes were removed when preparing the data.

## What has not been tested

- Real phones or real graphics cards. Only the Chrome, Firefox and Safari engines without a graphics card.
- The hunter, against people.
- The writer's engine, which on the page runs on the graphics card (GLSL), has only been compared with the network in a browser without a graphics card (`pruebas/navegador.test.mjs`).
- Training other versions of the drawer without each of its parts, as was done with the other three. Only its memory and its rereading have been removed, with the network already trained.
- Repeating almost all of the controls. Only the one about the ground, for the hunter, has been trained several times. In the rest, each comparison network is a single training run.
- Comparing them with published results by others. The drawer is only compared with searching for the most similar drawing; the writer, with itself minus some of its parts; the walker and the hunter, also with rules we wrote by hand.

## What cannot be repeated exactly

- **Training runs.** In three of the four the seeds came from the clock. In the walker they were fixed. And in all of them, with several threads, the order of the sums changes. Repeating them gives another, similar network, not the same one. The walker, repeated in full three times, came out worse: 0.68, 0.75 and 0.69 metres per second instead of 0.90 ([what changes and what does not](WHAT-WENT-WRONG.md#repeated-three-times-it-came-out-worse)). The writer, repeated twice, comes out almost the same, and so does the hunter, repeated three times ([RESULTS.md](RESULTS.md#trained-again-from-scratch)). The drawer has not been repeated. The exams do repeat exactly, with two exceptions. The hunter's only comes out identical with the same compiler and the same kind of processor: compiled in two other ways it wins 474 and 476 of 480, instead of 479. In the writer's, the cases start out the same and drift apart after a few hundred steps; the averages do not change (see [`entrenamiento/examen/`](../../entrenamiento/examen/LEEME.md)).
- **The drawer's trainer** needs a processor with AMX and bf16 (Intel Sapphire Rapids or later). The exam and the engine do not.
- **The base of the hunter** came out of three starts between which the code changed. `desde-cero.sh` follows the same recipe with the final code.
- **The gradients of the drawer's trainer**, with the network already trained, do not pass the strictest check. The worst of the 60 blocks of parameters has a cosine of 0.9975 against 32-bit PyTorch, and the bar was 0.999; the median is 0.9999. Almost all of it looks like 16-bit rounding: the median error, 2%, is lower than that of PyTorch with the same bits, 3%. But the gradient of one single number, one of the six that scale attention (one per layer), has an error of 59% on one of the three batches, and we do not know why.
