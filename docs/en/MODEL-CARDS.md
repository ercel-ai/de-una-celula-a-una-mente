# Model cards

In the same order as the piece. Each one is also in Spanish in its own folder.

## The writer

| | |
|---|---|
| What it does | From a single cell it grows a letter or the logo, and partly rebuilds it if a piece is removed |
| Type | Neural cellular automaton: 40 × 40 cells, 16 numbers per cell |
| Size | 8,320 shared parameters and 128 per shape: 36 shapes and the nine plates of the symbol, 14,080 in total |
| Learned from | 36 shapes at 40 × 40: 26 capitals and five signs, drawn with the Archivo typeface (OFL, `targets.py`), and the symbol and the letters e, r, c and l of the Ercel logo (`nuevared/glifos.py`) |
| Training | 51,000 steps from scratch, 78 minutes, no graphics card. Almost all the time it shared the machine with another network |
| Runs on | The visitor's graphics card, with WebGL2 (`web/vida.js`) |

**Where it fails.** What is erased only comes back in part. And it does not know when to stop: 90 steps after being born, or after its light jumps, each cell falls asleep by a hand-written rule. Without it, over thousands of steps the letters get deformed. The figures are in [Results](results/the-writer.md).

**How much it recovers.** With the formula from a [review of these automata](https://arxiv.org/abs/2604.24990), where 100% means back to how it was before the wound and 0% means no better than just after it: 65.0% after 100 steps and 65.0% after 1,900. That is with the rule that puts the cells to sleep: without it, after 1,900 it is left at 16.5%. The one that only practised growing gets worse: −12.7% and −44.2%. The figures in that review are measured in another way and cannot be compared with these ([why](../../entrenamiento/sueno/LEEME.md#con-la-fórmula-de-otros), in Spanish).

**A single number can leave it blank.** Without number 6,204, the bias of one of its 128 neurons, none of 256 letters appears (e, r, c and l, 64 times each); with the 36 shapes it comes out blank 97% of the time. That number does not hold how to write: it holds back a brake. With the whole neuron removed none comes out blank, although they come out worse and 206 are recognised. Another 31, removed one at a time, also spoil the letters. And with 3,095 found by search switched off at once it still writes "ercel", but worse: the match drops from 0.92 to 0.81 ([`poda/`](../../entrenamiento/poda/LEEME.md), in Spanish).

**It cannot read.** It does not know what a letter or a word is: each cell only sees its eight neighbours. Words are written by placing one sheet next to another.

**Files.** In [`entrenamiento/`](../../entrenamiento/FICHA.md): `nca.cpp` is the trainer, `targets.py` the shapes, `exporta.py` moves the parameters to the page and `mira.py` tests them with numpy. The network is written once, in `nucleo.h`, for the exams and for the browser. The letters of the brand are in `nuevared/`, and falling asleep, in [`sueno/`](../../entrenamiento/sueno/LEEME.md). The symbol in the piece, in nine plates, is in [`placas/`](../../entrenamiento/placas/LEEME.md). The exam, with its 2,304 wounds, is in [`examen/`](../../entrenamiento/examen/LEEME.md), and `comprueba.cpp` is a shorter one, written separately. Logs and commands, in [`registros/ORDENES.md`](../../entrenamiento/registros/ORDENES.md).

## The walker

| | |
|---|---|
| What it does | Moves a body where it is asked to go. It practised with one centre and three to six equal legs, and it also walks with many others, with up to six centres and twelve legs. If it loses a leg it changes its step, and the loose leg comes back |
| Type | A network with memory, copied into every part of the body. Each copy hears the ones it touches, and only the one at the centre is told where to go |
| Size | 8,690 parameters (17 kB) |
| Learned from | Practice in our own simulated physics: random bodies, grounds and pushes. It has never seen anyone walk |
| Training | PPO from scratch. 1,536 bodies at once, 96 million decisions, 44 minutes. For the first 35 it used two of the four cores. With reversed knees (every knee bends the opposite way from what it is told), 41 million more, in 16 minutes. For bodies with several centres, of which only one sees the light, 28 more minutes: it is another network. And for broken ground, a third one, which copied a formula along the way |
| Exam | [Results](results/the-walker.md) |

**Where it fails.** Born with three legs, although it practised with them, only 52 bodies of 192 go upright and at half a metre per second or more; with four, 180; with five and with six, all of them. With two it cannot walk, nor with all of them on the same side of the body: 1 out of 192. In randomly drawn bodies, with one to four centres and only one seeing the light, it walks in 167 out of 192; upside-down legs and legs hanging from another leg are hard for it. If it loses two at once, a third of the bodies almost stop; if it loses three, most of them. On hills and steps, a third or more. With no action noise it is slower. And learning to walk with reversed knees makes it forget a good part of what it knew: they are two networks. It is the best of four training runs: the other three go at 0.68, 0.75 and 0.69 metres per second. They also get up if they start tipped over, although two of them clearly less often: 177, 160 and 159 bodies of 192, against 184 for this one ([What went wrong](WHAT-WENT-WRONG.md#repeated-three-times-it-came-out-worse)).

**Over broken ground.** The network that crosses it is another version of the same one, and it is only used there. Of 384 bodies left on three legs among blocks and stones, 197 cross, and with the best formula found, 131. With all the legs they are close and, with all the grounds at once, the formula crosses more: 24 out of 192, and the network, 11. Neither gets across cracks of 37 centimetres or more. It has been trained only once. In [`terreno/`](../../cuerpo/entrenamiento/terreno/LEEME.md), in Spanish.

**What it is handed.** At the centre, the direction of the light, how many legs it has left, though not which ones, and a push from the program if it gets stuck. With several centres, each one is told whether it sees the light and how many centres it touches. For the loose leg, where its body is and a magnet that attaches from close by.

**Files.** In [`cuerpo/entrenamiento/`](../../cuerpo/FICHA.md): `cuerpo.h` (physics), `red.h` (network and gradients), `mundo.h` (worlds and rewards), `entrena.cpp` (learning), `web.cpp` (the engine that moves the herd on the page), `entrena_todo.sh` (repeat it), `mide_todo.sh` (repeat the measurements), `RED.json` (which weights file is what). `libre/` is the engine of the creature you can touch, which admits bodies of any shape, and the exams with other bodies; in `libre/cadena/`, the training for only one centre to see the light. `terreno/` is everything about the broken ground: the grounds, the rival formula, the training and the exam. `version1/` is the previous network, with its engine and its measurements. In `fuentes/`, the scene as it was before those bodies were added; the current one is in `web/cuerpo.js`. Logs and commands, in [`registros/ORDENES.md`](../../cuerpo/entrenamiento/registros/ORDENES.md).

## The drawer

| | |
|---|---|
| What it does | Looks at the start of a drawing, guesses what it may be and finishes it in hundreds of ways |
| Type | Transformer with 6 layers and a width of 256 that draws point by point |
| Size | 4,427,020 parameters, almost all at 6 bits. On the page, one character per parameter: 4.6 MB |
| Learned from | Scribbles of 256 things, from Google's Quick, Draw! (CC BY 4.0): it saw 16.5 million, picked at random out of 20.2 million. The last 1,000 of each thing are not trained on. It also practised on 6.1 million endings of its own. It imitated 1,252,361 of them, scored by another network that learned from the marks of AI reviewers, not people. The other 4,862,654 were for a reward, which has three parts: that mark, how well the second network recognises them and how well a judge that only sees the picture does. In the last 2,024,892 it was also rewarded for not repeating itself: for how far each ending is from the others of the same beginning, going by the picture and by that judge. That judge is not the one that examines it, but it learned from the same collection of drawings |
| Training | From scratch, 7 hours and 55 minutes: 3 h 27 min in three stages, 2 h 29 min practising for a reward and 1 h 59 min practising for a reward that also pays for not repeating itself. 4 cores with AMX, no graphics card. That does not count the networks that give marks and rewards, nor scoring and preparing the first practice, nor five runs for a reward that were thrown away (56 minutes) |
| Exam | [Results](results/the-drawer.md) |

**Where it fails.** Guessing, with things that are drawn almost the same way: violins, potatoes and bears. With the whole drawing it gets 0.8 points fewer right than the previous network. Drawing, it repeats itself, though less than the previous one: the average distance between 16 endings of one beginning is 0.43, and it was 0.36. The page shows one picked out of 48, and there it is less noticeable: 0.32, and it was 0.28. It varies less than people do: with different beginnings of the same thing, the average distance between its drawings is 0.55, and between theirs, 0.61. With a single attempt, the reviewers find the endings of the previous one better finished; picking out of 48, they tie. It knows nothing outside those 256 things. It has not seen very complicated drawings either: those with more than 100 points or 24 strokes were removed when preparing the data. It draws like the scribbles it learned from, made in 20 seconds.

**Bias.** The scribbles come from people who played Quick, Draw! on the internet. What comes out reflects how those people draw each thing, and what some AI reviewers think a good drawing is. We have not measured whether people like it better.

**Files.** In [`dibujo/fuente/`](../../dibujo/FICHA.md): `datos/` (download, prepare and examine; `red2.py` defines the network), `entrenador/` (C++ with AMX), `motor/` (C for WebAssembly), `noche/` (the network that gives the marks, and the first practice), `premio/` (practising for a reward), `variedad/` (practising not to repeat itself), `pieza/` (the scene). The network that gave the marks that night, and at the start of the practice for a reward, is in `fuente/noche/m4.bin`, and `puntua.py` tries it; the 39,552 marks it learned from, in `registros/noche/valoraciones.json.gz`, and what the reviewers, Claude agents, were asked, in [`registros/noche/encargo/`](../../dibujo/registros/noche/encargo/LEEME.md). The ones that gave the marks at the end are not here; the 5,696 marks added for them are in [`registros/premio/`](../../dibujo/registros/premio/LEEME.md). The three earlier networks are in [`registros/primera-red/`](../../dibujo/registros/primera-red/LEEME.md), the smaller one; in [`registros/segunda-red/`](../../dibujo/registros/segunda-red/LEEME.md), the one that practised without a reward, and in [`registros/tercera-red/`](../../dibujo/registros/tercera-red/LEEME.md), the one that repeated itself. Details in [`LEEME.md`](../../dibujo/LEEME.md). Logs and commands, in [`registros/ORDENES.md`](../../dibujo/registros/ORDENES.md).

## The hunter

| | |
|---|---|
| What it does | Moves three bodies that run at half the speed of their prey, and surrounds it |
| Type | A network that evaluates the situation and a tree search that uses it to look ahead |
| Size | 48,800 parameters (98 kB; 130 on the page, which carries them as text) |
| Learned from | 41,422 games against itself, in randomly generated worlds. It has not seen anyone play |
| Training | From scratch, 34 minutes along the line that ends in this network. With what was discarded, more than an hour. 4 cores |
| Exam | [Results](results/the-hunter.md) |

**Where it fails.** It does not hunt by the shortest path. A hand-written rule, with no network and no search, wins 464 of the 480 games, and another one that also looks at how the prey will answer, up to 476. The network beats the first in games and in time. It ties with the second in this exam, and in 30 other worlds it beats it, 477 to 464. On the page, with the parameters rounded to 16 bits, it wins 476 and not 479. The ring that marks where it will catch the prey is right when the catch is close: two seconds before, 69 times out of 100, and eight seconds before, 19. When it is the ring that says two seconds are left, 58 ([`decide/entrenamiento/anillo/`](../../decide/entrenamiento/anillo/LEEME.md), in Spanish). It only knows this game and worlds of this size. It has not been measured against people.

**What it is handed.** The rules, the distances between places, who gets to each one first, how much ground the prey has left, the shape of the world around each place, and that going back to a situation already seen is a waste of time. The ground helps. <!--terreno-->The networks that get the fact win 479, 473, 480 and 480 games out of 480; the ones that do not, 409, 415 and 398.<!--/terreno-->

**The other network.** For worlds we cannot solve, with six hunters and a prey three times as fast, there is another one, trained from scratch: 79,378 parameters, about 83,000 games and four hours. It catches <!--grande-red-->211 of 240<!--/grande-red-->, and the best hand-written rule, <!--grande-regla-->173<!--/grande-regla-->. It fails more the larger the world, and in the largest ones tried the rule wins. Of a prey that only practised escaping from it, it catches 177, and there it ties with the rule, 157. In [`decide/entrenamiento/grande/`](../../decide/entrenamiento/grande/LEEME.md).

**Files.** In [`decide/entrenamiento/`](../../decide/FICHA.md): `cerebro.h` (network and gradients), `arbol.h` (search), `exacto2.h` (exact solution, only for the exam), `mano.h` and `grande/mira.h` (the hand-written rules it is compared with), `entrena.cpp`, `medir.cpp`, `desde-cero.sh` (repeat it). Details in [`LEEME.md`](../../decide/entrenamiento/LEEME.md). Logs and commands, in [`registros/ORDENES.md`](../../decide/entrenamiento/registros/ORDENES.md).
