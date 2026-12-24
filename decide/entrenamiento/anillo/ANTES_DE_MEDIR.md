# ¿Cuánto acierta el anillo? (escrito antes de medir, 24-dic-2026)
El anillo de «La que caza» es el sitio donde más futuros en pie acaban en caza. Dos jurados pidieron
enseñar cuánto acierta. En muestras de 21 a 41 partidas acertaba casi siempre al final y poco de lejos.

## Cómo
- El motor de la página sin tocar (`decide-motor.js`, `decide-pesos.js`, la función `crearMotor` de `decide.js`),
  al ritmo de la película: la presa mueve cada 0,2 s y las cazadoras, 0,09 s después de cada dos jugadas.
  El reloj es simulado y reparte lo que cuesta cada futuro según lo que tarda en este servidor, para que
  salga igual cada vez que se repita.
- Las 480 salidas del examen (semillas 424201 a 424203, diez mundos, dieciséis partidas cada uno).
- Dos presas: la perfecta (tabla exacta) y la de la película (la misma red).
- Justo antes de cada jugada de la presa se apunta dónde está el anillo y cuánto dice que falta.

## Qué cuenta como acierto
- El sitio: la caza ocurre en la casilla del anillo o en una pegada (el anillo dibujado mide eso). Se apunta
  también la casilla exacta y a dos casillas.
- Se separa por los segundos que faltaban de verdad: menos de 1, de 1 a 2, … de 7 a 8, más de 8.
- Rival honrado: decir siempre «la cogerá donde está ahora mismo», con el mismo criterio.
- El tiempo: diferencia entre los segundos que decía que faltaban y los que faltaron. Mediana y nueve de cada diez.
- Las partidas en las que no la caza en un minuto no tienen sitio que acertar: se cuentan aparte.
- Se enseña lo que salga. Titular, solo contra la presa perfecta.

Coste usado en el reloj simulado: 0,07 ms cada futuro de la búsqueda y 9 ms cada futuro largo de los que se
dibujan, medidos en este servidor con dos partidas de otra semilla (990001) antes de empezar. En un aparato más
rápido caben más futuros largos y el anillo debería ir igual o mejor.
