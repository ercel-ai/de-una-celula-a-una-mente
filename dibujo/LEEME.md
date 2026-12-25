# «La que dibuja»: la IA que termina tus dibujos

Empiezas un dibujo y una red neuronal pequeña imagina a la vez decenas de maneras de acabarlo. Todo ocurre en el navegador, sin servidor.

## Qué hay aquí

| ruta | qué es |
|---|---|
| `index.html`, `dibujo.js`, `dibujo.css`, `celula.glsl.js` | la pieza, suelta o dentro de la portada (`window.PIEZAS.dibujo`) |
| `pesos.js` | la red entrenada: 4.427.020 números, casi todos a 6 bits |
| `motor.js` | el motor que la mueve en el navegador: C compilado a WebAssembly, en hilos aparte. Sale de `fuente/motor/motor.c`. No se le toca ni la cabecera, porque la prueba a ciegas guarda su huella |
| `fuente/datos` | descarga y preparación de los garabatos, definición de la red (`red2.py`; `red.py` es la primera), examen |
| `fuente/entrenador` | el entrenador, en C++ y con las derivadas escritas a mano |
| `fuente/motor` | el motor en C, la exportación de los pesos y sus comprobaciones |
| `fuente/noche` | cómo se hizo la segunda red: la red que pone nota, la práctica y sus datos |
| `fuente/premio` | cómo se hizo la tercera desde la segunda: la práctica con premio |
| `fuente/variedad` | cómo se hizo la de ahora, la cuarta: la práctica con premio también por no repetirse |
| `fuente/pieza` | la escena, por partes (`monta.py` las une en `dibujo.js`) |
| `fuente/pesos-completos.bin` | los pesos sin comprimir |
| `datos.js` | las cifras y las muestras que enseña la hoja de respaldo (`fuente/datos/respaldo/hazdatos.py`) |
| `dibujo-examen.js` | 512 dibujos no vistos, para repetir el examen en el navegador de quien mira |
| `registros/` | los registros originales de cada entrenamiento y cada prueba, con sus órdenes, y las tres redes de antes |

## La red

- Transformer de 6 capas y 256 de ancho. Lee el dibujo punto a punto y decide el siguiente: o levanta el lápiz, o termina, o sigue en una de las 256 x 256 posiciones de la hoja.
- Una sola red hace las dos cosas: mirar (a ciegas, qué puede ser) y dibujar (ya con una idea). Tu trazo se lee una vez y todos los dibujos imaginados parten de esa misma lectura. Por eso caben 1.024 a la vez.
- Memoria: cada dibujo a medias guarda lo que ya ha leído y tu trazo solo se lee una vez, para todos. Sin eso salen los mismos dibujos, bit a bit, pero cada uno cuesta unas 31 veces más multiplicaciones ([medido con las tres últimas redes](registros/variedad/cuesta-dibujar.txt)). A cuántos por segundo van no se ha medido con la de ahora: la tercera hacía 165 con memoria y 6,1 sin ella en un núcleo, y cada dibujo de la de ahora cuesta un 7 % más, porque pone algún punto más. En la página se le puede quitar y devolver.
- Se pone nota. En cada punto dice qué nota espera que tenga el dibujo cuando lo acabe. De su idea favorita empieza 48 dibujos a la vez (32 si el aparato tiene menos de seis núcleos o es un móvil), a medias abandona los que prometen menos, sigue por varios caminos los que prometen más y, a los ocho con mejor nota, los vuelve a mirar enteros sin decirse qué quería dibujar: suma a la nota lo que los reconoce y enseña el primero. Desde la tercera red elegir aporta menos que antes: a la de ahora, el juez de fotos le reconoce 87,8 de cada 100 al primer intento, 93,1 con cuatro y 93,7 con 48, y los revisores que solo dicen qué ven, 83,2 y 85,4, que es un empate. La regla se puso con la segunda red. Con ella se la reconocía menos que con la regla sencilla de la primera, hacer 32 y quedarse con el que mejor reconoce (82,1 contra 89,6), pero los revisores preferían los dibujos de la regla nueva 309 veces de 380.
- Si la mitad de esos intentos levanta el lápiz sin añadir nada, entiende que tu dibujo ya está acabado y lo deja como está.
- La probabilidad de lo que más se dibuja (casa, cara, gato, sol y otras 18 cosas) se multiplica por 2,5 y la del granero, por 0,15. Es una suposición nuestra, puesta a mano: los datos tienen tantos graneros como casas. Los porcentajes que enseña la página ya llevan ese retoque. En los exámenes de adivinar no se usa. En la prueba a ciegas de la segunda red contra la primera sí, porque compara la página entera, y la primera no lo tenía.

## Los datos

Quick, Draw! de Google (licencia CC BY 4.0). 256 cosas, 20,2 millones de garabatos para entrenar. Los 1.000 últimos de cada cosa quedaron fuera: la red no aprende de ellos. Se usan para examinarla y compararla. Además, 128 sirvieron para fijar la regla con la que elige, y otros 2.048, para decidir durante las dos prácticas con premio, 1.024 en cada una: qué cosas practicar más, con qué pesos quedarse y cuándo parar.

