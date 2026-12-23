# La comparación con PyTorch

- `../entrena.py`: el entrenador en PyTorch con el que empezamos. Usa `red.py`, `datos.py` y `clases.py` de `fuente/datos/`. Es el que va por debajo de 500 dibujos por segundo.
- `banco.py`: el mismo paso de entrenamiento con 80 lotes ya hechos, en un solo proceso de cuatro hilos. `--at mano` es la atención de `red.py`; `--at sdpa`, `scaled_dot_product_attention(is_causal=True)`. La primera vez crea los lotes.
- `banco4.py`: la versión más rápida que conseguimos en PyTorch. Cuatro procesos de un hilo, cada uno con su cuarto del lote, gradientes sumados en memoria compartida, pérdida de forma fija para que `torch.compile` vea un solo grafo, y las mismas licencias de coma flotante que el C++.
- `entorno.sh`: páginas grandes y jemalloc, que también le vienen bien a PyTorch aquí.
- `lotes.py`: pasa los mismos lotes al formato del programa en C++. `mide2.sh`: la medida que está en los datos.

Las rutas son las de la máquina donde se entrenó (`trabajo/`): hay que cambiarlas. Hacen falta los dibujos de Google (`fuente/datos/baja.sh` y `prep.py`), PyTorch 2.16 y una CPU con AMX.
