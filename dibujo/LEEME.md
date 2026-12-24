# «La que dibuja»: la IA que termina tus dibujos

Empiezas un dibujo y una red neuronal pequeña imagina a la vez decenas de maneras de acabarlo. Todo ocurre en el navegador, sin servidor.

## Qué hay aquí

| ruta | qué es |
|---|---|
| `index.html`, `dibujo.js`, `dibujo.css`, `celula.glsl.js` | la pieza, suelta o dentro de la portada (`window.PIEZAS.dibujo`) |
| `pesos.js` | la red entrenada: 4.427.020 números, casi todos a 6 bits |
| `motor.js` | el motor que la mueve en el navegador: C compilado a WebAssembly, en hilos aparte |
| `fuente/datos` | descarga y preparación de los garabatos, definición de la red (`red2.py`; `red.py` es la primera), examen |
| `fuente/entrenador` | el entrenador, en C++ y con las derivadas escritas a mano |
| `fuente/motor` | el motor en C, la exportación de los pesos y sus comprobaciones |
| `fuente/noche` | cómo se mejoró: la red que pone nota, la práctica y sus datos |
| `fuente/pieza` | la escena, por partes (`monta.py` las une en `dibujo.js`) |
| `fuente/pesos-completos.bin` | los pesos sin comprimir |
| `datos.js` | las cifras y las muestras que enseña la hoja de respaldo (`fuente/datos/respaldo/hazdatos.py`) |
| `dibujo-examen.js` | 512 dibujos no vistos, para repetir el examen en el navegador de quien mira |
| `registros/` | los registros originales de cada entrenamiento y cada prueba, con sus órdenes |

## La red

- Transformer de 6 capas y 256 de ancho. Lee el dibujo punto a punto y decide el siguiente: o levanta el lápiz, o termina, o sigue en una de las 256 x 256 posiciones de la hoja.
- Una sola red hace las dos cosas: mirar (a ciegas, qué puede ser) y dibujar (ya con una idea). Tu trazo se lee una vez y todos los dibujos imaginados parten de esa misma lectura. Por eso caben 1.024 a la vez.
- Memoria: cada dibujo a medias guarda lo que ya ha leído y tu trazo solo se lee una vez, para todos. Sin eso salen los mismos dibujos, bit a bit, pero cada uno cuesta unas 42 veces más multiplicaciones. En la página se le puede quitar y devolver.
- Se pone nota. En cada punto dice qué nota espera que tenga el dibujo cuando lo acabe. De su idea favorita empieza 48 dibujos a la vez (32 si el aparato tiene menos de seis núcleos o es un móvil), a medias abandona los que prometen menos, sigue por varios caminos los que prometen más y, a los ocho con mejor nota, los vuelve a mirar enteros sin decirse qué quería dibujar: suma a la nota lo que los reconoce y enseña el primero.
- Si la mitad de esos intentos levanta el lápiz sin añadir nada, entiende que tu dibujo ya está acabado y lo deja como está.
- La probabilidad de lo que más se dibuja (casa, cara, gato, sol y otras 18 cosas) se multiplica por 2,5 y la del granero, por 0,15. Es una suposición nuestra, puesta a mano: los datos tienen tantos graneros como casas. Los porcentajes que enseña la página ya llevan ese retoque. En los exámenes no se usa.

## Los datos

Quick, Draw! de Google (licencia CC BY 4.0). 256 cosas, 20,2 millones de garabatos para entrenar. Los 1.000 últimos de cada cosa quedaron fuera: solo se usan para examinarla y compararla, y 128 de ellos, para fijar la regla con la que elige.

## El entrenamiento

Desde cero, 3 horas y 27 minutos en 3 etapas, con cuatro núcleos de un procesador de servidor (Intel Xeon con AMX, a 2,1 GHz) y sin tarjeta gráfica. 71.238 pasos y 17,4 millones de dibujos vistos, elegidos al azar: 13,7 de personas, alguno repetido, y 3,7 suyos, de practicar, que salen varias veces cada uno. No cuenta el tiempo de poner notas ni de generar la práctica.

