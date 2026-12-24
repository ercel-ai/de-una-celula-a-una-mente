# El examen de la que escribe

> **Qué red es.** Las cifras de esta carpeta son de la vuelta 30.000: la red que llevó la página hasta la versión 20 de la obra, `red-ercel-30000.bin`. La de ahora siguió practicando desde ahí hasta la 51.000, con las letras de la marca, y además se duerme. Su examen, con este mismo programa y estas mismas heridas, está en [`../sueno/`](../sueno/LEEME.md) y es el que citan las portadas. Las tres redes de aquí siguen siendo el ensayo de quitar una cosa cada vez.

Una letra crece 100 pasos desde una célula. Se le arranca un disco de 4 a 12 células de radio, con el centro al azar sobre ella, y se la deja sola hasta el paso 2.000. Son 36 formas y 64 heridas en cada una: 2.304 casos por red. Las tres redes reciben las mismas heridas y el mismo azar.

El umbral de «bien», 0,90 de parecido, se fijó antes de medir ninguna red: [`UMBRAL.md`](UMBRAL.md). La otra medida, si la letra aún se reconoce, es más blanda. Se añadió después de ver la red anterior y antes de medir estas.

| Fichero | Qué es |
|---|---|
| `examen.cpp`, `../medir.h`, `../nucleo.h` | el examen y la red, solo hacia delante |
| `../nav/nav.cpp`, `plantilla-examen.js`, `monta_examen.py` | el mismo núcleo para el navegador: es el que se lanza desde la página (`web/escribe-examen.js`) |
| `casos_con.csv.gz`, `casos_memoria.csv.gz`, `casos_sin.csv.gz` | caso a caso: la que se rompe y se cura, la que tiene memoria larga sin averías y la que no tiene ninguna de las dos |
| `examen --recien-herida`, `base_con.csv.gz`, `base_memoria.csv.gz`, `base_sin.csv.gz` | si la letra ya se reconoce justo después de arrancarle el trozo, antes de que la red haga nada |
| `resume.py` | de los casos a `examen.json` y `resumen.txt` |
| `hitos/` | un examen más corto en cada momento guardado del entrenamiento |
| `orden_desde_cero.csv.gz`, `orden_despues.csv.gz` | empezar con averías o empezar sin ellas |
| `datos_crece.py`, `frases.py`, `tablas.py`, `dibuja.py` | de todo lo anterior a `web/datos-crece.js` |
| `comprueba_numpy.py`, `comprobacion_numpy.txt` | la misma red escrita aparte en numpy |
| `compara_web.py`, `web1.json`, `web99.json`, `comprobacion_web_*.json` | el examen del navegador contra este, caso a caso |
| `edades.py`, `edades.json` | cuántos pasos seguidos llega a vivir una letra mientras se entrena |

```bash
g++ -O3 -march=native -ffast-math -fno-finite-math-only -fopenmp examen.cpp -o examen
./examen ../red-ercel-30000.bin 64 con.csv AB 1          # unos minutos por red, con cuatro núcleos
python3 resume.py casos_con.csv casos_sin.csv examen.json casos_memoria.csv
(cd .. && python3 targets.py) && python3 datos_crece.py  # escribe datos.js: las cifras que llevó la página
```

Para saber si se reconocen recién heridas, el mismo examen parado ahí. Solo con el brazo `A`, el de las heridas, y tarda 16 segundos por red:

```bash
./examen ../red-ercel-30000.bin 64 base.csv A 1 --recien-herida
awk -F, 'NR > 2 && $1 == $5' base.csv | wc -l            # 2049
```


| Se reconocen, de 2.304 | Recién heridas | 100 pasos después | 1.900 después |
|---|---|---|---|
| La que se rompe y se cura | 2.049 | 2.131 | 1.870 |
| Con memoria larga, sin averías | 2.051 | 2.058 | 1.756 |
| Sin ninguna de las dos | 2.064 | 1.788 | 669 |

O sea que, a largo plazo, lo que consigue la que se rompe y se cura es que la letra aguante, no que se lea mejor que recién herida.

Con otro procesador los casos empiezan iguales y se van separando pasados unos cientos de pasos, porque cada uno redondea a su manera. Lo repetimos en otra máquina con 576 heridas por red. Cien pasos después de la herida son idénticos casi todos los casos; en el paso 2.000, uno de cada seis. Las medias se mueven como mucho dos milésimas y las que se reconocen pasan de 465, 439 y 163 a 461, 431 y 164.

`../nucleo.h` recorta a ±9 lo que guarda cada célula, como hacía la página cuando se midió. Ahora la página recorta a ±64, que no se alcanza nunca. Con ese tope, en 576 heridas, las medias tampoco cambian: 0,782 cien pasos después y 0,621 en el paso 2.000, las mismas que con ±9.

```bash
clang++ --target=wasm32 -O3 -msimd128 -ffast-math -fno-finite-math-only -std=c++17 -nostdlib -fno-exceptions -fno-rtti -fno-builtin-memset -fno-builtin-memcpy -fvisibility=hidden -Wl,--no-entry -Wl,--export-dynamic -Wl,--export-memory -Wl,-z,stack-size=262144 -Wl,--strip-all ../nav/nav.cpp -o ../nav/nav.wasm
python3 monta_examen.py ../../web                        # escribe ../../web/escribe-examen.js
```
