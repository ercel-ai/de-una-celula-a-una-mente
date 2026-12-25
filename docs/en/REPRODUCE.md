# Reproduce it

## What you need

| To | You need |
|---|---|
| see the piece | a browser with WebGL2 |
| `make prueba` | Linux, Node 22, g++ 13, clang 18.1.3 with lld, Python 3 |
| `make formato` | clang-format 18, black and prettier: checks that all the code follows one style |
| rebuild the writer's figures from its records | numpy and Pillow as well |
| compare the graphics card program with the network | Playwright with Chromium (`npm install playwright && npx playwright install chromium`) |
| rebuild the drawing engine | `pip install ziglang==0.17.1` (other versions do not give the same file) |
| examine the writer and the hunter | AVX-512 |
| train the writer again | AVX-512 |
| train the walker again | clang 18 and AVX-512 |
| train the drawer again | AVX-512 (and AMX bf16, or it takes days), about 17 GB of disk, and PyTorch to train the network that gives marks and to round the weights |
| train the hunter again | AVX2 or better |

On Ubuntu 24.04: `sudo apt install g++ clang lld python3-numpy python3-pil python3-orjson`, and Node 22 separately, from [nodejs.org](https://nodejs.org) (Ubuntu's is older). Whatever is missing is skipped by the tests, and they say what it is.

## What `make prueba` checks

1. The code in this repository is the code running on the page: all five engines (the walker and the hunter have two each) and the letters' in-browser exam, rebuilt, come out **the same byte for byte**.
2. The weights on the page are the ones that came out of training.
3. The hand-written gradients of three of the trainers are right, compared with finite differences. The drawer's needs a CPU with AMX: it was compared with PyTorch separately and does not pass our strictest check (see [LIMITS.md](LIMITS.md)). What is worked out again here is the sum that goes from the rewards to the merit of each ending.
4. The networks can still do their job: four small exams, and one game in the large world, which has to last the same turns as the saved one. And the writer goes blank without one of its numbers, 6,204, and still writes with another 3,095 switched off.
5. The walker's training, started again from scratch on one thread, goes in its first seconds through the same weights saved that day.
6. The program that grows the letters on the graphics card computes what the network computes, compared cell by cell in a browser (if Playwright is there).
7. Tables and charts say the same figures as the data.
8. Every sentence on the page that carries a figure, in digits or in words, agrees with the measurements, or has a note saying why it cannot be checked. The ones we know do not agree don't make it fail, but they are listed with what they say and what the data give. If you change a text in `web/`, `node herramientas/frases.mjs` shows which sentences are new, which are no longer on the page and which do not agree. How each figure is worked out is written down in `pruebas/frases/`.

It takes a couple of minutes. Without AVX-512, several are skipped.

## Full exams

Each group that begins with `cd` or `mkdir salida` starts at the root of the repository. The ones that come after the hunter's go on from its folder, `decide/entrenamiento`. The picture judge's, after the drawer's, goes on from `salida`.

```
# The writer: the network on the page and the one that only practised growing, falling asleep and not,
# 2,304 wounds each time, and the plates of the symbol (about ten minutes)
entrenamiento/sueno/examina.sh salida-letras

# The writer again: with 3,095 numbers switched off at once and, separately, without 6,204 (two minutes)
cd entrenamiento/poda && MAQUINA=sapphirerapids python3 examina.py otro.json && cmp otro.json examen.json   # identical, if the CPU has those instructions; if not, without MAQUINA, nearly identical

# The walker: 192 bodies per case (a minute and a half). mide_todo.sh repeats every measurement
cd cuerpo/entrenamiento && ./compila.sh
node datos.mjs salida.json examen && cmp salida.json registros/medidas_nuevas/d_examen.json   # identical
controles/montarse/examina.sh pata   # putting itself back together with a formula, no network
node libre/mide.mjs todas 192 20261224 raros.json && cmp raros.json libre/raros.json   # bodies it never practised; identical
node libre/cadena/final.mjs 20261224 final.json && cmp final.json libre/cadena/medidas/final.json   # with a single centre that sees the light (half an hour); identical

# Over broken ground, the network against the formula: the whole exam (about 40 minutes of processor time) and the 384 races of the film (about four minutes)
cd cuerpo/entrenamiento/terreno/examen
node examen.mjs otra-vez.json 20261224 192 red:ex_red.bin:.05:1.9 muda:ex_red.bin:.05:1.9 red:pub.bin:.15:1 regla:ex_regla.txt antes red:ex_s10.bin:.05:1.9 -- 0,1,2,3,4 .2,.4,.6,.8,1 0,1,2,3
gunzip -c final.json.gz | cmp - otra-vez.json                              # identical
node repite.mjs otra-carrera.json && cmp otra-carrera.json carrera.json    # identical

# The hunter: 480 games against the perfect prey (about 8 minutes)
cd decide/entrenamiento
g++ -O3 -march=native -ffast-math -fopenmp -std=c++20 medir.cpp -o medir
mkdir -p salida
for s in 424201 424202 424203; do ./medir salida 10 16 $s pesos.bin:1200 pesos.bin:0 directas; done

# The same with hand-written rules instead of the network: with no search and with 1,200 futures (about 5 minutes)
mkdir -p a-mano; for s in 424201 424202 424203; do ./medir a-mano 10 16 $s mano:0:1:.6 mano:1200:1:1; done

# And mixing the network and the rule, and the network treated like the rule: all three at once, looking a single move ahead (half an hour)
mkdir -p rivales && ../../resultados/rivales/mide.sh rivales

# And the rule that looks at how the prey will answer, with four settings (about 5 minutes)
mkdir -p mira && MIRA=1 ../../resultados/rivales/mide.sh mira

# The other network, in the world we cannot solve: the whole exam (about two hours). The turns are the same as the saved ones
cd grande && g++ -O3 -march=native -ffast-math -fopenmp -std=c++20 medirg.cpp -o medirg
bash examen.sh examen                              # leaves one CSV per part, like the ones in medidas/
MUNDOS=1 PARTIDAS=1 bash examen.sh muestra         # or just the first game of each part (about ten minutes)
cd ..

# And with what runs on the page, WebAssembly and rounded numbers
mkdir -p web && cp ../*.js web/
for s in 424201 424202 424203; do node examen_pagina.mjs $s > a-mano/pagina-$s.csv; done

# The drawer: 25,600 drawings (around a minute on four cores)
mkdir salida && cd salida
for i in 0 1 2 3; do node ../dibujo/fuente/datos/respaldo/examen.js $i 4 & done; wait
for i in 0 1 2 3; do cmp ex$i.json ../resultados/variedad/examen/ex$i.json; done   # says nothing: they are identical

# The test that decided the change to the third network: the picture judge looks at every drawing again and gives the hits and their margins (needs numpy and, with --juez, a C compiler).
# A doubtful one or two change: 887 where it was 886. Without --juez it counts what is stored and comes out the same. The reviewers' votes are counted with the commands in resultados/primer-intento/programas/ORDENES.md
python3 ../resultados/primer-intento/programas/prueba.py --juez numpy

# How many drawings by the second network that same judge recognises, whichever way one is chosen (half a minute)
python3 ../dibujo/fuente/datos/respaldo/juez_np.py
```

## Training from scratch

Each line, also from the root.

```
cd decide/entrenamiento && ./desde-cero.sh nueva     # 34 minutes
cd decide/entrenamiento/grande && ./desde-cero.sh nueva   # the one for the large world: about four hours
cd cuerpo/entrenamiento && ./entrena_todo.sh         # 44 minutes, and 16 more with reversed knees
```

Times are for four-core virtual machines: Intel Xeon at 2.1 GHz, with AMX, for the walker and the drawer, and at 2.8 GHz for the hunter. Each script follows the phases of the original training and ends with weights that can be examined with the commands above. The one for the large world, if interrupted, picks up where it left off when launched again. It has not been run in full yet, only with very short phases. [What it shares with the original training and what it does not](../../decide/entrenamiento/grande/LEEME.md#entrenarla-desde-cero) (in Spanish).

**The writer.** 51,000 steps in two parts, always with two networks at a time: the one on the page and an identical one that only practises growing, with neither damage nor long memory. The first part, 30,000 steps and about 57 minutes for both:

```
cd entrenamiento && python3 targets.py            # draws the shapes with the Archivo typeface and the logo
./corre46.sh                                      # writes c.bin (the one that is damaged and heals) and s.bin (the one that only grows)
g++ -O3 -march=native -ffast-math -fopenmp -std=c++20 comprueba.cpp -o comprueba && ./comprueba c.bin
```

The second part, about 38 more minutes: the letters of the Ercel logo, first on their own and then all 36 shapes together and falling asleep, and the nine plates of the symbol. It goes on from `red-ercel-30000.bin` and `sin-averias-30000.bin`. To go on from yours, copy them over those two first:

```
cd entrenamiento/nuevared && tren/corre.sh && junta/corre.sh && ./todo.sh   # and it ends with the exams
```

The third network of the ablation, with long memory and no damage, goes on from where the first two part: `./corre_m.sh` writes `m.bin`.

**The drawer.** Inside `dibujo/fuente/`: download the scribbles (`datos/baja.sh`, about 13 GB), prepare them (`datos/prep.py`), convert them to the trainer's format (`entrenador/a_bin.py`), compile (`entrenador/compila.sh e256x6 256 6`; the first network's trainer, with `192 6`) and train the second network: 3 hours and 27 minutes in three stages, with another network that gives marks in between. `motor/exporta.py` rounds the weights for the page. The commands, one by one and with their seeds, are in [`dibujo/fuente/noche/LEEME.md`](../../dibujo/fuente/noche/LEEME.md). The 39,552 drawings with the reviewers' marks are in `dibujo/registros/noche/valoraciones.json.gz`, so there is no need to ask for them again. The third network comes from the second one, after two and a half more hours of practising for a reward: the commands, and what cannot be repeated from here, are in [`dibujo/fuente/premio/LEEME.md`](../../dibujo/fuente/premio/LEEME.md). The current one comes from mixing the two and practising for two more hours, with a reward for not repeating itself as well: in [`dibujo/fuente/variedad/LEEME.md`](../../dibujo/fuente/variedad/LEEME.md). Of the network that gives the marks, that night's last version is included (`noche/m4.bin`, and `noche/puntua.py` to try it in a minute). The earlier ones have to be trained again, and so do the ones that gave the marks at the end of the practice for a reward.

The test that decided the change to the current network can be repeated in full, except for the votes, with the commands in [`resultados/variedad/`](../../resultados/variedad/programas/ORDENES.md), and that of the third, with those in [`resultados/primer-intento/`](../../resultados/primer-intento/programas/ORDENES.md). The blind test of the second network against the first can be counted again, and drawn again, with the commands in [`resultados/a-ciegas/`](../../resultados/a-ciegas/LEEME.md). The exams of the first two networks also come out the same: [`dibujo/registros/primera-red/`](../../dibujo/registros/primera-red/LEEME.md), with its own engine, and [`dibujo/registros/segunda-red/`](../../dibujo/registros/segunda-red/LEEME.md).
