# Cómo se pusieron las 39.552 notas

Los cuatro guiones con los que se lanzó a los revisores, recuperados del registro de cada lanzamiento. Ninguno está rehecho de memoria. Son los textos literales; lo único cambiado es que las rutas de la máquina se han dejado en `hojas1/`, `hojas2/`, `hojas3/` y `hojas4/`.

| Tanda | Guion | Empezó y acabó (UTC) | Revisores | Hojas distintas | Dibujos |
|---|---|---|---|---|---|
| 1 | `tanda-1.js` | 23-12-2026, 22:18 a 22:22 | 10 | 147, y diez de ellas las vieron tres revisores | 9.408 |
| 2 | `tanda-2.js` | 23-12-2026, 22:37 a 22:40 | 10 | 149 | 9.536 |
| 3 | `tanda-3.js` | 24-12-2026, 00:38 a 00:42 | 10 | 147 | 9.408 |
| 4 | `tanda-4.js` | 24-12-2026, 01:56 a 02:00 | 10 | 175 | 11.200 |

- **Quiénes eran.** Agentes de Claude, lanzados desde Claude Code, no personas. Diez por tanda, cada uno en una conversación nueva y sin saber nada de las demás. La versión exacta del modelo no quedó apuntada, así que nadie puede volver a pedirles las mismas notas: por eso están guardadas. Los revisores de las pruebas a ciegas de después eran del mismo tipo.
- **Qué veían.** Hojas de 64 dibujos, ocho por ocho, como `hoja-de-muestra-1.png` a `hoja-de-muestra-4.png` (la primera de cada tanda). En blanco, lo que alguien empezó; en azul, cómo se terminó; en naranja, qué quiere ser. Las hace `dibujo/fuente/noche/hojas.py`: junta los dibujos terminados por la red y los terminados por la persona que los empezó y los baraja. El encargo no dice que haya dos procedencias ni de quién es cada uno.
- **El encargo es el mismo las cuatro veces.** Entre guiones cambian el número de hojas, la carpeta y, en la primera, las diez hojas repetidas para medir cuánto coinciden y la última palabra: ese acaba en «ocupada midiendo» y los otros tres, en «ocupada».
- **Qué no estaba impedido.** Había un fichero con la clave en la carpeta de las hojas. Se les pidió no abrirlo; no se les impidió. Mirado después en el registro de cada uno de los cuarenta: abrieron 638 imágenes de hojas (las 618 distintas y las 20 lecturas repetidas de la primera tanda) y ningún otro fichero, y no ejecutaron nada. Ese registro no está aquí: de esto hay que fiarse.
- Las notas, en `../valoraciones.json.gz`. Cómo se corrige el sesgo de cada revisor, en `dibujo/fuente/noche/junta_notas.py` y `dibujo/registros/ORDENES.md`.
