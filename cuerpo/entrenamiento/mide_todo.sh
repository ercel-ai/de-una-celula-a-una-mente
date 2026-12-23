#!/bin/bash
# Repite todas las medidas de la página con los pesos que dice RED.json, y escribe tabla.json, red.js y datos.js. Tarda unos 15 minutos.
cd "$(dirname "$0")"; T=$PWD; [ -d motor ] && M=motor || M=.; [ -d mon ] && O=mon || O=registros/medidas_nuevas/montaje; mkdir -p $O; cd $M
bash compila.sh; bash controles/ajeno.sh; bash cuentas/cuenta.sh; D=.; [ -d registros/medidas_nuevas ] && D=registros/medidas_nuevas
for p in examen controles corta suelos curva cruzadas posturas pasos; do node datos.mjs $D/d_$p.json $p > $D/d_$p.txt & [ $(jobs -r | wc -l) -ge 4 ] && wait -n; done
bash centro/primera.sh $D/d_primera.json > /dev/null; wait; cd "$T"; m(){ f=$O/$1.json; shift; node montaje.mjs "$@" > $f; }
for x in "sola ayuda=0" " "; do set -- $x; if [ "$1" = sola ]; then s=_sola; a=ayuda=0; else s=; a=; fi
 m arma$s prueba=arma $a & m arma_mudo$s prueba=arma mudo=1 $a & m arma_off$s prueba=arma apaga=1 $a & wait
 m vuelta$s prueba=vuelta $a & m vuelta_mudo$s prueba=vuelta mudo=1 $a & m vuelta_off$s prueba=vuelta apaga=1 $a & wait; done
m lejos prueba=vuelta lejos=1; python3 tabla.py && bash exp.sh && python3 genera_datos.py
