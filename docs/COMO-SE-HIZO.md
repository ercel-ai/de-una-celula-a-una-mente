# Cómo se hizo

En un día y medio, del 23 al 25 de diciembre de 2026, con [Claude Code](https://claude.com/claude-code), el agente de programación de Anthropic. Lo contamos porque es parte de lo que enseña este repositorio: hasta dónde se llega en ese tiempo con esa forma de trabajar, y qué hay que vigilar.

## Quién hizo qué

- **Ercel** decidió qué se hacía y qué no, puso la marca, rechazó lo que no convencía y pidió que se vieran los datos y no solo la animación.
- **Claude Code** programó, entrenó, midió y escribió, repartido en varias sesiones a la vez: una por cada IA, otra para la obra que las une y otra para este repositorio.
- **Otras sesiones, que no habían construido nada**, revisaron a la contra. Su encargo era encontrar en qué mentíamos.

Tres veces en que quien dirige cambió el rumbo que llevaba el agente:

- **Tiró las primeras propuestas.** El agente traía listas de ideas y una pieza ya empezada. No convencían, y pidió dejar de elegir entre papeles y ver algo nuevo funcionando. De ahí salieron las cuatro redes.
- **No le bastó con la película.** Con la obra terminada, preguntó dónde estaban el código y los experimentos: aquello parecía una animación. De ahí salieron «Los datos», detrás de la obra, y este repositorio.
- **Pidió que se juzgara cada pieza por separado, y siguió puliendo.** De ahí salieron cinco rondas de jueces, las comparaciones con la red de Google y con reglas escritas a mano, la presa que solo practica escaparse, la carrera por suelo roto, una cuarta red de dibujo que se repite menos y varias cifras peores que las que teníamos escritas.

Los jueces, los revisores y quienes repasaron estas cuentas son también agentes, no personas.

Ninguna de las redes lleva dentro un modelo de Anthropic ni de nadie. Se entrenaron desde números al azar con el código que hay aquí.

## Lo que hubo que vigilar

Un agente que programa deprisa también se equivoca deprisa, y lo cuenta con la misma seguridad. Estas son las reglas que nos sirvieron:

1. **Las tablas y las figuras no se escriben a mano.** Salen de los ficheros de datos, y una prueba falla si dicen otra cosa. Los datos de la red de dibujos de ahora sí se pasaron a mano desde las medidas; otra prueba los vuelve a contar. En los textos también hay cifras escritas a mano. Las de la página son algo más de mil quinientas frases. Otra prueba compara unas mil con las medidas; las demás llevan apuntado por qué no: son del diseño, de trabajos de otros o cuentas que la página hace mientras se mira. Las de estos documentos las repasaron, una a una, otras sesiones.
2. **Quien mide no es quien construye.** Los exámenes se repitieron en otra máquina, con el código recompilado; el de la que escribe, solo en parte: la cuarta parte de las heridas, con la red de la vuelta 30.000. Y se volvieron a entrenar desde cero la que anda y la que caza, tres veces, y la que escribe, dos, hasta la vuelta 30.000 de 51.000. Así se supo que la de la página que anda es la mejor de cuatro tiradas. La segunda red de los dibujos se comparó a ciegas con la primera: las condiciones las escribió antes otra sesión, y los comienzos estuvieron cifrados hasta el final ([`resultados/a-ciegas/`](../resultados/a-ciegas/LEEME.md)). Las de la tercera y la cuarta las escribió quien las entrenaba, también antes, aunque eso no se puede demostrar desde aquí ([una](../resultados/primer-intento/PROTOCOLO.md) y [otra](../resultados/variedad/PROTOCOLO.md)), y otra sesión midió después lo que faltaba: por eso se dice que con un intento empata con la de Google y no que gana.
3. **Antes de decir que algo hace falta, se pone en su lugar lo mejor que se pueda hacer sin ello, y se afina tanto como lo propio.** Así cayeron seis frases que ya estaban escritas: que la fuerza bruta no gana ninguna partida, que los mensajes entre las piezas eran imprescindibles, que para andar hacía falta una red, que para levantarse también, que ponerse nota es lo que hace que a la que dibuja se la reconozca y que nuestro entrenador iba cinco veces más rápido que PyTorch.
4. **Lo que sale mal se guarda.** Los entrenamientos tirados tienen su registro, y [Lo que salió mal](LO-QUE-SALIO-MAL.md) explica los que más enseñaron.
5. **El código se limpió después, sin cambiar lo que hace.** Se escribió deprisa: líneas apretadas, nombres de una letra y hasta cinco copias del mismo entrenador. Luego se reescribieron los entrenadores, los motores y casi todos los programas de medir para que se puedan leer, y cada pieza se comparó con la de antes. El código de las escenas de la página (`web/`, `cuerpo/fuentes/`, `dibujo/fuente/pieza/` y `decide/decide.js`) lleva el mismo formato, pero conserva muchos nombres de una y dos letras. Los motores de la página salen iguales byte a byte, y los entrenadores, con un solo hilo y la misma semilla, dan los mismos números. Quien lo comprobó no era quien lo había reescrito.

## Lo que costó

Cuatro núcleos de un procesador de servidor, sin tarjeta gráfica. Lo que tarda cada red está en su ficha. Los datos son públicos y gratuitos.
