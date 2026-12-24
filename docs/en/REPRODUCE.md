# Reproduce it

## What you need

| To | You need |
|---|---|
| see the piece | a browser with WebGL2 |
| `make prueba` | Linux, Node 22, g++ 13, clang 18.1.3 with lld, Python 3 |
| rebuild the writer's figures from its records | numpy and Pillow as well |
| compare the graphics card program with the network | Playwright with Chromium (`npm install playwright && npx playwright install chromium`) |
| rebuild the drawing engine | `pip install ziglang==0.17.1` (other versions do not give the same file) |
| examine the writer and the hunter | AVX-512 |
| train the writer again | AVX-512 |
| train the walker again | clang 18 and AVX-512 |
| train the drawer again | AVX-512 and AMX bf16, about 17 GB of disk, and PyTorch to round the weights |
| train the hunter again | AVX2 or better |

On Ubuntu 24.04: `sudo apt install g++ clang lld python3-numpy python3-pil python3-orjson`, and Node 22 separately, from [nodejs.org](https://nodejs.org) (Ubuntu's is older). Whatever is missing is skipped by the tests, and they say what it is.

## What `make prueba` checks

1. The code in this repository is the code running on the page: all four engines (two of them the walker's) and the letters' in-browser exam, rebuilt, come out **the same byte for byte**.
2. The weights on the page are the ones that came out of training.
3. The hand-written gradients of three of the trainers are right, compared with finite differences. The drawer's needs a CPU with AMX: it was compared with PyTorch separately and does not pass our strictest check (see [LIMITS.md](LIMITS.md)).
4. The networks can still do their job: four small exams.
5. The walker's training, started again from scratch on one thread, goes in its first seconds through the same weights saved that day.
6. The program that grows the letters on the graphics card computes what the network computes, compared cell by cell in a browser (if Playwright is there).
7. Tables and charts say the same figures as the data, and so do the main ones in the page's own texts.

It takes about a minute. Without AVX-512, several are skipped.

## Full exams

Each group that begins with `cd` or `mkdir salida` starts at the root of the repository. The three that come after the hunter's go on from its folder, `decide/entrenamiento`. The picture judge's, after the drawer's, goes on from `salida`.

```
# The writer: 2,304 wounds (a few minutes)
cd entrenamiento/examen
g++ -O3 -march=native -ffast-math -fno-finite-math-only -fopenmp examen.cpp -o examen
./examen ../red-ercel-30000.bin 64 con.csv AB 1

# The walker: 192 bodies per case (a minute and a half). mide_todo.sh repeats every measurement
cd cuerpo/entrenamiento && ./compila.sh
node datos.mjs salida.json examen && cmp salida.json registros/medidas_nuevas/d_examen.json   # identical
controles/montarse/examina.sh pata   # putting itself back together with a formula, no network
node libre/mide.mjs todas 192 20261224 raros.json && cmp raros.json libre/raros.json   # bodies it never practised; identical

# The hunter: 480 games against the perfect prey (about 8 minutes)
cd decide/entrenamiento
g++ -O3 -march=native -ffast-math -fopenmp -std=c++20 medir.cpp -o medir
mkdir -p salida
for s in 424201 424202 424203; do ./medir salida 10 16 $s pesos.bin:1200 pesos.bin:0 directas; done

# The same with hand-written rules instead of the network: with no search and with 1,200 futures (about 5 minutes)
mkdir -p a-mano; for s in 424201 424202 424203; do ./medir a-mano 10 16 $s mano:0:1:.6 mano:1200:1:1; done

# And mixing the network and the rule, and the network treated like the rule: all three at once, looking a single move ahead (a quarter of an hour)
mkdir -p rivales && ../../resultados/rivales/mide.sh rivales

# And with what runs on the page, WebAssembly and rounded numbers
mkdir -p web && cp ../*.js web/
for s in 424201 424202 424203; do node examen_pagina.mjs $s > a-mano/pagina-$s.csv; done

# The drawer: 25,600 drawings (around a minute on four cores)
mkdir salida && cd salida
for i in 0 1 2 3; do node ../dibujo/fuente/datos/respaldo/examen.js $i 4 & done; wait
for i in 0 1 2 3; do cmp ex$i.json ../dibujo/registros/noche/examen/ex$i.json; done   # says nothing: they are identical

# The picture judge, another network that only sees the finished drawing: how many it recognises, whichever way one is chosen (half a minute, needs numpy and a C compiler).
# RESULTS.md was measured with PyTorch in 16 bits; here, in 32, one or two pictures per row change: 82.2 instead of 82 with 32 attempts, 80.0 instead of 80.1 for the ones by people.
python3 ../dibujo/fuente/datos/respaldo/juez_np.py
```

## Training from scratch

Each line, also from the root.

```
cd decide/entrenamiento && ./desde-cero.sh nueva     # 34 minutes
cd cuerpo/entrenamiento && ./entrena_todo.sh         # 44 minutes, and 16 more with reversed knees
```

Times are for four-core virtual machines: Intel Xeon at 2.1 GHz, with AMX, for the walker and the drawer, and at 2.8 GHz for the hunter. Each script follows the phases of the original training and ends with weights that can be examined with the commands above.

**The writer.** 30,000 steps. The network on the page and an identical one with neither damage nor long memory are trained at the same time, about 57 minutes for both:

```
cd entrenamiento && python3 targets.py            # draws the shapes with the Archivo typeface and the logo
g++ -O3 -march=native -ffast-math -fno-finite-math-only -fopenmp -DHIDN=128 nca.cpp -o nca46
mkdir -p momentos && ./corre46.sh                 # writes c.bin (the one on the page) and s.bin (neither damage nor long memory)
g++ -O3 -march=native -ffast-math -fopenmp -std=c++20 comprueba.cpp -o comprueba && ./comprueba c.bin
```

The third one, with long memory and no damage, goes on from the same point: `cp nca46 nca46m && ./corre_m.sh` writes `m.bin`.

**The drawer.** Inside `dibujo/fuente/`: download the scribbles (`datos/baja.sh`, about 13 GB), prepare them (`datos/prep.py`), convert them to the trainer's format (`entrenador/a_bin.py`), compile (`entrenador/compila.sh e256x6 256 6`; the first network's trainer, with `192 6`) and train: 3 hours and 27 minutes in three stages, with another network that gives marks in between. `motor/exporta.py` rounds the weights for the page. The commands, one by one and with their seeds, are in [`dibujo/fuente/noche/LEEME.md`](../../dibujo/fuente/noche/LEEME.md). The 39,552 drawings with the reviewers' marks are in `dibujo/registros/noche/valoraciones.json.gz`, so there is no need to ask for them again. The weights of the network that gives the marks are not included: it has to be trained again, 37 minutes.

The blind test against the first network can be counted again, and drawn again, with the commands in [`resultados/a-ciegas/`](../../resultados/a-ciegas/LEEME.md). The first network's exam also comes out the same, with its own engine: [`dibujo/registros/primera-red/`](../../dibujo/registros/primera-red/LEEME.md).
