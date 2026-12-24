#!/bin/bash
# La segunda vuelta, sin nadie delante. Espera a que acabe de entrenar n2, afina el maestro con las
# cuatro tandas de valoraciones (m4) y practica (ronda.sh). uso: noche2.sh
# Deja m4.log y ronda2.log, que acaba con «listo».
cd trabajo/mejora
while pgrep -f "e256x6b --de ../corre/n1-fin.bin" >/dev/null; do
  sleep 1
done
sleep 2
cp ../corre/n2.bin ../corre/n2-fin.bin

python3 maestro.py --de ../corre/n2-fin.bin --sigue m3.pt --lab lab1234.json \
  --ep 2.2 --lr 1e-4 --sal m4 > m4.log 2>&1 && python3 saca_maestro.py m4
NB=16 ./ronda.sh 2 ../corre/n2-fin.bin pr2.json 6 m4 > ronda2.log 2>&1
# y lo que da el maestro a unos cuantos dibujos de aprender, para comparar
../cpp2/e256x6b --de m4.bin --cabeza m4.cab --cuantos 120000 --sal h4.f32 | tail -1 >> ronda2.log
echo listo >> ronda2.log
