# La IA que termina tus dibujos

Empiezas un dibujo y una red neuronal pequeña imagina a la vez cientos de maneras de acabarlo. Todo ocurre en el navegador, sin servidor.

## Qué hay aquí

| ruta | qué es |
|---|---|
| `index.html`, `dibujo.js`, `dibujo.css`, `celula.glsl.js` | la pieza, suelta o dentro de la portada (`window.PIEZAS.dibujo`) |
| `pesos.js` | la red entrenada: 2.570.827 números, a 6 bits cada uno |
| `motor.js` | el motor que la mueve en el navegador: C compilado a WebAssembly, en hilos aparte |
| `fuente/datos` | descarga y preparación de los garabatos, definición de la red (`red.py`), examen |
| `fuente/entrenador` | el entrenador, en C++ y con las derivadas escritas a mano |
| `fuente/motor` | el motor en C, la exportación de los pesos y sus comprobaciones |
| `fuente/pieza` | la escena, por partes (`monta.py` las une en `dibujo.js`) |
| `fuente/pesos-completos.bin` | los pesos sin comprimir |

## La red

- Transformer de 6 capas y 192 de ancho. Lee el dibujo punto a punto y decide el siguiente: o levanta el lápiz, o termina, o sigue en una de las 256 x 256 posiciones de la hoja.
- Una sola red hace las dos cosas: mirar (a ciegas, qué puede ser) y dibujar (ya con una idea). Tu trazo se lee una vez y todos los dibujos imaginados parten de esa misma lectura. Por eso caben 1.024 a la vez.
- De sus ideas favoritas hace varios dibujos, los vuelve a leer a ciegas y enseña el que mejor reconoce.

## Los datos

Quick, Draw! de Google (licencia CC BY 4.0). 256 cosas, 20,2 millones de garabatos para entrenar. Los 1.000 últimos de cada cosa quedaron fuera y solo se usan para examinarla.

## El entrenamiento

Desde cero, 78 minutos en un procesador de 4 núcleos y sin tarjeta gráfica. 24.636 pasos y 6,2 millones de dibujos vistos (elegidos al azar, así que alguno se repite).

## El examen

5.120 dibujos que nunca había visto, 20 de cada cosa, con los mismos pesos a 6 bits y el mismo motor que usa la página. Se le enseña solo una parte del dibujo. Al azar acertaría el 0,4 %.

| parte del dibujo | acierta a la primera | entre sus tres primeras |
|---|---|---|
| 15 % | 19,2 % | 36,8 % |
| 25 % | 31,2 % | 52,4 % |
| 50 % | 53,7 % | 76,8 % |
| 75 % | 74,5 % | 90,3 % |
| 100 % | 80,8 % | 93,8 % |

## Repetirlo

```
fuente/datos/baja.sh            # descarga los garabatos
python3 fuente/datos/prep.py    # los convierte en puntos
fuente/entrenador/compila.sh    # necesita un procesador con AMX y AVX-512
./entrenador --min 94
fuente/datos/final.sh           # exporta, examina y monta la página
```

Las rutas de los guiones son las de la máquina donde se hizo: hay que cambiarlas.

## Trabajo previo

La idea de una red que continúa dibujos es de Ha y Eck (sketch-rnn, 2017, arXiv 1704.03477). El tipo de red es de Vaswani y otros (2017, arXiv 1706.03762).

## Lo que no hace

- No ha visto nada fuera de esas 256 cosas. Si le pides otra, lo dice.
- Dibuja como los garabatos de los que aprendió, hechos en 20 segundos.
- Probada en los motores de Chrome, Safari (WebKitGTK 2.52) y Firefox 162, en una máquina sin tarjeta gráfica. No se ha medido en un teléfono físico.
