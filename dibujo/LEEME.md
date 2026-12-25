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
| `fuente/premio` | cómo se hizo la de ahora desde la segunda: la práctica con premio |
| `fuente/pieza` | la escena, por partes (`monta.py` las une en `dibujo.js`) |
| `fuente/pesos-completos.bin` | los pesos sin comprimir |
| `datos.js` | las cifras y las muestras que enseña la hoja de respaldo (`fuente/datos/respaldo/hazdatos.py`) |
| `dibujo-examen.js` | 512 dibujos no vistos, para repetir el examen en el navegador de quien mira |
| `registros/` | los registros originales de cada entrenamiento y cada prueba, con sus órdenes |

## La red

- Transformer de 6 capas y 256 de ancho. Lee el dibujo punto a punto y decide el siguiente: o levanta el lápiz, o termina, o sigue en una de las 256 x 256 posiciones de la hoja.
- Una sola red hace las dos cosas: mirar (a ciegas, qué puede ser) y dibujar (ya con una idea). Tu trazo se lee una vez y todos los dibujos imaginados parten de esa misma lectura. Por eso caben 1.024 a la vez.
- Memoria: cada dibujo a medias guarda lo que ya ha leído y tu trazo solo se lee una vez, para todos. Sin eso salen los mismos dibujos, bit a bit, pero cada uno cuesta unas 31 veces más multiplicaciones (42 con la segunda red, que los hacía más largos). En la página se le puede quitar y devolver.
- Se pone nota. En cada punto dice qué nota espera que tenga el dibujo cuando lo acabe. De su idea favorita empieza 48 dibujos a la vez (32 si el aparato tiene menos de seis núcleos o es un móvil), a medias abandona los que prometen menos, sigue por varios caminos los que prometen más y, a los ocho con mejor nota, los vuelve a mirar enteros sin decirse qué quería dibujar: suma a la nota lo que los reconoce y enseña el primero. Con la red de ahora elegir aporta menos que antes: el juez de fotos reconoce 86,5 de cada 100 al primer intento, 92,7 con cuatro y 92,7 con 48. La regla se puso con la segunda red. Con ella se la reconocía menos que con la regla sencilla de la primera, hacer 32 y quedarse con el que mejor reconoce (82,1 contra 89,6), pero los revisores preferían los dibujos de la regla nueva 309 veces de 380.
- Si la mitad de esos intentos levanta el lápiz sin añadir nada, entiende que tu dibujo ya está acabado y lo deja como está.
- La probabilidad de lo que más se dibuja (casa, cara, gato, sol y otras 18 cosas) se multiplica por 2,5 y la del granero, por 0,15. Es una suposición nuestra, puesta a mano: los datos tienen tantos graneros como casas. Los porcentajes que enseña la página ya llevan ese retoque. En los exámenes de adivinar no se usa. En la prueba a ciegas de la segunda red contra la primera sí, porque compara la página entera, y la primera no lo tenía.

## Los datos

Quick, Draw! de Google (licencia CC BY 4.0). 256 cosas, 20,2 millones de garabatos para entrenar. Los 1.000 últimos de cada cosa quedaron fuera: la red no aprende de ellos. Se usan para examinarla y compararla. Además, 128 sirvieron para fijar la regla con la que elige, y otros 1.024, para decidir durante la práctica con premio: qué cosas practicar más, con qué pesos quedarse y cuándo parar.

## El entrenamiento

Desde cero, 5 horas y 56 minutos, con cuatro núcleos de un procesador de servidor (Intel Xeon con AMX, a 2,1 GHz) y sin tarjeta gráfica. En dos partes: la segunda red, 3 horas y 27 minutos, y la práctica con premio, 2 horas y 29.

La primera red (2,6 millones de números, 78 minutos) adivinaba bien y dibujaba flojo.

**La segunda red** se hizo en una noche, y está contada paso a paso en `registros/ORDENES.md`. 71.238 pasos y 17,4 millones de dibujos vistos, elegidos al azar: 13,7 de personas, alguno repetido, y 3,7 suyos, de practicar, que salen varias veces cada uno. No cuenta el tiempo de poner notas ni de generar la práctica. Por este orden:

1. Revisores de IA, no personas, pusieron nota a ciegas a 39.552 dibujos terminados, en cuatro tandas repartidas por la noche. Eran agentes de Claude, y [el encargo está entero](registros/noche/encargo/LEEME.md).
2. Con las dos primeras tandas (18.944) aprendió otra red, el maestro, a poner nota. El maestro puntuó los 20,2 millones de dibujos de aprender. Para la práctica se entrenó otro mayor, primero con tres tandas (28.352) y luego con las cuatro.
3. La red que dibuja aprendió desde cero sabiendo cuáles eran buenos, para poder pedirle uno bueno.
4. Practicó dos veces: terminó 106.205 comienzos muchas veces (1.252.361 finales), el maestro los puntuó y siguió aprendiendo con ellos mezclados con los de las personas.

Al entrenar son 4.428.044 números. Los 1.024 de más son las marcas de bueno, regular y flojo; en la página solo queda la de bueno, sumada a la de cada cosa.

El maestro no va en la página; sus pesos, en `fuente/noche/`. Lo que queda dentro de la red es la nota que se pone ella.

**La de ahora** es la segunda después de practicar con premio, esa tarde. Termina 16 veces cada comienzo, sin elegir. Cada final recibe un premio de tres partes: la nota del maestro, cuánto lo reconoce la segunda red al releerlo a ciegas y cuánto lo reconoce un juez que solo ve la foto. Aprende a repetir lo que supera la media de los 16 y a evitar lo que no llega, con un freno, y entre medias sigue viendo dibujos de personas. Son cinco tandas, 180.000 comienzos y 2.837.762 finales; otras cuatro se tiraron. Los pesos de la página son la media de la última tanda, tres cuartos, y la más larga, un cuarto. Por el camino, los revisores de IA pusieron nota a 5.696 dibujos más, sobre todo para enseñar al maestro qué es una bicicleta. Todo, en [`fuente/premio/`](fuente/premio/LEEME.md).

## El examen

25.600 dibujos que nunca había visto, 100 de cada cosa, con los mismos pesos a 6 bits y el mismo motor que usa la página. Se le enseña solo una parte del dibujo y tiene que adivinar qué es. Al azar acertaría el 0,4 %. Mide adivinar, no terminar el dibujo. Son dibujos que el juego de Google ya había dado por buenos. Los registros en bruto y las órdenes están en `registros/ORDENES.md`.

| parte del dibujo | acierta a la primera | entre sus tres primeras |
|---|---|---|
| 15 % | 20,2 % | 37,9 % |
| 25 % | 31,5 % | 53,0 % |
| 50 % | 55,9 % | 77,7 % |
| 75 % | 76,2 % | 91,5 % |
| 100 % | 82,9 % | 94,9 % |

## ¿Dibuja mejor que las de antes?

Mejor que la segunda, sí, según un juez de fotos y según revisores de IA. Con la primera no se ha comparado.

**La de ahora contra la segunda**, con 1.024 comienzos nuevos y cinco condiciones escritas antes de entrenar:

| | la segunda | la de ahora |
|---|---|---|
| los reconoce el juez de fotos, con un intento | 64,6 % | 86,5 % |
| lo mismo, eligiendo entre 48 | 84,6 % | 92,7 % |
| la eligen los revisores, con un intento | 71 veces | 437 veces |
| lo mismo, eligiendo entre 48 | 120 veces | 385 veces |

Lo que empeora: dibuja menos variado. Qué más, y la comparación con la red de Google, en [`resultados/primer-intento/`](../resultados/primer-intento/LEEME.md).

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
python3 ../motor/exporta.py ../pesos-completos.bin ../../pesos.js    # redondea los pesos (hace falta PyTorch)
```

Sin `calib.pt`, que no se incluye, `exporta.py` hace el redondeo simple y no el fino de la página. `fuente/datos/cierra.sh` y `examenes.sh` son los guiones con los que se montó y se examinó aquella noche; sus rutas (`trabajo/…`) son las de esa máquina.

## Trabajo previo

La idea de una red que continúa dibujos es de Ha y Eck (sketch-rnn, 2017, arXiv 1704.03477). El tipo de red es de Vaswani y otros (2017, arXiv 1706.03762).

## Lo que no hace

- No ha visto nada fuera de esas 256 cosas. Si le pides otra, lo dice.
- Dibuja como los garabatos de los que aprendió, hechos en 20 segundos.
- Repite más que antes: practicar con premio la hizo mejor y menos variada.
- Las notas que la guiaron y las de la prueba a ciegas son de revisores de IA. No hemos medido si a las personas les gusta más.
- Probada en los motores de Chrome, Safari (WebKitGTK 2.52) y Firefox 162, en una máquina sin tarjeta gráfica. No se ha medido en un teléfono físico.