La primera red (2,6 millones de números, 78 minutos) adivinaba bien y dibujaba flojo. La de ahora se hizo en una noche, por este orden, y está contada paso a paso en `registros/ORDENES.md`:

1. Revisores de IA, no personas, pusieron nota a ciegas a dibujos terminados, en cuatro tandas repartidas por la noche: 39.552 en total.
2. Con las dos primeras tandas (18.944) aprendió otra red, el maestro, a poner nota. El maestro puntuó los 20,2 millones de dibujos de aprender. Con las otras dos se afinó para la práctica.
3. La red que dibuja aprendió desde cero sabiendo cuáles eran buenos, para poder pedirle uno bueno.
4. Practicó dos veces: terminó 106.205 comienzos muchas veces (1.252.361 finales), el maestro los puntuó y siguió aprendiendo con ellos mezclados con los de las personas.

Al entrenar son 4.428.044 números. Los 1.024 de más son las marcas de bueno, regular y flojo; en la página solo queda la de bueno, sumada a la de cada cosa.

El maestro no va en la página. Lo que queda dentro de la red es la nota que se pone ella.

## El examen

25.600 dibujos que nunca había visto, 100 de cada cosa, con los mismos pesos a 6 bits y el mismo motor que usa la página. Se le enseña solo una parte del dibujo y tiene que adivinar qué es. Al azar acertaría el 0,4 %. Mide adivinar, no terminar el dibujo. Son dibujos que el juego de Google ya había dado por buenos. Los registros en bruto y las órdenes están en `registros/ORDENES.md`.

| parte del dibujo | acierta a la primera | entre sus tres primeras |
|---|---|---|
| 15 % | 20,0 % | 37,8 % |
| 25 % | 31,2 % | 53,0 % |
| 50 % | 55,7 % | 77,5 % |
| 75 % | 75,8 % | 91,3 % |
| 100 % | 82,2 % | 94,7 % |

## ¿Dibuja mejor que la primera?

Sí, según revisores de IA. Una prueba a ciegas con 32 comienzos que no conocía quien la entrenó, y con las condiciones escritas antes de que existiera (128 dibujos de cada red):

| | la primera | la de ahora |
|---|---|---|
| dibujos flojos | 60 % | 7 % |
| nota media, de 0 a 3 | 1,23 | 2,46 |
| la eligen, lado a lado | 25 de 384 | 359 de 384 |
| la reconoce una red que solo ve la foto | 90,6 % | 92,2 % |

La última fila es un empate: dibuja mejor, no se la reconoce más. Lo que peor le sale son las bicicletas.

## Repetirlo

```
fuente/datos/baja.sh            # descarga los garabatos
python3 fuente/datos/prep.py    # los convierte en puntos
fuente/entrenador/compila.sh    # necesita un procesador con AMX y AVX-512
# las órdenes exactas de cada etapa están en registros/ORDENES.md
fuente/datos/cierra.sh n3-fin.bin      # exporta y monta la página
fuente/datos/examenes.sh               # la examina
EXAMEN=1 fuente/datos/cierra.sh n3-fin.bin   # la monta otra vez con el resultado del examen
```

Las órdenes exactas, en [`registros/ORDENES.md`](registros/ORDENES.md). El examen grande se repite sin descargar nada: ver [`docs/REPRODUCIR.md`](../docs/REPRODUCIR.md).

## Trabajo previo

La idea de una red que continúa dibujos es de Ha y Eck (sketch-rnn, 2017, arXiv 1704.03477). El tipo de red es de Vaswani y otros (2017, arXiv 1706.03762).

## Lo que no hace

- No ha visto nada fuera de esas 256 cosas. Si le pides otra, lo dice.
- Dibuja como los garabatos de los que aprendió, hechos en 20 segundos.
- Las bicicletas: el cuadro le sale como una caja y el manillar, suelto.
- Las notas que la guiaron y las de la prueba a ciegas son de revisores de IA. No hemos medido si a las personas les gusta más.
- Probada en los motores de Chrome, Safari (WebKitGTK 2.52) y Firefox 162, en una máquina sin tarjeta gráfica. No se ha medido en un teléfono físico.
