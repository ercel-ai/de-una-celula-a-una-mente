# Qué números sostienen el nombre (escrito antes de medir, 24-dic, 19:19 UTC)

La red de «La que escribe» son 14.080 números. En «ercel» intervienen 8.832: los 8.320 comunes y los 128 de cada una de sus cuatro letras distintas (e, r, c, l). Los otros 5.248 son de otras letras y de las placas.

Con sorteos de ensayo (semilla 7) se ha apagado cada uno de los 8.832, de uno en uno, y se ha buscado cuántos se pueden apagar a la vez. Apagar es ponerlo a cero. De ahí salen dos cosas ya fijadas: el número que más duele, el 6.204 (contando desde uno), y la lista de los que sobran (`sobran.npy`).

El examen se pasa una vez, con otros sorteos (semilla 1), 64 veces cada forma, 100 pasos y las reglas del examen de siempre.

- Se dirá «sin este número no escribe nada» si, de las 2.304 veces (36 formas), en 99 de cada 100 no queda ni una célula encendida.
- Se dirá «sin estos, aún escribe» si, de las 256 veces de e, r, c y l, se reconocen al menos 95 de cada 100 y el parecido medio no baja de 0,74, que es el límite que ya usa la página.
- Al lado, lo mismo con 64 sorteos de la misma cantidad de números de cada parte, sin elegir. Se publica salga lo que salga.
- También en otras redes entrenadas desde cero con otra semilla, para saber si eso de que baste uno le pasa solo a esta.
