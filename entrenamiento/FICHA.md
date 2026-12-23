# La que escribe

| | |
|---|---|
| Qué hace | A partir de una célula, hace crecer una letra y la repara si se le quita un trozo |
| Tipo | Autómata celular neuronal: 40 × 40 células, 16 números por célula |
| Tamaño | 8.320 números comunes y 128 por forma |
| Aprendió con | Letras y signos dibujados con la tipografía Archivo (OFL), a 40 × 40 (`targets.py`) |
| Entrenamiento | 30.000 vueltas desde cero, 4 núcleos, sin tarjeta gráfica |
| Corre en | La tarjeta gráfica del visitante, con WebGL2 (`web/vida.js`) |

**No sabe leer.** No sabe qué es una letra ni una palabra: cada célula solo ve a sus ocho vecinas. Las palabras se escriben poniendo una hoja al lado de otra.

**Ficheros.** `nca.cpp` es el entrenador, `targets.py` las formas, `exporta.py` y `exporta_hitos.py` pasan los números a la página, `view.py` los prueba con numpy. Los registros y las órdenes, en [`registros/ORDENES.md`](registros/ORDENES.md).
