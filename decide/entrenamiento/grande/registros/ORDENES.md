# Lo que se lanzó, tal cual (24-dic-2026, horas UTC)

Todo desde `entrenamiento/grande/`, con `r/` como carpeta de pesos. Aquí los pesos están en `pesos/`. Compilado siempre con `g++ -O3 -march=native -ffast-math -fopenmp -std=c++20`.

`./entrenag salida minutos entrada futuros ritmo`. Lo que no aparece en la orden va con su valor de serie: PLENA 1/3, PPOL 2,5, SIMF 192, PASOSV 20, NM 900, MEJ 1, JUNTAS 0, y si no hay SOLOK, los tamaños los ajusta el programa. `CERO=1` coge los pesos medios de la entrada y pone a cero los pasos y las inercias del optimizador; las partidas se siguen sumando.

| Tanda | Hora | Orden | Sigue de | Acabó |
|---|---|---|---|---|
| tirada | 07:57 | `FOTOS=r/a CADA=5 timeout 420 ./entrenag r/prueba.bin 6 - 128 2e-3` | cero | sola, a los 6 minutos |
| b | 08:11 | `FOTOS=r/b CADA=15 ./entrenag r/b.bin 100 - 128 2e-3` | cero | la paré a las 08:36, a los 24,5 minutos |
| injerto | 08:36 | `./injerta r/b.bin r/c0.bin` | b | añade las 32 medidas del conjunto, con pesos pequeños al azar (semilla 7) |
| c | 08:36 | `CERO=1 TAM=150,250,320 FOTOS=r/c CADA=10 SEMILLA=31 ./entrenag r/c.bin 90 r/c0.bin 48 1.5e-3` | c0 | la paré a las 09:17, a los 40 minutos. Lo guardado es de las 09:15 |
| d | 09:17 | `CERO=1 TAM=430,570,730 FOTOS=r/d CADA=10 SEMILLA=41 ./entrenag r/d.bin 110 r/c.bin 48 1.5e-3` | c | la paré a las 09:43, a los 25,5 minutos. Lo guardado es de las 09:41 |
| f | 09:47 | `SOLOK=6 CERO=1 FOTOS=r/f CADA=15 SEMILLA=51 ./entrenag r/f.bin 90 r/d.bin 48 1.2e-3` | d | entera, 90 minutos. AMIN y AMAX de serie, 230 y 640 |
| g | 11:22 | `SOLOK=6 AMIN=420 AMAX=600 FOTOS=r/g CADA=15 SEMILLA=77 ./entrenag r/g.bin 60 r/f.bin 48 1.0e-3` | f, sin CERO: conserva pasos e inercias | entera, 60 minutos |

No hay tanda e. Iban con `nohup`; b, c, d y f, además, con `nice -n 5`; g, con más prioridad. Mientras entrenaban, la máquina medía otras cosas y abría navegadores: para comparar, usar los pasos y las partidas de los registros, no los minutos.

## La tirada
Seis minutos desde cero para ver si aprendía algo. Su registro (`prueba-tirada.log`) está copiado de la pantalla. Los tamaños crecían con el tiempo, no con lo que cazaba; en b ya es la red la que los hace crecer. De ese programa no quedó copia.

## Con qué programa se entrenó cada una
- b: `versiones/b/`. Sin las medidas del conjunto y buscando a fondo en todas las jugadas.
- c: `versiones/c/`. Rehecha quitando de una copia de las 09:15 lo que se añadió después para probar jugadas conjuntas, que no se usó nunca (JUNTAS). `grande.h` también es el de después; el cambio era de esa misma prueba.
- d, f y g: el programa de esta carpeta. En d aún no existía SOLOK, que sin ponerlo no hace nada. Desde d, un turno se descuenta menos (el reloj `LARGO` pasa de 0,985 a 0,994) y uno de cada ocho mundos es de cualquier tamaño.
- Los `.h` comunes (`mano.h`, `mapa.h`, `mundos.h`, `resuelve.h`…) son los de la carpeta de arriba. A `cerebro.h` se le cambiaron después los nombres, y con el de ahora b y c no compilan: el de entonces está en `versiones/cerebro.h`, y con él sí.

