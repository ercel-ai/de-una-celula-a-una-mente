# Herramientas

| Programa | Qué hace |
|---|---|
| `figuras.mjs` | dibuja `docs/figuras/*.svg` desde los datos |
| `resultados.mjs` | escribe `docs/RESULTADOS.md` desde los datos |
| `portada.mjs` | escribe las tablas de los dos README y comprueba sus cifras sueltas |

`make docs` lanza los tres. Con `--mira` no escriben: fallan si algo no está al día. Es lo que usan las pruebas.
