# Los entrenamientos de la noche del 23 al 24 de diciembre de 2026

Horas en UTC. Todo en la misma máquina de cuatro núcleos de servidor, sin tarjeta gráfica. Los registros son lo que escribió cada programa.

| fichero | empieza | dura | qué es y qué cambia | qué fue de él |
|---|---|---|---|---|
| `1-prueba-192.log` | 23 dic, 22:17:58 | 4 min | la red del tamaño de antes (6 capas, 192 de ancho, 2.571.595 números) con el entrenador que ya sabe leer notas, 12 minutos previstos. Iba a compararse con una de 256, que no llegó a empezar | tirado: hacía falta la máquina para el maestro |
| `2-maestro-1.txt` | 23 dic, 22:26:33 | 6,4 min | la red que pone nota, con la primera tanda de valoraciones (9.408). Antes hubo dos arranques, a las 22:22 y 22:24, que fallaron por un error de programa sin llegar a aprender | tirado: lo sustituye el segundo |
| `3-maestro-2.log` | 23 dic, 22:40:56 | 7,8 min | la que pone nota, con dos tandas (18.944) | sirvió: puntuó los 20,2 millones de dibujos de aprender |
| `4-red-mayor.log` | 23 dic, 23:18:45 | 84 min; valen 80 | la red que dibuja, desde cero: 6 capas, 256 de ancho, 4.428.044 números, sabiendo qué dibujos son buenos. Se paró a mano y se sigue desde el punto guardado del minuto 80 | en la obra (primera parte) |
| `5-maestro-3.log` | 24 dic, 0:43:09 | 18 min | la que pone nota, desde los pesos de la red mayor y con tres tandas (28.352) | sirvió: puntuó la primera práctica |
| `6-practica-1.log` | 24 dic, 1:23:25 | 62 min | la red que dibuja, desde el minuto 80, con 35 de cada 100 lotes de sus propios finales | en la obra (segunda parte) |
| `7-maestro-4.log` | 24 dic, 2:25:30 | 11,5 min | la que pone nota, con las cuatro tandas (39.552) | sirvió: puntuó la segunda práctica |
| `8-practica-2.log` | 24 dic, 2:54:39 | 65 min | la red que dibuja, con 40 de cada 100 lotes de sus propios finales | es la segunda red, la que después practicó con premio |
| `9-repeticion-fotos.log` | 24 dic, 4:28:26 | 4 min | repetir el principio de la 4, con las mismas órdenes, para guardar fotos de los primeros momentos | sirvió para la pantalla «Así aprendió a dibujar» |

No son entrenamientos, pero van aquí: `puntuar-20M.log` (la nota de los 20,2 millones, 23 dic, 22:48:54 a 23:18), `haz_notas.log` (de nota a bueno, regular y flojo), `practica-1-dibujos.log` (641.132 finales, 1:01 a 1:22) y `practica-2-dibujos.log` (611.229 finales, 2:37 a 2:54).

## Cómo se leen

- De la red que dibuja, cada línea: minuto, paso, dibujos vistos, dibujos por segundo, puntos por segundo, ritmo de aprendizaje y, tras la barra, la pérdida, sus partes y cuánto adivina en ese lote. `VAL` y `FIN VAL`: con los 12 lotes que no entrena, `acierta` es la parte que adivina.
- En las prácticas, los dibujos vistos incluyen los suyos: `parte` dice cuántos lotes lo son.
- De la que pone nota: `propias: corr` es la correlación con valoraciones apartadas; `jueces`, lo mismo con 384 dibujos que había puntuado el jurado (`../jueces/`). Esos 384 solo miden: no se entrena con ellos.
- `comprobar-noche.txt`: las derivadas del entrenador contra las de PyTorch, con los pesos finales. Se explica en `ORDENES.md`.