## El entrenamiento

Desde cero, 7 horas y 55 minutos, con cuatro núcleos de un procesador de servidor (Intel Xeon con AMX, a 2,1 GHz) y sin tarjeta gráfica. En tres partes: la segunda red, 3 horas y 27 minutos; la práctica con premio, 2 horas y 29, y la práctica por no repetirse, 1 hora y 59. En total vio 16,5 millones de dibujos de personas, alguno repetido, y practicó 8,6 millones de veces con los suyos.

La primera red (2,6 millones de números, 78 minutos) adivinaba bien y dibujaba flojo.

**La segunda red** se hizo en una noche, y está contada paso a paso en `registros/ORDENES.md`. 71.238 pasos y 17,4 millones de dibujos vistos, elegidos al azar: 13,7 de personas, alguno repetido, y 3,7 suyos, de practicar, que salen varias veces cada uno. No cuenta el tiempo de poner notas ni de generar la práctica. Por este orden:

1. Revisores de IA, no personas, pusieron nota a ciegas a 39.552 dibujos terminados, en cuatro tandas repartidas por la noche. Eran agentes de Claude, y [el encargo está entero](registros/noche/encargo/LEEME.md).
2. Con las dos primeras tandas (18.944) aprendió otra red, el maestro, a poner nota. El maestro puntuó los 20,2 millones de dibujos de aprender. Para la práctica se entrenó otro mayor, primero con tres tandas (28.352) y luego con las cuatro.
3. La red que dibuja aprendió desde cero sabiendo cuáles eran buenos, para poder pedirle uno bueno.
4. Practicó dos veces: terminó 106.205 comienzos muchas veces (1.252.361 finales), el maestro los puntuó y siguió aprendiendo con ellos mezclados con los de las personas.

Al entrenar son 4.428.044 números. Los 1.024 de más son las marcas de bueno, regular y flojo; en la página solo queda la de bueno, sumada a la de cada cosa.

El maestro no va en la página; sus pesos, en `fuente/noche/`. Lo que queda dentro de la red es la nota que se pone ella.

**La tercera** es la segunda después de practicar con premio, esa tarde. Termina 16 veces cada comienzo, sin elegir. Cada final recibe un premio de tres partes: la nota del maestro, cuánto lo reconoce la segunda red al releerlo a ciegas y cuánto lo reconoce un juez que solo ve la foto. Aprende a repetir lo que supera la media de los 16 y a evitar lo que no llega, con un freno, y entre medias sigue viendo dibujos de personas. Son cinco tandas, 180.000 comienzos y 2.837.762 finales; otras cuatro se tiraron. Sus pesos son la media de la última tanda, tres cuartos, y la más larga, un cuarto. Por el camino, los revisores de IA pusieron nota a 5.696 dibujos más, sobre todo para enseñar al maestro qué es una bicicleta. Todo, en [`fuente/premio/`](fuente/premio/LEEME.md).

**La de ahora, la cuarta,** es la tercera después de practicar también por no repetirse, la madrugada siguiente. La tercera se entendía mucho mejor, pero hacía siempre casi el mismo dibujo. Al premio se le suma otro: lo distinto que es cada final de los otros 15 de su comienzo, multiplicado por lo que se entiende. Y para que tuviera de dónde variar, antes de practicar se le mezclaron los pesos de la segunda, que variaba más. Son tres tandas, 132.000 comienzos y 2.024.892 finales; otra se tiró. No se añadió ninguna red ni ninguna nota de los revisores. Todo, en [`fuente/variedad/`](fuente/variedad/LEEME.md).

## El examen

25.600 dibujos que nunca había visto, 100 de cada cosa, con los mismos pesos a 6 bits y el mismo motor que usa la página. Se le enseña solo una parte del dibujo y tiene que adivinar qué es. Al azar acertaría el 0,4 %. Mide adivinar, no terminar el dibujo. Son dibujos que el juego de Google ya había dado por buenos. Los registros en bruto y las órdenes están en `registros/ORDENES.md`.

| parte del dibujo | acierta a la primera | entre sus tres primeras |
|---|---|---|
| 15 % | 20,0 % | 37,8 % |
| 25 % | 31,7 % | 53,0 % |
| 50 % | 55,8 % | 77,4 % |
| 75 % | 75,8 % | 91,3 % |
| 100 % | 82,1 % | 94,7 % |

Practicar por no repetirse le ha costado algo adivinando. Con el dibujo entero acierta 0,8 puntos menos (de 0,4 a 1,2) que la tercera red, y con el 75 %, 0,4 menos (de 0,0 a 0,8). Con menos dibujo, empatan. Las respuestas, en [`resultados/variedad/examen/`](../resultados/variedad/LEEME.md).

## ¿Dibuja mejor que las de antes?

Mejor que la segunda, sí, según un juez de fotos y según revisores de IA. Con la primera no se ha comparado. Contra la tercera no dibuja mejor: se repite menos, y no se ha visto que se la entienda menos.

**La de ahora contra la tercera**, con 1.024 comienzos nuevos y cinco condiciones escritas antes de entrenar:

