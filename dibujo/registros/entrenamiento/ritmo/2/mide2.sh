#!/bin/bash
# Los mismos 80 lotes (19.707 dibujos) para todos, uno detrás de otro y solos en la máquina
cd "$(dirname "$0")"
py(){ ( . ./entorno.sh; python3 "$@" 2>&1 | grep 'dib/s' ); }
for v in 1 2 3; do
 date -u +%H:%M:%S
 echo -n "C++ propio | "; ../cpp/entrenador --prueba lotes240.lotes | tail -1
 echo -n "PyTorch, 4 procesos, atención a mano, compilado | "; py banco4.py --n 80 --cal 80 --comp 1 --fija 1 --ff 1
 echo -n "PyTorch, 4 procesos, scaled_dot_product_attention, compilado | "; py banco4.py --n 80 --cal 80 --comp 1 --fija 1 --ff 1 --at sdpa
done
echo -n "PyTorch, 1 proceso de 4 hilos, como entrena.py | "; python3 banco.py --at mano --comp din --n 80 --cal 80 2>&1 | grep -v USDT | tail -1
echo -n "PyTorch, 1 proceso de 4 hilos, scaled_dot_product_attention | "; python3 banco.py --at sdpa --comp din --n 80 --cal 80 2>&1 | grep -v USDT| tail -1
echo fin
