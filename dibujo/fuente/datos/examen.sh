#!/bin/bash
# El examen de la primera red: 5.120 dibujos, 20 de cada cosa. uso: ./examen.sh
# Reparte examen.js en tres procesos, que dejan ex0.txt, ex1.txt y ex2.txt, y suma. Imprime, por
# cada parte del dibujo que se le enseña, qué tanto por ciento acierta a la primera, entre tres y
# entre diez, y con cuántos dibujos.
cd "$(dirname "$0")"

for i in 0 1 2; do
  node examen.js $i 3 > ex$i.txt &
done
wait

python3 -c "
import json

partes = [json.loads(open(f'ex{i}.txt').read()) for i in range(3)]
dibujos = sum(parte['n'] for parte in partes)
for k, visto in enumerate(partes[0]['F']):
    aciertos = [sum(parte['a'][k][j] for parte in partes) for j in range(3)]
    print(visto, [round(100 * a / dibujos, 1) for a in aciertos], dibujos)
"
