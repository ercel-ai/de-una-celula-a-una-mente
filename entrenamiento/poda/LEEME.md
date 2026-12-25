# Qué números sostienen a «La que escribe»

La red son 14.080 números. En «ercel» intervienen 8.832: los 8.320 comunes y los 128 de cada una de sus cuatro letras distintas. Aquí se apagan, que es ponerlos a cero, y se mira si las letras siguen saliendo a los 100 pasos. Se ve al final de la obra y en «Los datos», en la pantalla «Lo que puede perder» de «La que escribe».

Qué se diría y con qué resultado se escribió antes del examen: [`ANTES_DE_MEDIR.md`](ANTES_DE_MEDIR.md). La nota se subió junto con los resultados: de la hora que lleva hay que fiarse.

Que quitar un solo número pueda dejar sin escribir a una red ya se había visto en modelos de lenguaje: [Yu y otros, *The Super Weight in Large Language Models*](https://arxiv.org/abs/2411.07191) (2024). Lo que hay aquí es para qué sirve ese número en esta red, cuándo empezó a hacer falta y que otras dos, entrenadas desde cero, acabaron con uno parecido.

## Lo que sale (`examen.json`)

La e, la r, la c y la l, 64 veces cada una, con sorteos distintos de los que sirvieron para elegir:

| | Parecido medio | La peor letra | Se reconocen, de 256 | En blanco |
|---|---|---|---|---|
| Con todos | 0,92 | 0,87 | 256 | 0 |
| Sin los 3.095 de `sobran.txt` | 0,81 | 0,68 | 256 | 0 |
| Sin el 6.204 | 0,00 | 0,00 | 0 | 256 |

- **Sobran muchos, pero no cualquiera.** Eligiéndolos al azar, 64 listas distintas, tantos en cada parte de la red como en la de `sobran.txt` y 16 veces cada letra, el parecido se queda en 0,13 y no escribe con ninguna. Los otros 5.248 números de la red, de otras letras, de los signos y de las nueve placas del símbolo, en «ercel» no hacen nada y no se cuentan.
- **Uno solo la deja en blanco.** De los 8.832, apagados de uno en uno, 32 bajan el parecido de 0,74 (`uno-a-uno.csv.gz`). El que más, el 6.204, contando desde uno. Dos de los 32, el 2.024 y el 6.248, están también entre los que sobran: son una entrada y el sesgo de la neurona 104. Quitar solo su sesgo la deja suelta y se reconocen 72 letras de 256; la lista apaga la neurona entera, y entonces da casi igual.
- **De «ercel», no de todas.** Con las 36 formas, sin ese número se quedan en blanco 2.240 de 2.304, un 97 %. Habíamos escrito que hacía falta un 99 % para decir que sin él no escribe nada, y no se cumple: en las otras 64, repartidas entre diez mayúsculas, queda alguna célula suelta. Que lo diríamos solo de «ercel» se decidió después de ver el resultado.

En `sobran.txt` y en los `.csv` se cuenta desde cero y en el orden del fichero de la red, que tiene sitio para 64 formas: el 6.204 es ahí el 6203, y la fila −1 es la red entera. Los números propios de la e, la r, la c y la l van del 13.696 al 14.207. En los dos `uno-a-uno-escribe`, que escriben E, R, C y L, están en los sitios de esas mayúsculas: desde el 8.832, el 10.624, el 8.576 y el 9.728, 128 cada una.

## Lo que se midió después (`despues.json`)

No estaba en la nota de antes de medir: se hizo para entenderlo.

- **Si se la deja seguir, sin los 3.095 baja un poco más.** A los 200 pasos el parecido es 0,77 y la peor letra, la c, 0,55. Ahí se duerme y se queda: a los 2.000 es lo mismo. Se reconocen siempre las 256. La red entera sigue en 0,92.
- **Quitar los más pequeños no vale.** Es lo que se suele hacer. Los 3.095 más pequeños, tantos en cada parte como en la lista, dejan el parecido en 0,26 y se reconocen 38 de 256.

## Qué es ese número

El sesgo de la neurona 60 (−0,89), que hace de umbral: en la página lo llamamos así. Se suma a lo que le llega, junto con otro −0,2 que pone cada letra, y la neurona solo actúa si el total pasa de cero. Lo que más escucha es la luz de su propia célula, el primero de sus 16 números (+1,12), y cuando actúa se la quita (−0,88) y le cambia los otros quince: es un freno. Con el sesgo, calla hasta que la célula está casi encendida del todo. Sin él frena en cuanto la célula tiene un poco de luz (0,2 de 1): casi ninguna llega a verse, y las que se ven se apagan.

Qué pasa si en vez de apagarlo se le ponen otros valores, de −3 a 0, está en [`freno/`](freno/LEEME.md).

O sea que no es que ahí esté lo que la red sabe. Quitando la neurona entera, con su sesgo y todo, ninguna letra queda en blanco. Salen peores, y la e, la r, la c y la l no llegan a lo que nos pusimos para decir que aún escribe, 0,74 y 95 de cada 100. Con E, R, C y L sí llega. También llegan las otras dos redes, que no aprendieron las minúsculas y solo se miden con esas. Lo que cambia son las letras, no la red. Lo mide `neurona.py`, 64 veces cada letra, y se hizo después del examen. La segunda fila se añadió más tarde: sin ella parecía cosa de la red.

| Red | Letras | Neurona | Sin el sesgo | Sin el sesgo ni lo que escucha de la luz | Sin la neurona entera |
|---|---|---|---|---|---|
| La de la página | e, r, c y l | 60 | 0,00, se reconocen 0 de 256 | 0,65, se reconocen 222 de 256 | 0,63, se reconocen 206 de 256 |
| La de la página | E, R, C y L | 60 | 0,00, se reconocen 1 de 256 | 0,79, se reconocen 255 de 256 | 0,79, se reconocen 255 de 256 |
| Otra, desde cero | E, R, C y L | 93 | 0,00, se reconocen 2 de 256 | 0,83, se reconocen 251 de 256 | 0,80, se reconocen 253 de 256 |
| Otra más, desde cero | E, R, C y L | 49 | 0,00, se reconocen 0 de 256 | 0,28, se reconocen 28 de 256 | 0,77, se reconocen 248 de 256 |

`frenos.py` apaga uno a uno los 128 sesgos de cada red y se queda con el que más baja el parecido, con ocho veces cada letra (`frenos.json`). La de la página y la que solo practicó crecer escriben e, r, c y l; las demás, E, R, C y L:

| Red | Neurona | Escucha la luz | Le cambia la luz | Sesgo | Sin él, en blanco | Parecido entera | Sin él | Sin el segundo que más lo baja |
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

Las dos entrenadas otra vez desde cero acabaron con uno parecido, en otra neurona. El de la segunda es menos limpio: quita menos luz, escucha también lo que cambia alrededor y salta antes. En esas dos también se han apagado uno a uno los 8.832, con una vez cada letra (`uno-a-uno-escribe-1.csv.gz` y `uno-a-uno-escribe-2.csv.gz`), y ese sesgo es el único que las deja en blanco.

Le empezó a hacer falta poco a poco. Mientras aprendía, en la vuelta 5.000 podía perder cualquiera de sus sesgos sin quedarse en blanco. En la 8.000, sin este ya no sale casi ninguna. Es lo que da apagar solo ese, 64 veces cada letra, E, R, C y L (`poco_a_poco.py`, medido después del examen):

| Vuelta | Parecido con todos | Sin el 6.204 | Sin él, en blanco |
|---|---|---|---|
| 200 | 0,35 | 0,35 | 0 de 256 |
| 600 | 0,32 | 0,32 | 0 de 256 |
| 1.400 | 0,43 | 0,42 | 0 de 256 |
| 3.000 | 0,65 | 0,62 | 0 de 256 |
| 5.000 | 0,74 | 0,61 | 0 de 256 |
| 8.000 | 0,78 | 0,00 | 163 de 256 |
| 17.000 | 0,86 | 0,00 | 236 de 256 |
| 30.000 | 0,88 | 0,00 | 244 de 256 |

En esos momentos solo se han mirado los sesgos, no los demás números. Las que solo practicaron crecer, o vivieron sin averías, comparten con la de la página las 5.000 primeras vueltas, y seguramente por eso acaban usando la misma neurona.

## Cómo se buscaron los que sobran

`poda.py` calcula cuánto cambiaría lo que hace la red al quitar cada número, apaga de golpe los que menos, escribe las cuatro letras y se queda con la tanda si siguen saliendo. Es una búsqueda sencilla: que encuentre 3.095 no quiere decir que no se puedan quitar más.

Repetido con el programa de ahora, que siempre mira las mismas células, encuentra 3.047, y 2.760 de ellos están en la lista publicada. En el examen, sin esos, parecido 0,81, la peor letra 0,70 y 256 de 256 reconocidas. La lista de `sobran.txt` es la de aquel día, que es la que apaga la obra; en la nota de antes de medir se llama `sobran.npy`.

## Repetido

Para este repositorio se juntaron los cuatro programas de aquel día en uno, `apaga.cpp`, y se pasó todo otra vez: el examen, los 8.832 de uno en uno y los frenos salen con las mismas cifras, y `web/uno.js` y `web/datos-uno.js`, pasados por prettier, iguales byte a byte menos en una cifra. Decía que sin ese número se reconocían 65 de las 2.304 formas: 64 eran las de la «A», en blanco: una hoja vacía no se parece a ninguna y el empate se lo llevaba la primera de la lista. Ahora, en blanco no se reconoce nada, y queda 1.

Lo publicado se compiló para un Sapphire Rapids. En otro procesador cambia algún caso: con el de esta copia y `-march=native`, 2.241 en blanco en vez de 2.240.

```bash
export MAQUINA=sapphirerapids   # si tu procesador lo entiende; si no, quítalo
python3 examina.py otro.json && cmp otro.json examen.json   # dos minutos con cuatro núcleos
python3 frenos.py otro.json && cmp otro.json frenos.json    # unos ocho minutos
python3 neurona.py otro.json && cmp otro.json neurona.json  # medio minuto
python3 poco_a_poco.py otro.json && cmp otro.json poco-a-poco.json   # dos minutos
python3 despues.py otro.json && cmp otro.json despues.json  # un minuto
python3 poda.py otros.txt       # otra búsqueda de los que sobran. Dos minutos

apaga=./apaga-${MAQUINA:-native}   # lo compila el primer programa que lo necesita
$apaga ../nuevared/junta/con.bin --veces 4 --semilla 7 --uno-a-uno otro.csv   # unos ocho minutos
zcat uno-a-uno.csv.gz | cmp - otro.csv
for i in 1 2; do
  $apaga ../../resultados/desde-cero/escribe-$i/pesos.bin --formas ERCL --veces 1 --semilla 7 --uno-a-uno otro.csv   # dos cada una
  zcat uno-a-uno-escribe-$i.csv.gz | cmp - otro.csv
done

python3 para_la_pagina.py ../../web
cd ../.. && npx prettier --write web/uno.js && npx prettier --ignore-path /dev/null --write web/datos-uno.js
```

Cada letra se duerme con [la regla de la página](../sueno/LEEME.md) y no se la hiere.
