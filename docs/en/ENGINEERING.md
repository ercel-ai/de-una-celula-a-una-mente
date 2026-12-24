# How it is built

Four small networks and, around each one, the decisions that make so little be enough. This document goes through those decisions and where they are in the code. The figures are in [RESULTS.md](RESULTS.md).

## What they share

- **No machine learning libraries.** The networks and their gradients are written by hand in C++. PyTorch only appears for checking, for rounding the drawer's weights to 6 bits, and in one abandoned attempt. JAX, in another.
- **The same code learns and performs.** `cuerpo/entrenamiento/` and `decide/entrenamiento/` are compiled in two ways: with AVX-512 for training and to WebAssembly for the page. There is no second version that could say something else.
- **Gradients are checked.** A mistake in a gradient does not crash: it gives a network that learns worse, and that is very hard to see. So they are compared with finite differences. For the hunter this is done in 64 bits, because in 32 rounding hides the small gradients and the check misleads. See `pruebas/gradientes.test.mjs`.
- **Measured by playing, not by the loss.** For the hunter there were networks that estimated the time left better and hunted worse. Each piece has its own exam. In three of them it is made of cases it has not seen; for the writer, the same letters it learned, with different randomness and different damage.

## The writer

`entrenamiento/nca.cpp`. A neural cellular automaton. The sheet is 40 × 40 cells. Each one holds 16 numbers and at every step it looks at its own and those of its eight neighbours, passes them through the same network and changes a little. They all carry the gene of their letter, but none knows where on the sheet it is or sees beyond its neighbours.

- **One gene per letter.** The network is shared (8,320 parameters). What changes from one letter to another is 128 numbers added to the middle layer (`Par::G`). That is why all the shapes fit in so little, and why two letters can be mixed. Giving a single network one code per image is not our idea: see Hernandez Ruiz et al. (2021), in [CREDITS.md](CREDITS.md).
- **Long memory.** It does not always train from the seed. Once past the beginning, there are 16 sheets per shape that stay alive from one training step to the next, so the network learns to keep the letter, not just to make it (`X`, the pool). At step 2,000, untouched, it matches 80%; without long memory, 34%.
- **Damage.** The sheets that are doing best have a circle erased before going on. That is how it learns to repair itself. The first 5,000 steps have neither damage nor long memory: if a sheet that does nothing yet is broken, the letter can stay dead forever (see [WHAT-WENT-WRONG.md](WHAT-WENT-WRONG.md)). From that point two more networks were trained, to remove one thing at a time. One hundred steps after tearing off a piece, the letter matches 79% in the network on the page, 69% without damage and 53% with neither damage nor long memory. If nobody touches it, the one on the page holds up worse at step 2,000 than the one that saw no damage, 73% against 80%. But that cannot be put down to the damage: the two repeats from scratch, which also saw it, stay at 80% and 84%.
- **The symbol, in nine plates** (`placas/`). In one piece, the network could not draw the logo cleanly: a match of 0.83 when just grown, and none of 64 times did it reach 0.90. Training it further did not fix it. It was split into its nine plates, each with its own cell, its 128 numbers and its own region of the sheet (a fixed mask), without touching the shared network or the other shapes. Just grown, all 64 reach it. With a wound, 1,900 steps later, 55 do. The region is a big help: no plate can leave its own, and together they form the outline of the logo, slightly wider. With that outer outline taken away, which they always practised with, none of the 64 gets there.
- **Only what is alive is computed.** At each step it notes which cells change, and the forward and backward passes work only on those (`Tape::idx`).
- **Step normalised by block.** The four blocks of parameters have gradients of very different sizes after 66 steps. Each one is normalised separately before Adam.

## The walker

`cuerpo/entrenamiento/`. A core and up to six legs of three segments each, in our own physics.

- **One network per part, the same in all of them** (`red.h`). 8,690 parameters. It reads 32 senses, its memory of 24 numbers and the memory of the parts it touches. It outputs its new memory and two angles. With two legs or with six, the network does not change size.
- **The heading, only at the centre** (`mundo.h`, `sabe`). The legs are not told where to go. The centre has to tell them, part by part, 30 times per second. In a loose leg, its first segment knows.
- **Learning to pass it on by imitating itself** (`entrena.cpp`, `-maestro`). First it practises with every part told the heading and no talking. Then the legs lose the heading, and for a while the network imitates what it was before: it already knew the movements, it lacked the message. With the same number of decisions and no imitation, it goes at 0.00 metres per second instead of 0.95.
- **Physics in maximal coordinates** (`cuerpo.h`). Each part is a loose solid and the joints are forces that hold them together. It costs more than the usual way, but tearing off a leg just means no longer applying one joint, and putting it back means applying it again.
- **Sixteen worlds at once in every instruction** (`vec.h`). Data is laid out by world, so physics, network and gradients move forward 16 at a time. In the browser, 4 at a time with the same code.
- **Learning backwards through time** (`entrena.cpp`). PPO with memory: the gradient crosses several decisions and also the neighbouring parts.
- **A network with memory, and shared-out rewards.** It rewards moving where it is asked to and penalises falling, dragging the knees and sudden movements. Loose legs practise in their own worlds and are scored separately.
- **Difficulty that rises.** It starts on flat ground and with no pushes, which arrive little by little. There are broken legs from the start, and more and more of them.
- **Two hand-written gaits, for comparison** (`controles/marcha-18/`). One wave per leg and 18 numbers each, with the same exam. One is in charge while the body is upright and the other while it is tipped over. On flat ground they go at 1.04 metres per second, and the network at 0.90. Of 192 bodies tipped over, they get 189 up and walking, and the network 184 (`controles/volcada/`). So walking and getting up are not the merit. What the network solves is doing it without a shared clock, without the legs knowing where they are going or which ones are missing, and putting itself back together.
- **Reversed knees.** The same program starts from the network that walks, makes every knee bend the opposite way from what it is told, and goes on. The page replays that training, because practising live, with the page's engine, it never got better (see [WHAT-WENT-WRONG.md](WHAT-WENT-WRONG.md)).

