# Que «La que dibuja» dibuje mejor al primer intento: reglas escritas antes de medir

Escrito el 24 de diciembre de 2026 a las 16:31 UTC, antes de entrenar y antes de que ninguna red termine un solo comienzo de los nuevos.

## Qué se compara

- **La de ahora**: los pesos de la página de hoy (`fuente/pesos-completos.bin`, sha256 `ec4e583c8005e618aaf495d3bfdac1298af09ba2b485445a7f1fb7773fb7d507`).
- **La nueva**: la misma red, con el mismo número de números, después de más práctica. Se elige con los comienzos de desarrollo y se cierra antes de abrir los de prueba.
- **La de Google**: sketch-rnn, con las redes, la temperatura (0,1 al primer intento, 0,4 con 48) y la regla de elegir que se fijaron para la comparación anterior. No se retoca nada.

## Comienzos

Salen del último millar de cada cosa, que nunca se ha usado para aprender, quitando los 100 por cosa del examen, de donde salieron todas las pruebas anteriores. Los elige `comienzos.py` con la semilla 24122026. `comienzos.json`, sha256 `3ac81dd3acb2224991449ad8e197841da8246564d157517f92236c61df83bad7`.

- **Desarrollo**: 1.024, cuatro por cosa. Para decidir mientras se entrena. No cuentan para el resultado.
- **Prueba**: 1.400. Cuatro por cosa en las 256 (1.024) y otros cuatro en las 94 que también tienen red de Google (752 en esas 94).
- **Las flojas**: 120 más, 40 de bicicleta, 40 de coche y 40 de dragón. Se cuentan aparte.

A cada dibujo se le deja la primera cuarta parte del trazo y se dice qué tiene que ser, como en las pruebas anteriores. Al primer intento quiere decir uno solo, con la temperatura de la página (0,62). Con 48, la búsqueda de la página, igual para las dos redes.

## Quién juzga

1. **El juez de fotos de siempre** (`datosweb2/juez.pt`), que no se usa para practicar ni para elegir nada durante el entrenamiento. Para premiar mientras practica se entrena otro juez de fotos distinto, con otra forma, otros dibujos y otro grosor de trazo.
2. **Revisores de IA a ciegas**, parejas (izquierda, derecha o igual) con el mismo encargo que en la comparación con Google.
3. **El examen de adivinar** de 25.600 dibujos, para ver si se ha perdido algo de lo que ya sabía.

## Cuándo se cambia la red de la obra

Hacen falta las cinco. Los márgenes son al 95 %, sorteando cosas enteras 10.000 veces.

1. Al primer intento, el juez de fotos reconoce más dibujos de la nueva que de la de ahora en los 1.024, y el extremo bajo del margen pasa de 5 puntos.
2. Al primer intento, los revisores prefieren la nueva a la de ahora: el extremo bajo de los votos con preferencia pasa del 55 %.
3. Con 48, el juez de fotos no la reconoce menos: el extremo bajo de la diferencia queda por encima de −3 puntos.
4. Con 48, los revisores no prefieren la de ahora: el extremo bajo de los votos para la nueva pasa del 45 %.
5. Adivinando no baja más de un punto en ninguno de los cinco cortes del examen.

Si falla alguna, se queda la de hoy y se cuenta.

## Qué se cuenta pase lo que pase

- Nueva y Google, al primer intento y con 48, con el juez y con los revisores.
- Bicicleta, coche y dragón, una a una.
- Cuántas cosas empeoran al primer intento y con 48, y cuáles son las diez que más.
- Si dibuja siempre lo mismo: distancia media entre las fotos de 16 intentos del mismo comienzo, en la de ahora, en la nueva y entre dibujos de personas de la misma cosa.
- Cuánto se entrenó, con qué premio y con qué se decidió parar.
