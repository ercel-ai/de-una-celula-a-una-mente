# Cómo se fijó la manera de elegir entre los intentos

Horas en UTC, 24 de diciembre de 2026.

| fichero | qué es |
|---|---|
| `mide_k.txt` | las 507 búsquedas de desarrollo con las que se fijaron el peso (0,8) y cuántos se releen (8). Salida de `fuente/noche/mide_k.py`, 4:12 y 4:13. Repetida a las 5:48, sale idéntica |
| `cand0` a `cand3.json.gz` | los finales de esas búsquedas. Con ellos se repiten las dos columnas de reconocer y también las del maestro: sus pesos están en `fuente/noche/`, en `m4.bin` y `m4.cab`, y se leen con `puntua.py`. Sale lo mismo, con una o dos milésimas de diferencia. `mide_k.py` lee `m4.pt`, el formato de PyTorch, que no se incluye |
| `suelo.txt` | el 0,05 de dentro del logaritmo no se midió entonces: se probaron 0,02 y 0,1, y se puso uno de en medio. Medido después, da lo mismo |
| `regla-vieja.txt` | con esta misma red, la regla de la primera (32 finales enteros y quedarse con el que mejor reconoce al releer) hace que el juez de fotos reconozca 89,6 de cada 100, no 82,1. Se midió con todo ya cerrado. Se hace con `regla_vieja.js` y `regla_vieja.py`, en `fuente/datos/respaldo/` |
| `plazo.txt` | si las búsquedas acaban a tiempo en la página: 720, en cinco clases de aparato simulado. Las 576 que cita el jurado son otra medida, suya |
| `junta_notas-1.txt`, `primera-tanda.json` | la primera tanda de valoraciones, hoja por hoja y revisor por revisor. De los 640 dibujos con tres notas sale la correlación entre revisores, 0,807 |

## El orden

1. 4:00: la red queda cerrada (`8-practica-2.log`).
2. 4:10: el juez de fotos avisa de que, eligiendo por la nota sola, reconoce 75,1 de cada 100 (`../juez/sin-mirar.json`).
3. 4:12 y 4:13: se fija la regla con las 507 búsquedas. A las 4:13:41 queda escrita y no se ha vuelto a tocar.
4. 4:17: el juez de fotos, con la regla puesta: 82,1. Son los mismos 1.024 casos que dieron el aviso.
5. 4:19: se dibujan los 256 comienzos de la prueba a ciegas propia. A las 4:21 están los votos. No cambiaron ni la red ni la regla. Sí un texto de la página: con esas notas se decidió por debajo de qué nota (0,8) dice «no le sale bien».
6. 4:26 a 4:32: la prueba a ciegas del jurado, con sus 32 comienzos reservados.

Lo que se gana y lo que se pierde: elegir por la nota gusta más a los revisores de IA (309 de 380 contra la regla de antes, con la misma red, según el jurado) y se reconoce menos (82,1 contra 89,6).
