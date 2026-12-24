# Entrenar para que solo un centro vea la luz

- `ANTES_DE_MEDIR.md`: qué contaba como éxito, escrito antes de entrenar.
- `registros/ORDENES.md`: las seis tandas, con sus órdenes y lo que se tiró. Los registros, al lado.
- `nueva.bin`: la red. `../pub.bin`: la de la página, de la que parte y a la que imita.
- `entrena.cpp`: el entrenamiento. Es el de `../../entrena.cpp` con lo que hizo falta aquí, y el motor es el de `../`.

## Idea
A cada centro se le dice si ve la luz y cuántos centros toca (sentidos 28 y 29 de `../mundo.h`). Solo uno, sorteado, recibe el rumbo. La maestra es la red de la página con todos los centros viéndola: la nueva imita sus gestos y también la memoria de cada centro, que es donde queda guardado el rumbo. Pesa más lo de los centros más lejanos (`-imemlejos`).

## Lo aprendido
Con cuerpos de hasta tres centros, el de seis se queda corto: 130 de 192, y 152 si se sigue practicando con la receta buena (c3). Lo que creemos: con tres, a ningún centro le toca oír el aviso de otro que tampoco ve la luz y además pasárselo a un tercero. Con cuatro eso ya pasa, y sale a seis (190) sin haberlos practicado. Es un entrenamiento de cada tipo.

Dos cosas que se apartan de lo escrito antes de empezar: se practicó también con cuatro centros (estaba previsto si no llegaba) y en uno de cada diez cuerpos de varios centros la luz la ven todos.

La red nueva no puede sustituir a la de la página: volcada se levanta 342 de 384, y la de siempre, 361 (hacían falta 350). Por eso va aparte.

## Rehacer y medir
    (cd .. && bash compila.sh)                                     # los tres motores de medir
    node final.mjs 20261224 final.json                             # la tabla entera; con CLASES y COLS se reparte
    node sonda.mjs nueva.bin 900000 cree.json                      # qué cree cada centro y cuánto tarda en enterarse
    RED=nueva.bin node ../montaje.mjs prueba=arma clase=largo casos=100 ayuda=0 despues=1 sigue=1    # el ciempiés, desmontado
    (cd .. && python3 datos_raros.py)                              # el resumen; ../../genera_datos.py lo lleva a los datos de la página
    python3 empaqueta_red.py nueva.bin cree.json                   # la red, como va en la página: red_lejos.json
    (cd ../.. && node datos.mjs ensayos.json ensayos b3_fin:libre/cadena/pesos/b3_fin:1:0)    # el cuerpo de siempre, con otra red
    node medidas/cuerpo-de-siempre/volc.mjs                        # y volcado, con las dos redes que lleva la página

`medidas/` trae lo que salió. Con los mismos compiladores sale idéntico.
