# Qué números sostienen a «La que escribe»

La red son 14.080 números. En «ercel» intervienen 8.832: los 8.320 comunes y los 128 de cada una de sus cuatro letras distintas. Aquí se apagan, que es ponerlos a cero, y se mira si las letras siguen saliendo a los 100 pasos. Es el final de la obra y la última pantalla de «La que escribe» en «Los datos».

Qué se diría y con qué resultado se escribió antes del examen: [`ANTES_DE_MEDIR.md`](ANTES_DE_MEDIR.md).

## Lo que sale (`examen.json`)

La e, la r, la c y la l, 64 veces cada una, con sorteos distintos de los que sirvieron para elegir:

| | Parecido medio | La peor letra | Se reconocen, de 256 | En blanco |
|---|---|---|---|---|
| Con todos | 0,92 | 0,87 | 256 | 0 |
| Sin los 3.095 de `sobran.txt` | 0,81 | 0,68 | 256 | 0 |
| Sin el 6.204 | 0,00 | 0,00 | 0 | 256 |

- **Sobran muchos, pero no cualquiera.** Apagando otros tantos de cada parte, elegidos al azar, 64 sorteos, el parecido se queda en 0,13 y ninguno escribe. La página dice que se le quitan 8.343 porque cuenta también los 5.248 de otras letras y de las nueve placas del símbolo, que en «ercel» no hacen nada.
- **Uno solo la deja en blanco.** De los 8.832, apagados de uno en uno, 32 bajan el parecido de 0,74 (`uno-a-uno.csv.gz`). El que más, el 6.204, contando desde uno.
- **De «ercel», no de todas.** Con las 36 formas, sin ese número se quedan en blanco 2.240 de 2.304, un 97 %. Habíamos escrito que hacía falta un 99 % para decir que sin él no escribe nada, y no se cumple: en las otras 64, repartidas entre diez mayúsculas, queda alguna célula suelta.

## Qué es ese número

El umbral de la neurona 60. Lo que más escucha esa neurona es la luz de su propia célula (+1,12), y lo que hace es quitársela (−0,88): es un freno. El umbral (−0,89) la tiene callada hasta que la célula está casi encendida del todo. Sin él frena siempre, y lo que nace se apaga.

`frenos.py` apaga uno a uno los 128 umbrales de cada red y se queda con el que más duele, con ocho veces cada letra (`frenos.json`):

| Red | Neurona | Escucha la luz | Quita | Umbral | Sin él, en blanco | Parecido entera | Sin él | Sin el segundo que más duele |
|---|---|---|---|---|---|---|---|---|
| La de la página | 60 | 1,12 | −0,88 | −0,89 | 32 de 32 | 0,92 | 0,00 | 0,30 |
| Otra, desde cero | 93 | 1,04 | −0,85 | −0,94 | 31 de 32 | 0,89 | 0,00 | 0,42 |
| Otra más, desde cero | 49 | 0,68 | −0,23 | −0,98 | 32 de 32 | 0,86 | 0,00 | 0,31 |
| Solo practicó crecer | 60 | 1,01 | −0,99 | −0,84 | 32 de 32 | 0,94 | 0,00 | 0,57 |
| Con memoria larga y sin averías | 60 | 1,09 | −1,06 | −0,89 | 32 de 32 | 0,87 | 0,00 | 0,50 |
| La de la página, en la vuelta 200 | 100 | 0,14 | −0,02 | −0,05 | 0 de 32 | 0,36 | 0,35 | 0,35 |
| La de la página, en la vuelta 600 | 37 | −0,23 | 0,02 | −0,08 | 0 de 32 | 0,32 | 0,31 | 0,31 |
| La de la página, en la vuelta 1400 | 107 | −0,24 | −0,03 | −0,18 | 0 de 32 | 0,43 | 0,37 | 0,39 |
| La de la página, en la vuelta 3000 | 104 | 0,01 | 0,00 | −0,38 | 0 de 32 | 0,64 | 0,57 | 0,58 |
| La de la página, en la vuelta 5000 | 104 | −0,06 | 0,04 | −0,50 | 0 de 32 | 0,74 | 0,56 | 0,56 |
| La de la página, en la vuelta 8000 | 60 | 0,71 | −0,47 | −0,68 | 22 de 32 | 0,77 | 0,00 | 0,69 |
| La de la página, en la vuelta 17000 | 60 | 1,00 | −0,85 | −0,84 | 30 de 32 | 0,87 | 0,00 | 0,49 |
| La de la página, en la vuelta 30000 | 60 | 1,09 | −0,92 | −0,88 | 31 de 32 | 0,87 | 0,00 | 0,39 |

