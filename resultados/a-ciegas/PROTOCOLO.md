# Prueba a ciegas: la red de ahora contra la nueva

Escrito el 23 de diciembre de 2026, antes de que exista la red nueva. Lo que cambie después se dirá aquí, con la hora.

## Qué se compara

- La red de ahora (`motor.js` y `pesos.js` de la quinta versión) contra la nueva, en el mismo formato.
- Con `visitante.js`: la misma regla que usa la página para elegir. Si la nueva trae otra regla, se prueba dos veces: con la suya y con la de ahora. Así se sabe qué mejora la red y qué mejora la regla.

## Con qué arranques

- **Abiertos:** 15 que se pueden mirar. Si se entrena o se ajusta con ellos, no cuentan.
- **Reservados:** 32 que solo conoce quien juzga: 16 empezados por personas, sacados de los dibujos apartados del examen, y 16 míos con temblor de mano. Están en `reservados.cifrado`. Huella (SHA-256) de `reservados.json` sin cifrar: `c1783ed7fd49b64252e3491a2dc79d42c5166d124ff0a76b9cda483a2756ac42`. La clave se publica con el resultado.
- La red nueva no puede haber visto los 1.000 últimos dibujos de cada cosa, igual que la de ahora.

## Cómo se juzga

1. Cuatro semillas nuevas por arranque, iguales para las dos redes. No se descarta ninguna.
2. Adivinar: dos revisores ven los dibujos de las dos redes mezclados, de un solo color y sin rótulo, y dicen qué son.
3. Valorar: tres revisores ven mezclados los de las dos redes, sin saber cuál es cuál, y ponen de 0 a 3 y el fallo principal.
4. Elegir: los mismos arranques en parejas, izquierda y derecha al azar. Cuál enseñarías.

## Qué cuenta como mejora

Se decide ahora y solo sobre los reservados:

- En parejas, la nueva gana al menos 60 de cada 100 veces que se elige una.
- La parte de dibujos con nota 0 o 1 baja al menos un tercio.
- Ningún tipo de arranque que hoy sale bien (nota media 2 o más) baja de 1,5.

Si se cumplen las tres, mejora clara. Si se cumplen una o dos, mejora parcial y se dice cuál falta. Los revisores son IA, no personas.

## Cambios

23 de diciembre, 22:51 UTC. Todavía no existe la red nueva. Las tres condiciones siguen igual y se añade una, más dura: para que sea mejora clara, tiene que cumplirse también solo con los arranques de personas.

- Quien entrena ha visto los 15 arranques abiertos. Se enseñarán, pero no deciden nada.
- El entrenamiento practica también con figuras sencillas (círculos, dos ruedas, casas, orejas de gato). La mitad de los reservados, los míos, se parecen a eso. El resultado se dará junto y por separado: los de personas y los míos.
- La nota nueva ha aprendido de revisores de IA, y los de esta prueba también son IA. Podría gustarles por parecerse, no por ser mejor. Por eso se añade una medida que no depende de ellos: cuántos reconoce el juez de fotos (`registros/juez/juez.pt`), siempre que no haya participado en el entrenamiento ni en la elección.
- Los reservados se usan una sola vez. Si después se retoca la red o la regla, hará falta una tanda nueva.
- Se prueban las cuatro combinaciones de red y regla. La que decide es red nueva con regla nueva contra red vieja con regla vieja; las otras dos dicen de dónde viene la mejora.
- Se mide también en la página de verdad cuántos intentos le da tiempo a hacer antes de elegir, porque la red es 1,7 veces mayor.
- El juez de fotos no entrena ni elige nada de la red nueva, según quien la entrena. En la versión de ahora sí decidió una cosa: por él se quitó la regla de premiar lo «natural». Si favorece a alguna, es a la vieja.

23 de diciembre, 23:33 UTC. La red nueva todavía está entrenando y no la hemos visto. Se ha ensayado todo el proceso con los arranques abiertos, la red de ahora contra sí misma y votos al azar. El ensayo descubre un hueco: la tercera condición (que nada bueno se estropee) la cumple cualquier red que no cambie nada. Desde ahora, para llamarlo mejora parcial tiene que cumplirse la primera o la segunda. La tercera sola no cuenta.

- Ficheros del ensayo y de la prueba: `corre.sh` (dibuja las cuatro combinaciones), `parejas.py` (hojas a ciegas), `jueces.js` (lo que se pide a los ocho revisores) y `resultado.py` (aplica las condiciones).
- Las semillas empiezan en la 100 (`SEM0=100`). Las anteriores iban de la 0 a la 7.

24 de diciembre, 04:32 UTC (aquí ponía 04:45, por error). Hecha. Resultado en `RESULTADO.md`. Dos diferencias con lo escrito: salen tres combinaciones y no cuatro, porque la red vieja no sabe ponerse nota; y el juez de fotos se consultó una vez al cerrar la regla nueva, así que ya no es del todo ajeno. Las condiciones no han cambiado.

Lo escrito antes de abrir los comienzos es todo lo de arriba menos este último apartado. Al traerlo a este repositorio solo se han cambiado dos rutas de ficheros.
