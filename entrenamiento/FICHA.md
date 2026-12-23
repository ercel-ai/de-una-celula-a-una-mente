# La que escribe

| | |
|---|---|
| Qué hace | A partir de una célula, hace crecer una letra o el logotipo, y lo recompone en parte si se le quita un trozo |
| Tipo | Autómata celular neuronal: 40 × 40 células, 16 números por célula |
| Tamaño | 8.320 números comunes y 128 por forma: 36 formas y las nueve placas del símbolo, 14.080 en total |
| Aprendió con | 36 formas a 40 × 40: letras y signos dibujados con la tipografía Archivo (OFL) y el logotipo de Ercel (`targets.py`) |
| Entrenamiento | 30.000 vueltas desde cero, 4 núcleos, sin tarjeta gráfica. Compartió la máquina con otra red |
| Corre en | La tarjeta gráfica del visitante, con WebGL2 (`web/vida.js`) |

**Dónde falla.** Lo que se le borra vuelve solo en parte, y con miles de pasos las letras se van deformando. Las cifras, en [Resultados](../docs/RESULTADOS.md#la-que-escribe).

**No sabe leer.** No sabe qué es una letra ni una palabra: cada célula solo ve a sus ocho vecinas. Las palabras se escriben poniendo una hoja al lado de otra.

**Ficheros.** `nca.cpp` es el entrenador, `targets.py` las formas, `exporta.py` y `exporta_hitos.py` pasan los números a la página, `mira.py` los prueba con numpy. El símbolo de la obra, en nueve placas, está en [`placas/`](placas/LEEME.md). El examen, con sus 2.304 heridas, está en [`examen/`](examen/LEEME.md), y `comprueba.cpp` es otro más corto, escrito aparte. Los registros y las órdenes, en [`registros/ORDENES.md`](registros/ORDENES.md).
