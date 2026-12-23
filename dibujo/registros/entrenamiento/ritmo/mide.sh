#!/bin/bash
# Ritmo de entrenamiento de la misma red con PyTorch y con el programa propio: uno detrás de otro, solos en la máquina, con lotes de 11.000 fichas.
# PyTorch va compilado (torch.compile, que entrena.py usa a partir de 10 minutos) y en bf16; se corta a los 5 minutos. Se comparan los ritmos ya en marcha.
cd trabajo/ritmo; date -u
cd trabajo/; PYTHONUNBUFFERED=1 timeout 420 python3 entrena.py --min 10 --sal trabajo/ritmo/torch > ritmo/torch.log 2>&1; cd ritmo; date -u
ln -sf ../cpp/valida.lotes .; cp ../cpp/entrenador .; ./entrenador --min 4 --sal trabajo/ritmo/propio --tren ../cpp/tren.bin --examen ../cpp/examen.bin > propio.log 2>&1; date -u
