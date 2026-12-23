# Repetirlo

## Lo que hace falta

| Para | Hace falta |
|---|---|
| ver la obra | un navegador con WebGL2 |
| `make prueba` | Linux, Node 22, g++ 13, clang 18 con lld, Python 3 |
| recompilar el motor de los dibujos | `pip install ziglang==0.17.1` (con otras versiones no sale el mismo fichero) |
| volver a entrenar la que escribe | AVX-512 |
| volver a entrenar la que anda | clang 18 y AVX-512 |
| volver a entrenar la que dibuja | AVX-512 y AMX bf16, unos 13 GB de disco |
| volver a entrenar la que caza | AVX2 o mejor |

En Ubuntu 24.04: `sudo apt install g++ clang lld nodejs python3-numpy`. Lo que falte se salta en las pruebas y se dice cuál es.

## Exámenes grandes

```
# La que anda: 192 cuerpos por caso (un minuto)
cd cuerpo/entrenamiento && ./compila.sh && node medidas.mjs k_fase2.bin s3_ult.bin

# La que caza: 480 partidas contra la presa perfecta (unos 8 minutos)
cd decide/entrenamiento
g++ -O3 -march=native -ffast-math -fopenmp -std=c++20 medir.cpp -o medir
./medir salida 10 16 424201 pesos.bin:1200 pesos.bin:0 directas

# La que dibuja: 25.600 dibujos (unos 3 minutos por núcleo de cuatro)
mkdir salida && cd salida
for i in 0 1 2 3; do node ../dibujo/fuente/datos/respaldo/examen.js $i 4 & done; wait
for i in 0 1 2 3; do cmp ex$i.json ../dibujo/registros/examen/25600/ex$i.json; done   # no dice nada: son iguales
```

## Entrenar desde cero

```
cd decide/entrenamiento && ./desde-cero.sh nueva     # 34 minutos
cd cuerpo/entrenamiento && ./desde-cero.sh nueva     # 32 minutos, y 13 más con las rodillas cruzadas
```

Los tiempos son en cuatro núcleos. Cada guion sigue las fases del entrenamiento original y acaba con unos pesos que se pueden examinar con las órdenes de arriba.

**La que escribe.** `entrenamiento/registros/ORDENES.md` tiene las órdenes exactas. Primero, `python3 targets.py` dibuja las formas con la letra Archivo.

**La que dibuja.** Dentro de `dibujo/fuente/`: bajar los garabatos (`datos/baja.sh`, unos 13 GB), prepararlos (`datos/prep.py` y `entrenador/a_bin.py`), compilar el entrenador (`entrenador/compila.sh`) y entrenar 78 minutos. Órdenes exactas en `dibujo/registros/ORDENES.md`.
