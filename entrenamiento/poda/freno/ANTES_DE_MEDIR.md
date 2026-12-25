# Si el 6.204 decide el grosor: qué se va a medir (escrito antes, 25-dic-2026, 07:19 UTC)

La página dice que un solo número decide el grosor de las letras de «La que escribe», y lo que se midió para decirlo son células encendidas. Esas cifras (`obra.json`) ya las hemos visto. De esa medida no nos consta que se escribiera nada antes.

Aquí se repite con otro programa, `valores.cpp`, que usa el motor en C++ del examen, y con otro azar (semilla 2). Red de la página, sus 36 formas, 32 veces cada una, los mismos 20 valores de −3 a 0. Se mide a los 100 pasos y a los 700, que es hasta donde la deja vivir la pantalla. Aparte, de −0,45 a −0,25 de centésima en centésima, a los 100.

**El grosor** sale de lo lejos que quedan del borde las células del trazo. **El largo** es lo que mide la línea al adelgazarlo hasta una célula. Se han elegido con los 36 moldes, no con lo que escribe: si se engordan una célula por cada lado, el grosor sube 1,9 de media (tendría que subir 2) y el largo se queda en 0,96 veces el suyo. Además se busca qué molde, engordado o adelgazado, se parece más a cada letra: si solo cambia el grosor, ese parecido no baja.

Qué contará como qué, con las medias de cada forma:

1. **Baja en las 36** si en ninguna suben las células encendidas al pasar de uno a otro de los siete valores de la obra (−2, −1,25, el suyo, −0,6, −0,4, −0,3 y 0). Con los 20 se dirá en cuántas sube alguna vez, y cuánto.
2. **El mejor parecido está en su valor** si lo está el de la media de las 36 y, en 27 o más, el suyo es ese o uno de los dos de al lado (−1 y −0,8).
3. **Es un corte brusco** si las células, respecto a las que salen con su valor, pasan de más de la mitad a menos de la décima parte en 0,1 o menos.
4. **Es grosor** si se cumplen las dos cosas: en las 36, sin excepción, el trazo es más grueso con −2 que con el suyo y más delgado con −0,5; y, hacia cada lado, al menos la mitad de lo que cambian las células, en logaritmos, es del grosor. Si falla la segunda, se dirá que decide cuántas células se encienden, no el grosor.
5. **La letra se deforma** además, si el parecido con el mejor molde, engordado o adelgazado, baja más de 0,05 con −2 o con −0,5.
6. **Es especial de este número** si ningún otro de los 128 sesgos cambia el grosor la mitad que él. A cada uno se le suma ±0,15, ±0,3, ±0,5, ±1,1 y ±2,1, ocho veces cada forma, y cuenta lo que va del trazo más grueso al más delgado entre los que dejan una letra: parecido medio con el mejor molde de 0,74 o más. Si alguno llega, se dirá cuántos.
7. **A las otras redes les pasa igual** si, con el freno de cada una (`../frenos.json`), el trazo es más grueso sumándole −1,1 y más delgado sumándole 0,3 en al menos 30 de las 32 formas que aprendieron todas. Son las dos entrenadas otra vez desde cero, la que solo practicó crecer y la de memoria larga sin averías.
8. **Se sostiene** si entre −2 y −0,5 las células a los 700 pasos se separan menos de un 5 % de las de los 100.

Se mide una vez y se publica lo que salga.

## Después de medir, 08:33 UTC
Se midió una vez, de 07:19 a 08:31 UTC. Antes se había probado el programa con la semilla 1, con su valor y con 0, y da lo mismo que `apaga.cpp`. Con lo escrito arriba:

1. Baja en las 36: sí.
2. El mejor parecido, en su valor: sí. En 16 formas es el suyo, en 19 uno de los de al lado y en la P, −1,1.
3. Corte brusco: sí, de −0,36 a −0,29.
4. Es grosor: **no se cumple**, porque se pidió sin excepción. Con −2 el trazo es más grueso en 34 de 36, y con −0,5, más delgado en 35. Fallan la M y el logotipo. La otra mitad sí: del grosor es el 58 y el 66 % de lo que cambian las células.
5. Se deforma: sí. El parecido con el mejor molde baja de 0,91 a 0,81 y a 0,79.
6. Es especial: **no**. Otros diez sesgos llegan a la mitad.
7. A las otras redes: a tres de cuatro. A una de las dos entrenadas otra vez, no.
8. Se sostiene: **no** con −2 ni con −1,75. Con los demás, sí.

El punto 6 estaba mal pensado: una mancha que lo tapa todo se parece mucho a un molde muy engordado, y tres de los diez cuentan por eso. Con el parecido de siempre, que se miró después, llegan once. Por ninguno de los dos caminos es el único.
