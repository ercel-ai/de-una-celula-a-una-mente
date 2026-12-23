#!/bin/bash
# Medida de rendimiento con los 4 núcleos (para lanzar desde banco.sh): una pasada por cada tamaño de puñado
cd "$(dirname "$0")"; for m in ${MICROS:-1024}; do echo "micro $m: $(./entrenador --min ${MIN:-0.12} --sal pruebas/m --micro $m | grep fases)"; done
