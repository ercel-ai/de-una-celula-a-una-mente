# La prueba a ciegas de «La que dibuja»

La segunda red contra la primera, preparada por quien no la entrenó. Las dos que vinieron después practicaron con premio y tienen su propia prueba: la tercera, en [`resultados/primer-intento/`](../primer-intento/LEEME.md), y la de ahora, la cuarta, en [`resultados/variedad/`](../variedad/LEEME.md). Las condiciones se escribieron antes de que la red existiera ([`PROTOCOLO.md`](PROTOCOLO.md)) y los 32 comienzos estuvieron cifrados hasta el final; de las horas hay que fiarse, porque aquí se subió todo junto. El resultado, con lo que no prueba, en [`RESULTADO.md`](RESULTADO.md).

Quienes miran y votan son revisores de IA, no personas.

## Repetir las cuentas

```
cd resultados/a-ciegas
python3 resultado.py resultado/jurado.json resultado | diff - resultado/resultado.txt   # no dice nada: son iguales
python3 despues.py | diff - resultado/despues.txt   # lo que se miró después: tampoco
sha256sum resultado/reservados.json     # la huella que está en el protocolo
```

## Repetir los dibujos

Cada red dibuja otra vez los mismos 128, punto por punto:

```
cd resultados/a-ciegas
SEM0=100 node ../../dibujo/fuente/noche/visitante.js ../../dibujo/registros/primera-red resultado/reservados.json antes.json 4
SEM0=100 node ../../dibujo/fuente/noche/visitante.js ../../dibujo/registros/segunda-red resultado/reservados.json segunda.json 4
```

`antes.json` trae lo mismo que `resultado/vv.json`, y `segunda.json`, lo mismo que `resultado/nn.json`, en otro orden de escritura. La segunda red con la regla de antes (`resultado/nv.json`) sale con el `visitante.js` de esta carpeta. Con `FAVORITOS=no` delante de la segunda orden no se multiplica nada a mano, y sale lo que dibujaría cada vez en `resultado/sin-favoritos.json`.

## Rehacer las hojas que vieron los revisores

Pesan 13 MB y no se incluyen. Salen otra vez, con el mismo orden y los mismos lados, con la misma semilla (hacen falta numpy y Pillow):

```
python3 parejas.py resultado/vv.json resultado/nn.json hojas $(cat resultado/semilla-hojas.txt)
cmp hojas/clave-parejas.json resultado/clave-parejas.json   # no dice nada: son las mismas
```

De las dos comparaciones secundarias, la de la regla y la de la red, no se guardó la semilla: están sus claves y sus votos.

## El juez de fotos

`python3 dibujo/fuente/datos/respaldo/juez_np.py`, desde la raíz, vuelve a contar cuántos reconoce. Los pesos van en `dibujo/registros/juez/juez.npz`.