`../desde-cero.sh` lanza las cinco seguidas, de la b a la g, con las semillas fijas. Aun así no sale la misma red: la semilla de b fue la hora, y con varios hilos el orden cambia. Sí debería salir parecida; no se ha comprobado.

## Pesos
- `final.bin`: la foto final de g (`r/g-60.bin`). `final-pagina.bin`: la misma redondeada (`r/qg.bin`), la del examen.
- `pesos/d-20.bin`: la presa de los `y-*`. Es la foto de la tanda d a los 20 minutos (09:37).
- `pesos/qf.bin`: la foto final de f redondeada, la rival de g al elegir entre las dos y la que se probó antes de seguir con g.
- `pesos/b.bin`, `c.bin`, `d.bin`, `f.bin`: el estado entero de cada tanda (pesos, medias e inercias), para seguir desde ahí. De g solo está la foto.

## Medidas
| Fichero | Orden |
|---|---|
| `medidas/tres-cazadoras.txt` (09:41) | por cada tamaño (10 9, 12 10, 14 12, 17 13): `./exv ANCHO ALTO 3 3 4 555` y `VEL=3 ./medirg salida.csv 8 8 555 ANCHO ALTO 3 600 regla:.6,regla:2 mano:2000:.3:0,mano:2000:1:0` |
| `medidas/l-26.csv`, `l-28`, `l-30` y `elec.txt` (11:17) | por cada tamaño (26 16, 28 17, 30 18): `VEL=3 ./medirg l-ANCHO.csv 16 2 787 ANCHO ALTO 6 600 g:r/qf.bin:1200,regla:.3:8:16 g:r/qf.bin:400,g:r/d-20.bin:400` |
| `medidas/esc.csv` y `escoge.txt` (12:22) | `VEL=3 ./medirg esc.csv 16 2 788 30 18 6 600 g:r/qg.bin:1200,g:r/qf.bin:1200 g:r/qg.bin:400,g:r/qf.bin:400` |
| `medidas/x-*`, `y-*`, `z-34`, `z-26` y `examen.txt` (12:26 a 13:16) | `examen.sh r/qg.bin`, una sola vez |
| `medidas/z-42.csv` y `z42.txt` (13:17, después del examen) | `VEL=3 ./medirg z-42.csv 16 2 792 42 26 6 600 g:r/qg.bin:1200,regla:.3:8:16 g:r/qg.bin:400` |
| `medidas/repetido-*.csv` (13:44 a 14:57, en otra máquina) | por cada semilla (424301, 424302, 424303): `VEL=3 ./medirg repetido-SEMILLA.csv 20 4 SEMILLA 30 18 6 600 g:r/qg.bin:1200,regla:.3:8:16 g:r/qg.bin:400` |
| `medidas/ajustes-regla.csv` y `.txt` (14:45, después del examen) | `VEL=3 ./medirg ajustes-regla.csv 32 2 793 30 18 6 600 regla:.1:8:16,regla:.3:8:16,regla:.6:8:16,regla:1:8:16,regla:2:8:16 g:r/qg.bin:400` |
| `medidas/afina-801.csv` (16:28 a 17:18, después del examen) | `afina.sh`, la primera tanda |
| `medidas/afina-660001-1.csv` y `-2.csv` (15:18 a 16:55, después del examen, otra sesión en otra máquina) | `afina.sh`, las dos siguientes |
| `medidas/tope-801.csv` y `tope-660001.csv` (18:35 a 18:58, después del examen) | `afina.sh`, las dos últimas, con hasta 1.024 jugadas |
| `medidas/x-otras-*.csv` (hacia las 16:20) y `repetido-afinada-*.csv` (hacia las 17:00), de esa otra sesión | por cada semilla del examen: `VEL=3 ./medirg SALIDA.csv 20 4 SEMILLA 30 18 6 600 regla:.1:8:16,regla:1:8:64 g:r/qg.bin:400`, y lo mismo con `regla:.6:8:256` |
| `medidas/x-afinada-*`, `y-afinada-*`, `z-*-afinada` y `afinada.txt` (desde las 17:19) | la segunda mitad de `examen.sh`, sin trazas |

En los `.sh`, `medirg7` es `medirg.cpp` compilado y `entrenag5`, `entrenag.cpp`.
