# Que «La que dibuja» no repita el mismo dibujo: reglas escritas antes de entrenar

Escrito el 25 de diciembre de 2026 a las 05:21 UTC, antes de entrenar nada y antes de que ninguna red termine un solo comienzo de los de prueba.

## Por qué

Tras practicar con premio, la red se entiende mucho más y se repite mucho más: doce bicicletas pedidas, doce casi iguales. Lo dijo el quinto jurado (fallo 8) y lo decíamos nosotros en letra pequeña: 214 de 256 cosas son menos variadas que antes. El premio no pedía otra cosa. Ahora se le pide también que no se parezca a sus otros intentos.

## Qué se compara

- **La de ahora**: la tercera red, la de la obra (`primer-intento/pesos.js`).
- **La de antes**: la segunda, la que se repetía menos.
- **La nueva**: la misma red de ahora después de practicar con premio también por la variedad. Se elige con los comienzos de desarrollo y se cierra, con su huella, antes de abrir los de prueba.

La temperatura y la forma de elegir de la página no cambian: la red nueva tiene que valer sin tocar la página.

## Comienzos

Del último millar de cada cosa, que nunca se ha usado para aprender, quitando los 100 por cosa del examen y los 2.544 que se gastaron en `primer-intento/`. Los saca `comienzos.py` con la semilla 25122026. `comienzos.json`, sha256 `d33a24031ad2e97fbdd0cdbcbc82a516307099b9289e33106a80e7acb1642e2b`.

- **Desarrollo**: 1.024, cuatro por cosa. Para decidir mientras se entrena. No cuentan para el resultado.
- **Prueba**: 1.400. Cuatro por cosa en las 256 (1.024) y otros cuatro en las 94 que también tienen red de Google.
- **Las flojas**: 120 más, 40 de bicicleta, 40 de coche y 40 de dragón. Se cuentan aparte.

## Cómo se mide

1. **Variedad**, igual que la vez anterior: 16 primeros intentos del primer comienzo de cada cosa, con el motor de la página, y la distancia media entre sus fotos (0 es el mismo dibujo; 1, nada en común).
2. **Variedad a ojos de otro**: revisores de IA ven, sin saber de quién son, doce intentos de una red y doce de la otra desde el mismo comienzo, y dicen en cuál de los dos grupos hay dibujos más distintos entre sí.
3. **Si se entiende**: revisores de IA que solo dicen qué ven, a ciegas, eligiendo entre las 256 cosas. Es la medida que vale, porque no aprendió de los mismos dibujos que quien da el premio. Ninguno ve dos finales del mismo comienzo.
4. El juez de fotos que examina (`datosweb2/juez.pt`), que ni premia ni elige, y el examen de adivinar de 25.600 dibujos.

## Cuándo se cambia la red de la obra

Hacen falta las cinco. Los márgenes son al 95 %, sorteando cosas enteras 10.000 veces.

1. **Variedad**: recupera al menos la mitad de lo que se perdió, o sea, su distancia media llega a la mitad del camino entre la de ahora y la de antes, medidas las tres en estos comienzos nuevos.
2. **Variedad a la vista**: los revisores dicen que la más variada es la nueva, con el extremo bajo del margen por encima del 60 % de los votos que se decantan.
3. **Se entiende igual**: a la primera, en los 1.024, los revisores reconocen tantos dibujos de la nueva como de la de ahora: el extremo bajo de la diferencia queda por encima de −5 puntos. Con 1.024 por red, eso solo pasa si la caída de verdad es de uno o dos puntos como mucho.
4. **Con 48** (32 en móvil), el juez de fotos no la reconoce menos: el extremo bajo queda por encima de −3 puntos.
5. **Adivinando** no baja más de un punto en ninguno de los cinco cortes del examen.

Si falla alguna, se queda la de ahora y se cuenta.

## Qué se cuenta pase lo que pase

- Cuántas cosas quedan más y menos variadas, y bicicleta, coche y dragón, una a una.
- El juez de fotos a la primera, y a cuál prefieren los revisores.
- Cuántas cosas empeoran y cuáles.
- Lo que se consigue sin entrenar, solo subiendo la temperatura, para saber si la práctica añade algo.
- Las cifras a ciegas de las tres redes en las 256 cosas, a la primera y con 48, para que los titulares salgan todos de la misma medida.
- El control contra Google que faltaba: la red de ahora eligiendo entre los 48 de sketch-rnn y entre los suyos, con la misma regla.