## The drawer

`dibujo/fuente/`. A transformer with 6 layers and a width of 256 that reads a drawing point by point and decides the next one.

- **One network for looking and for drawing.** Sometimes it trains knowing what the drawing is and sometimes not. Blind, it guesses. Given an idea, it draws it. Your stroke is read once and the hundreds of endings start from that same reading.
- **Our own trainer** (`entrenador/`). C++ for one specific network and processor: matrices with AMX in 16 bits, the rest in AVX-512, drawings packed one after another with no padding. The gradients of the first network were compared with those of PyTorch in 32 bits (see [LIMITS.md](LIMITS.md)).
- **Learning what a good drawing is** (`noche/`). Scribbles from the internet are good and bad, and the first network imitated them all. AI reviewers, not people, marked 39,552 drawings blind. A separate network learned to mark like them (a correlation of 0.74 with marks it had not seen) and scored the 20.2 million used for learning. The drawer is trained seeing that label on three out of every four drawings, so afterwards it can be asked for a good one.
- **Practising on its own work** (`noche/ronda.sh`). It finishes thousands of beginnings many times, the other network scores them, and it goes on learning from the best, mixed with people's drawings. Of those, only the part it added counts. That is two rounds and 1,252,361 endings.
- **Six bits per parameter** (`motor/exporta.py`). As each parameter is rounded, the ones left in its row are corrected, according to what really goes into each layer. The network goes down from 17.7 MB to 4.6, counting that the page carries it as text.
- **Engine in C** (`motor/motor.c`). 8-bit arithmetic in WebAssembly, with four versions depending on what the processor has. All four give the same output bits, so a drawing with the same seed comes out the same everywhere.
- **It judges itself before showing** (`motor/trabajador.js`, `Busca`). At every point it says what mark it expects the drawing to get once finished. With that it starts 48 of its favourite idea, drops the least promising halfway and follows the most promising along several paths. It reads the eight with the best marks again in full, without knowing what they were, and adds to the mark how well it recognises them. With the mark alone, it chose pretty drawings that nobody could make out.

## The hunter

`decide/entrenamiento/`. Three bodies at half the speed of their prey, in a world of hexagons that changes every time.

- **The network evaluates and the search decides** (`cerebro.h`, `arbol.h`). The network looks at the world and says which move it likes and how many turns are left (each one is 0.2 seconds). The search uses that to imagine 1,200 futures and choose. The network alone wins 38 games out of 480 if each body chooses on its own, and 447 if it values every joint move of the three at once, a single move ahead. With the search, 479. The same search with a hand-written rule instead of the network wins 440. A rule that picks the best joint move of the three in one go, with no search, wins 464 and takes longer to catch the prey (`mano.h`).
- **Choosing what to show it** (`cerebro.h`, `mira`). The network does not see the raw world: for each place it receives the distances, who gets there first and how much ground the prey has left. That last fact helps. <!--terreno-->The networks that get the fact win 479, 473, 480 and 480 games out of 480; the ones that do not, 409, 415 and 398.<!--/terreno-->
- **Simultaneous moves, searched one body at a time.** If the three choose at once there are up to 343 moves. Decided one after another inside the tree, each step has 7 at most.
- **Averaging what is left, not the turns.** The value is 0.965 raised to the number of turns left. A future that ends in a catch counts even if many others do not end.
- **Not repeating.** A good hunter never needs to go through the same situation twice. With that rule in the search it wins 479 games out of 480; without it, 396.
- **An exam with the exact answer** (`exacto2.h`). The whole game is solved backwards, about 140 million situations per world. That solution moves the prey in the exam and says how long perfect play would take. It was not used to train this network. It was used in an earlier test, to find out whether a network this small could represent the solution and what information it needed. Handing it the ground came out of that test. Those weights were thrown away.
- **Tuning without spoiling.** Going on with the whole network did not improve it in any of the seven attempts. Freezing the trunk and tuning first the output that chooses the move, and then the one that estimates time, did (`SOLO=1`, `SOLO=2`).

## The piece

`web/`. A single page, with no dependency other than the typeface, which is loaded from Google Fonts. The cells on the cover are computed by the graphics card with the same network (WebGL2). The other three engines run in separate threads. `obra.js` passes the same cells from one piece to the next without cuts. `calma.js` splits the heavy work and does it in the gaps the browser leaves, so that preparing one piece does not make the one on screen stutter.
