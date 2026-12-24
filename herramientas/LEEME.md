# Herramientas

| Programa | Qué hace |
|---|---|
| `figuras.mjs` | dibuja `docs/figuras/*.svg` desde los datos |
| `resultados.mjs` | escribe `docs/RESULTADOS.md` desde los datos |
| `portada.mjs` | escribe la tabla de los dos README y las cifras de `docs/QUE-DEMUESTRA.md`, y comprueba las que van sueltas en su texto |
| `ingles.mjs` | escribe `docs/en/RESULTS.md` y sus figuras traduciendo frase a frase con `ingles.json`. Si hay una frase nueva sin traducir, falla y dice cuál |

`make docs` lanza los cuatro. Los demás textos en inglés están escritos a mano, y una prueba comprueba que dicen las mismas cifras que los de español. Con `--mira` no escriben: fallan si algo no está al día. Es lo que usan las pruebas.
