# Herramientas

| Programa | Qué hace |
|---|---|
| `figuras.mjs` | dibuja `docs/figuras/*.svg` desde los datos |
| `resultados.mjs` | escribe desde los datos `docs/RESULTADOS.md`, que es el resumen, y los anexos de `docs/resultados/`. Cada hoja está en `herramientas/resultados/` |
| `portada.mjs` | escribe la tabla de los dos README y las cifras de `docs/QUE-DEMUESTRA.md`, y comprueba las que van sueltas en su texto |
| `ingles.mjs` | escribe `docs/en/RESULTS.md`, sus anexos y sus figuras traduciendo frase a frase con `ingles.json`. Si hay una frase nueva sin traducir, falla y dice cuál. `--faltan` da la lista, y `--sobran`, la de los pares que ya no se usan |
| `frases.mjs` | saca de `web/` todas las frases con cifras y las compara con las medidas. Dice cuáles son nuevas, cuáles sobran y cuáles no cuadran. `--cambia` pone al día las que solo han cambiado de palabras, y `--todas` las lista |

`make docs` lanza los cuatro primeros. Los demás textos en inglés están escritos a mano, y una prueba comprueba que dicen las mismas cifras que los de español. Con `--mira` no escriben: fallan si algo no está al día. Es lo que usan las pruebas.
