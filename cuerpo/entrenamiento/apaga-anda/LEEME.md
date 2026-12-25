# Qué pasa al apagar números de «La que anda»

La red que mueve a la que anda son 8.690 números. Aquí se ponen a cero, uno a uno y varios a la vez, y se mira si sigue andando. En la obra se ve desde la versión 40, al final y en «Los datos». La que hay en `web/` es la 39, y esa pantalla no está.

## Cómo se mide

El motor y la red salen de `web/cuerpo.js`, tal como se publican. Cinco patas iguales, medidas y roce sorteados como en el examen de la pieza, pero empezando de pie, y con el azar en los gestos que lleva la página. Se le pide un metro por segundo hacia un lado, y se miden ocho segundos después de cuatro de arranque. Anda si avanza a 0,5 metros por segundo o más y está de pie nueve de cada diez instantes.

Qué se diría y con qué resultado se escribió antes: [`CRITERIO.txt`](CRITERIO.txt). La nota se subió junto con los resultados: de la hora que lleva hay que fiarse. Dos cosas no se hicieron como dice. Los apagados al azar se midieron del 0,1 al 5 %, y no del 2 al 50 %, porque con un 5 % ya no andaba ninguno. Y no se buscó cuántos le sobran a la vez.

## Lo que sale

| | Andan |
|---|---|
| Con todos | 96 de 96, a 0,90 m/s |
| Sin el 8.119, sin el 1.092, sin el 7.885, sin el 7.911, sin el 7.361 o sin el 1.140, cada uno solo | 0 de 96 |
| Con 9 apagados al azar | 183 de 192 |
| Con 17 | 159 de 192 |
| Con 43 | 125 de 192 |
| Con 87 | 62 de 192 |
| Con 174 | 15 de 192 |
| Con 435 | 0 de 192 |

- **Casi ninguno hace falta él solo.** Apagados de uno en uno, 8.652 dejan andando a los ocho cuerpos de la prueba. Los 40 peores se repitieron con 96 cuerpos que no se habían usado, y ahí salen los seis de la tabla.
- **Sin el 8.119 se cae.** El cuerpo de la página, 100 de 100 veces y en menos de medio segundo. Sin el 1.092 se queda de pie, quieta.
- **Al azar aguanta poco.** Con dos de cada cien apagados anda uno de cada trece.

Los números se cuentan desde uno. En los ficheros, desde cero: el 8.119 es ahí el 8118.

## Lo que no demuestra

Qué significa el 8.119. Une una neurona con la orden de un músculo, y es lo único que sabemos. Tampoco que otra red, entrenada desde cero, acabe con uno parecido: no se ha mirado.

## Repetirlo

```
node apaga.mjs confirma   # los 40 peores, con 96 cuerpos: un minuto
node apaga.mjs azar       # varios a la vez: medio minuto
node apaga.mjs cae        # cuánto tarda en caerse sin el 8.119
node apaga.mjs uno        # los 8.690, uno a uno: un cuarto de hora
```

`uno-a-uno.json` lleva, de cada número, cuántos de ocho andan, a qué velocidad y qué parte del tiempo de pie. `confirma.json`, lo mismo con 96 y lo que vale el número. `azar.jsonl`, los 24 sorteos de cada cantidad. `node --test pruebas/apaga-anda.test.mjs`, desde la raíz, comprueba que esta tabla dice lo que hay en ellos y repite las caídas.
