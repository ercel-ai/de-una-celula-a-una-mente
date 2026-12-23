# Límites

## Lo que no decimos

- Que sean las primeras ni las únicas. Las cuatro ideas de base son de otros ([AVISOS.md](../AVISOS.md)).
- Que «entiendan» o «quieran» algo. Son redes de entre 8.000 y 2,6 millones de números, buenas en una sola cosa.
- Que la que anda sea un robot. Vive en una física simulada.
- Que una IA sea «15 veces más rápida que JAX», una cifra que circuló mientras se hacía: no está medida en igualdad de condiciones y se retiró.

## Lo que se les da hecho

- **La que anda**: la dirección de la luz. A la pata suelta, además, dónde está su cuerpo, un imán que engancha de cerca y un empujón del programa si se atasca.
- **La que caza**: las reglas, las distancias entre sitios, quién llega antes a cada uno y que volver a una situación ya vista es perder el tiempo.
- **La que dibuja**: dibujos que el juego de Google ya había dado por buenos. Los garabatos que nadie reconocería no están ni en la práctica ni en el examen.

## Lo que no se ha probado

- En teléfonos ni tarjetas gráficas reales. Solo en los motores de Chrome, Firefox y Safari sin tarjeta gráfica.
- La que caza, contra personas.

## Lo que no se puede repetir igual

- **Los entrenamientos.** Las semillas salieron del reloj y, con varios hilos, cambia el orden de las sumas. Repetirlos da otra red parecida, no la misma. Los exámenes sí se repiten igual.
- **El entrenador de los dibujos** necesita un procesador con AMX y bf16 (Intel Sapphire Rapids o posterior). El examen y el motor, no.
- **La base de la que caza** salió de tres arranques entre los que cambió el código. `desde-cero.sh` sigue la misma receta con el código final.
- **Las derivadas del entrenador de los dibujos**, con la red ya entrenada, no pasan la comprobación más estricta. La peor de las 60 matrices tiene un coseno de 0,9975 con PyTorch en 64 bits, y se pedía 0,999. Es redondeo de 16 bits: la mediana es 0,9999.
