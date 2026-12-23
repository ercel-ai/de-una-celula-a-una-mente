# Repetirlo

## Lo que hace falta

| Para | Hace falta |
|---|---|
| ver la obra | un navegador con WebGL2 |
| `make prueba` | Linux, Node 22, g++ 13, clang 18.1.3 con lld, Python 3 |
| recompilar el motor de los dibujos | `pip install ziglang==0.17.1` (con otras versiones no sale el mismo fichero) |
| examinar la que escribe y la que caza | AVX-512 |
| volver a entrenar la que escribe | AVX-512 |
| volver a entrenar la que anda | clang 18 y AVX-512 |
| volver a entrenar la que dibuja | AVX-512 y AMX bf16, unos 17 GB de disco, y PyTorch para redondear los pesos |
| volver a entrenar la que caza | AVX2 o mejor |

En Ubuntu 24.04: `sudo apt install g++ clang lld python3-numpy python3-pil python3-orjson`, y Node 22 aparte, de [nodejs.org](https://nodejs.org) (el de Ubuntu es más antiguo). Lo que falte se salta en las pruebas y se dice cuál es.

## Exámenes grandes

```
# La que anda: 192 cuerpos por caso (minuto y medio)
cd cuerpo/entrenamiento && ./compila.sh && mkdir -p run && cp k_fase2.bin s3_ult.bin run/
node datos.mjs salida.json examen     # tiene que salir registros/medidas_nuevas/d_examen.json

# La que caza: 480 partidas contra la presa perfecta (unos 8 minutos)
cd decide/entrenamiento
g++ -O3 -march=native -ffast-math -fopenmp -std=c++20 medir.cpp -o medir
mkdir -p salida
for s in 424201 424202 424203; do ./medir salida 10 16 $s pesos.bin:1200 pesos.bin:0 directas; done

# Lo mismo con una regla escrita a mano en vez de la red (unos 5 minutos)
for s in 424201 424202 424203; do ./medir salida 10 16 $s mano:1200:1:1; done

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

**La que dibuja.** Dentro de `dibujo/fuente/`: bajar los garabatos (`datos/baja.sh`, unos 13 GB), prepararlos (`datos/prep.py`), pasarlos al formato del entrenador (`entrenador/a_bin.py`), compilar (`entrenador/compila.sh`) y entrenar 78 minutos. `motor/exporta.py` los redondea para la página. Órdenes exactas en `dibujo/registros/ORDENES.md`.
