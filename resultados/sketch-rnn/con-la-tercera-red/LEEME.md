# Con la tercera red, ¿dibuja mejor o elige mejor?

> «La nuestra» es aquí la tercera red, la que había en la página cuando se midió ([`dibujo/registros/tercera-red/`](../../../dibujo/registros/tercera-red/LEEME.md)). La de ahora, la cuarta, no se ha medido con estos comienzos. Lo mismo, con otros, está en [`resultados/variedad/`](../../variedad/LEEME.md#si-elige-la-nuestra-en-las-dos): también empatan.

Con la segunda red, [ganar a sketch-rnn entre 48](../LEEME.md#dibuja-mejor-o-elige-mejor) era cosa de saber elegir. Aquí se mide con la tercera, en los mismos 752 comienzos. Lo que se iba a medir y qué contaría como qué se escribió antes: [`ANTES_DE_MEDIR.md`](ANTES_DE_MEDIR.md).

**Sigue siendo cosa de elegir.** Los dibujos de Google, si los elige la nuestra, se reconocen tanto como los de la página entera: 89,9 y 89,1 de cada 100. La diferencia es 0,8 (−3,2 a 4,5), un empate. Era la cifra que mandaba.

Cuántos reconoce el juez de fotos, de cada 100. Los 368 son de [la prueba de la tercera red](../../primer-intento/LEEME.md), los de las 46 cosas cuyas redes de Google se bajaron. Están también entre los 752 de [`mismo-elector/`](../../primer-intento/mismo-elector/LEEME.md): no son una tercera prueba.

| Quién elige, entre 48 | Dibuja la nuestra, 752 | Dibuja sketch-rnn, 752 | Dibuja la nuestra, 368 | Dibuja sketch-rnn, 368 |
|---|---|---|---|---|
| Nadie: uno cualquiera | 86,3 | 73,9 | 86,1 | 75,3 |
| El más probable: media por punto, la regla de sketch-rnn | 86,2 | 74,5 | 88,0 | 71,7 |
| El de mejor nota, la que pone la nuestra | 88,3 | 86,8 | 88,0 | 85,9 |
| La nota y si lo reconoce, como la página | 93,2 | **89,9** | 92,4 | 89,7 |
| El que mejor reconoce la nuestra | 95,6 | 90,8 | 95,4 | 90,5 |
| La página entera, que abandona a medias los que prometen menos | 89,1 | | 93,8 | |

- **Con la misma regla y sin abandonar ninguno, los nuestros van 3,3 puntos por delante** (de 0,0 a 7,0). Con este mismo elector, en otros comienzos, el juez favorece a la nuestra en 3,7 puntos, así que no basta para decir que dibuje mejor. Unos revisores a ciegas lo miraron en otros comienzos, y [empatan](../../primer-intento/mismo-elector/LEEME.md).
- **Uno cualquiera de los nuestros se reconoce más que uno cualquiera de los suyos**: de media, 86,0 y 74,6. Es el juez que la favorece, y los suyos están dibujados a 0,4 de temperatura, que es lo que mejor le va para elegir entre 48 con su propia regla. Con un solo intento, a 0,1, que es su mejor modo, se le reconocen 77,3, y a la nuestra, 83,8. A ciegas, con un intento, [empatan](../../primer-intento/nombres-a-ciegas/LEEME.md).
- **En estos 752, abandonar a medias le cuesta a la página cuatro puntos**: 89,1 en vez de 93,2, con un margen de 1,3 a 6,9. En [los otros 752](../../primer-intento/mismo-elector/LEEME.md), que llevan dentro los 368 de la tabla, no le cuesta nada: 93,0 y 92,7. No sabemos por qué sale distinto: se empezó a repetir con otro azar y se paró. Está contado en `ANTES_DE_MEDIR.md`.
- **Al elegir por lo que mejor reconoce la nuestra**, el juez y quien elige se parecen: aprendieron de la misma colección.

Los márgenes son del 95 % y salen de sortear las cosas enteras 10.000 veces.

## Qué hay

| | |
|---|---|
| `cuenta.json` | todas las cuentas |
| `casos.json.gz` | por cada manera de elegir, cuál de los 48 y si el juez lo reconoce |
| `notas.json.gz` | la nota que la nuestra pone a cada uno de los 48, y cuánto lo reconoce |
| `finales.json.gz` | los dibujos elegidos como en la página, y los de la página |
| `dibuja_o_elige.py` | el programa |

```bash
D=/ruta/al/repositorio/resultados/sketch-rnn/con-la-tercera-red
mkdir trabajo && cd trabajo             # una carpeta vacía
python3 $D/dibuja_o_elige.py            # vuelve a contar. Segundos
python3 $D/dibuja_o_elige.py repite     # y el juez, en numpy, vuelve a mirar los elegidos. Hace falta un compilador de C
```

El juez en numpy reconoce, como mucho, dos menos en cada grupo de 752. Volver a poner las notas pide los 48 dibujos de Google, que salen de sus pesos con `../programas/rival.py`, y hora y media de máquina. En los 368 esos 48 se volvieron a dibujar: el elegido sale igual, punto por punto, en 203, y casi igual en otros 160.
