#!/bin/bash
# las cinco redes que se comparan: con y sin (primera versión), y las tres con las que se midió cómo aprende a hablarse
q=centro/run2; node datos.mjs ${1:-d_primera.json} ensayos con:conM_fin:1:1,sin:sinM_fin:0:1,habla:$q/hab2_00072916992:1:0,calla:$q/calla_fin:0:0,sola:$q/sola_fin:1:0
