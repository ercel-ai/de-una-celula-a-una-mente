# La prueba a ciegas de «La que dibuja»

La red de ahora contra la primera, preparada por quien no la entrenó. Las condiciones se escribieron antes de que la red existiera ([`PROTOCOLO.md`](PROTOCOLO.md)) y los 32 comienzos estuvieron cifrados hasta el final. El resultado, en [`RESULTADO.md`](RESULTADO.md).

Quienes miran y votan son revisores de IA, no personas.

## Repetir las cuentas

```
cd resultados/a-ciegas
python3 resultado.py resultado/jurado.json resultado | diff - resultado/resultado.txt   # no dice nada: son iguales
sha256sum resultado/reservados.json     # la huella que se publicó antes
```

## Repetir los dibujos

Cada red dibuja otra vez los mismos 128, punto por punto:

```
cd resultados/a-ciegas
SEM0=100 node ../../dibujo/fuente/noche/visitante.js ../../dibujo/registros/primera-red resultado/reservados.json antes.json 4
SEM0=100 node ../../dibujo/fuente/noche/visitante.js ../../dibujo resultado/reservados.json ahora.json 4
```

`antes.json` trae lo mismo que `resultado/vv.json`, y `ahora.json`, lo mismo que `resultado/nn.json`, en otro orden de escritura.

## Lo que falta

Las hojas de dibujos que vieron los revisores no se incluyen, porque pesan 10 MB: salen otra vez con `parejas.py` y `hojas.py`. Tampoco los pesos del juez de fotos; cómo se entrena está en [`dibujo/registros/ORDENES.md`](../../dibujo/registros/ORDENES.md).
