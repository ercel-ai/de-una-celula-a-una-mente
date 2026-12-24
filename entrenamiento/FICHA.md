# La que escribe

| | |
|---|---|
| Qué hace | A partir de una célula, hace crecer una letra o el logotipo, y lo recompone en parte si se le quita un trozo |
| Tipo | Autómata celular neuronal: 40 × 40 células, 16 números por célula |
| Tamaño | 8.320 números comunes y 128 por forma: 36 formas y las nueve placas del símbolo, 14.080 en total |
| Aprendió con | 36 formas a 40 × 40: las 26 mayúsculas y cinco signos, dibujados con la tipografía Archivo (OFL, `targets.py`), y el símbolo y las letras e, r, c y l del logotipo de Ercel (`nuevared/glifos.py`) |
| Entrenamiento | 51.000 vueltas desde cero, 78 minutos, sin tarjeta gráfica. Casi todo el rato compartió la máquina con otra red |
| Corre en | La tarjeta gráfica del visitante, con WebGL2 (`web/vida.js`) |

**Dónde falla.** Lo que se le borra vuelve solo en parte. Y no sabe cuándo parar: a los 90 pasos de nacer, o de que su luz dé un salto, cada célula se duerme por una regla escrita a mano. Sin ella, con miles de pasos las letras se van deformando. Las cifras, en [Resultados](../docs/resultados/la-que-escribe.md).

**Cuánto se recupera.** Con la fórmula de una [revisión de estos autómatas](https://arxiv.org/abs/2604.24990), en la que 100 % es volver a estar como antes de la herida y 0 % quedarse como recién herida: 65,0 % a los 100 pasos y 65,0 % a los 1.900. Es con la regla de dormirse: sin ella, a los 1.900 se queda en un 16,5 %. La que solo practicó crecer va a peor: −12,7 y −44,2 %. Las cifras de esa revisión se miden de otra manera y no se pueden comparar con estas ([por qué](sueno/LEEME.md#con-la-fórmula-de-otros)).

**Un solo número la puede dejar en blanco.** Sin el 6.204, el sesgo de una de sus 128 neuronas, no aparece ninguna de 256 letras (la e, la r, la c y la l, 64 veces cada una); con las 36 formas se queda en blanco un 97 % de las veces. Ese número no guarda cómo se escribe: sujeta un freno. Quitando la neurona entera ninguna queda en blanco, aunque salen peores y se reconocen 206. Otros 31, quitados de uno en uno, también estropean las letras. Y con 3.095 apagados a la vez, que se buscaron, sigue escribiendo «ercel», peor: el parecido baja de 0,92 a 0,81 ([`poda/`](poda/LEEME.md)).

**No sabe leer.** No sabe qué es una letra ni una palabra: cada célula solo ve a sus ocho vecinas. Las palabras se escriben poniendo una hoja al lado de otra.

**Ficheros.** `nca.cpp` es el entrenador, `targets.py` las formas, `exporta.py` pasa los números a la página y `mira.py` los prueba con numpy. La red está escrita una vez, en `nucleo.h`, para los exámenes y para el navegador. Las letras de la marca, en `nuevared/`, y dormirse, en [`sueno/`](sueno/LEEME.md). El símbolo de la obra, en nueve placas, en [`placas/`](placas/LEEME.md). El examen, con sus 2.304 heridas, está en [`examen/`](examen/LEEME.md), y `comprueba.cpp` es otro más corto, escrito aparte. Los registros y las órdenes, en [`registros/ORDENES.md`](registros/ORDENES.md).
