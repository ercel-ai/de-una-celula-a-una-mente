#!/bin/bash
# De cada foto del entrenamiento a unos pesos que entiende el motor
cd trabajo/fotos; for b in "$@"; do [ -f p-${b%.bin}.js ] || python3 ../motor_ok/exporta.py $PWD/$b $PWD/p-${b%.bin}.js; done