Las dos entrenadas otra vez desde cero acabaron con uno parecido, en otra neurona. En esas dos también se han apagado uno a uno los 8.832, con una vez cada letra (`uno-a-uno-escribe-1.csv.gz` y `uno-a-uno-escribe-2.csv.gz`), y ese umbral es el único que las deja en blanco.

Mientras aprendía, en la vuelta 5.000 aún no estaba: podía perder cualquiera de sus umbrales sin quedarse en blanco. En la 8.000, sin este ya no sale casi ninguna. En esos momentos solo se han mirado los umbrales, no los demás números. Las que solo practicaron crecer, o vivieron sin averías, comparten con la de la página las 5.000 primeras vueltas, y seguramente por eso acaban usando la misma neurona.

## Cómo se buscaron los que sobran

`poda.py` calcula cuánto cambiaría lo que hace la red al quitar cada número, apaga de golpe los que menos, escribe las cuatro letras y se queda con la tanda si siguen saliendo. Es una búsqueda sencilla: que encuentre 3.095 no quiere decir que no se puedan quitar más.

Repetido con el programa de ahora, que siempre mira las mismas células, encuentra 3.047, y 2.760 de ellos están en la lista publicada. En el examen, sin esos, parecido 0,81, la peor letra 0,70 y 256 de 256 reconocidas. La lista de `sobran.txt` es la de aquel día, que es la que apaga la obra.

## Repetido

Para este repositorio se juntaron los cuatro programas de aquel día en uno, `apaga.cpp`, y se pasó todo otra vez: el examen, los 8.832 de uno en uno y los frenos salen con las mismas cifras, y `web/uno.js` y `web/datos-uno.js`, iguales byte a byte menos en una cifra. Decía que sin ese número se reconocían 65 de las 2.304 formas: 64 eran las de la «A», en blanco: una hoja vacía no se parece a ninguna y el empate se lo llevaba la primera de la lista. Ahora, en blanco no se reconoce nada, y queda 1.

Lo publicado se compiló para un Sapphire Rapids. En otro procesador cambia algún caso: con el de esta copia y `-march=native`, 2.241 en blanco en vez de 2.240.

```bash
export MAQUINA=sapphirerapids   # si tu procesador lo entiende; si no, quítalo
python3 examina.py              # examen.json. Dos minutos con cuatro núcleos
python3 frenos.py               # frenos.json. Unos ocho minutos
python3 poda.py otros.txt       # otra búsqueda de los que sobran. Dos minutos
red=../nuevared/junta/con.bin
./apaga $red --veces 4 --semilla 7 --uno-a-uno uno-a-uno.csv && gzip uno-a-uno.csv
for i in 1 2; do
  ./apaga ../../resultados/desde-cero/escribe-$i/pesos.bin --formas ERCL --veces 1 --semilla 7 --uno-a-uno uno-a-uno-escribe-$i.csv
  gzip uno-a-uno-escribe-$i.csv
done
python3 para_la_pagina.py ../../web
```

`apaga` lo compila solo el primero que lo necesita. Cada letra se duerme con [la regla de la página](../sueno/LEEME.md) y no se la hiere.