| | la tercera | la de ahora |
|---|---|---|
| cuánto se diferencian 16 primeros intentos del mismo comienzo: 0, el mismo dibujo; 1, nada en común | 0,363 | 0,430 |
| lo mismo, con ocho elegidos entre 48, que es lo que se ve en la página | 0,281 | 0,316 |
| cuál varía más, según los revisores | 114 veces | 397 veces |
| los reconocen revisores que solo dicen qué ven, con un intento | 80,3 % | 81,7 %, un empate |
| lo mismo, eligiendo entre 48, en 512 | 86,7 % | 85,4 %, un empate |
| cuál está mejor terminado, con un intento | 281 veces | 203 veces |
| lo mismo, eligiendo entre 48 | 248 veces | 239 veces, un empate |

Con un solo intento, a los revisores les parece mejor terminada la tercera. La segunda variaba más que las dos: 0,469. De lo que se perdió al practicar con premio se ha recuperado el 63 % con un intento y el 32 % eligiendo entre 48. Todo, y la comparación con la red de Google, en [`resultados/variedad/`](../resultados/variedad/LEEME.md).

**La tercera contra la segunda**, también con 1.024 comienzos nuevos y sus cinco condiciones:

| | la segunda | la tercera |
|---|---|---|
| los reconoce el juez de fotos, con un intento | 64,6 % | 86,5 % |
| lo mismo, eligiendo entre 48 | 84,6 % | 92,7 % |
| la eligen los revisores, con un intento | 71 veces | 437 veces |
| lo mismo, eligiendo entre 48 | 120 veces | 385 veces |

Lo que empeoró: dibujaba menos variado. Qué más, en [`resultados/primer-intento/`](../resultados/primer-intento/LEEME.md).

**La segunda contra la primera.** Son dos pruebas a ciegas. La que decidió la preparó otra sesión, con las condiciones escritas antes de que la red existiera y 32 comienzos cifrados. La otra la hizo quien la entrenó, con 256 comienzos de personas, con la red y la regla ya cerradas.

| | 32 comienzos cifrados, de cosas muy corrientes | 256 comienzos de personas, de 161 cosas |
|---|---|---|
| dibujos flojos, de la primera a la segunda | del 60 al 7 % | del 57 al 16 % |
| nota media, de 0 a 3 | de 1,23 a 2,46 | de 1,34 a 2,15 |
| eligen la segunda, lado a lado | 359 de 384 | 443 de 512 |
| los reconoce una red que solo ve la foto | de 90,6 a 92,2 % | sin medir |

La última fila es un empate: según los revisores dibujaba mejor, pero no se la reconocía más. Lo que peor le salía eran las bicicletas. Qué prueba cada una y qué no, en [`resultados/a-ciegas/RESULTADO.md`](../resultados/a-ciegas/RESULTADO.md).

## Repetirlo

El examen se repite en un minuto, sin descargar nada: ver [`docs/REPRODUCIR.md`](../docs/REPRODUCIR.md). Entrenarla otra vez pide los garabatos y, para acabar en horas y no en días, un procesador con AMX. Desde la raíz del repositorio:

```
cd dibujo/fuente/datos && ./baja.sh && python3 prep.py   # descarga los garabatos y los convierte en puntos
cd ../entrenador && python3 a_bin.py                     # los junta en tren.bin y examen.bin
./compila.sh e256x6 256 6                                # pide AVX-512; sin AMX compila igual, pero va demasiado lento para entrenar
# la segunda red, tres etapas, orden a orden: dibujo/fuente/noche/LEEME.md
# la práctica con premio: dibujo/fuente/premio/LEEME.md
# la práctica por no repetirse: dibujo/fuente/variedad/LEEME.md
python3 ../motor/exporta.py ../pesos-completos.bin ../../pesos.js    # redondea los pesos (hace falta PyTorch)
```

Sin `calib.pt`, que no se incluye, `exporta.py` hace el redondeo simple y no el fino de la página. `fuente/datos/cierra.sh` y `examenes.sh` son los guiones con los que se montó y se examinó aquella noche; sus rutas (`trabajo/…`) son las de esa máquina.

## Trabajo previo

La idea de una red que continúa dibujos es de Ha y Eck (sketch-rnn, 2017, arXiv 1704.03477). El tipo de red es de Vaswani y otros (2017, arXiv 1706.03762).

## Lo que no hace

- No ha visto nada fuera de esas 256 cosas. Si le pides otra, lo dice.
- Dibuja como los garabatos de los que aprendió, hechos en 20 segundos.
- Sigue repitiéndose. Varía más que la tercera red y menos que las personas: con comienzos distintos de la misma cosa, la distancia media entre sus dibujos es 0,55, y entre los de ellas, 0,61. El ojo, el cuchillo o el micrófono le salen casi siempre iguales.
- Las notas que la guiaron y las de la prueba a ciegas son de revisores de IA. No hemos medido si a las personas les gusta más.
- Probada en los motores de Chrome, Safari (WebKitGTK 2.52) y Firefox 162, en una máquina sin tarjeta gráfica. No se ha medido en un teléfono físico.
