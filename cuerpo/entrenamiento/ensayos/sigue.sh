#!/bin/bash
# ensayos desde cero, el mismo tiempo cada uno: con todo, sin mensajes y con las patas sueltas puntuadas junto a las demás
C="$(cat run/orden.txt)"
while pgrep -x ensayo >/dev/null; do sleep 2; done
nice -n 10 ../entrena_n -h 2 $C -junta 1 -o run/junta > run/junta.log 2>&1 &
nice -n 10 ../entrena_n -h 2 $C -sem 2 -o run/con2 > run/con2.log 2>&1 &
wait
nice -n 10 ../entrena_n -h 2 $C -sem 2 -nervio 0 -o run/sin2 > run/sin2.log 2>&1 &
nice -n 10 ../entrena_n -h 2 $C -sem 2 -junta 1 -o run/junta2 > run/junta2.log 2>&1 &
wait
