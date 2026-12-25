# Varias heridas seguidas: qué se va a medir (escrito antes, 25-dic-2026, 05:06 UTC)
Hasta ahora todo se ha medido con una herida. Un jurado de IA midió varias seguidas con un programa suyo y vimos sus cifras antes de escribir esto: 0,93 de parecido sin heridas, 0,82 tras una, 0,60 tras tres, 0,48 tras cinco y 0,26 tras doce; con heridas del tamaño del pincel, 0,79 tras cinco.
Red: la de la página (`nuevared/junta/con.bin`), con los pesos redondeados como van en ella. 36 formas, 64 veces cada una, semilla 1.
Cada letra crece 200 pasos, que le sobran para dormirse. Después, doce heridas, una cada 200 pasos. Se mide justo antes de cada herida y 200 pasos después de la última: 13 medidas.
Cuatro series, con los mismos sitios para las doce heridas:
- **De siempre**: la herida del examen, un disco de 4 a 12 células de radio con el centro sobre la forma. Con la regla de dormirse de la página.
- **Pincel**: lo mismo, con lo que borra un toque en la página: 5,2 células de radio y el borde comido hasta 1,4.
- **Sin dormirse**: las de siempre, sin la regla.
- **Con más tiempo**: las de siempre, una cada 800 pasos en vez de cada 200.

Qué se apunta: el parecido medio y cuántas de 2.304 se reconocen, que es parecerse más a su forma que a las otras 35 (una hoja en blanco no se reconoce); qué parte de lo que se llevó cada herida ha vuelto; y en cuántas queda alguna célula despierta al medir.
Qué contará como qué:
- **Aguanta** mientras el parecido medio no baje de 0,60 y se reconozcan al menos 9 de cada 10. El 0,60 es como queda una letra entera recién herida, sin curar: por debajo de eso, curarse ya no compensa lo que se lleva cada herida. El primer número de heridas con el que falle una de las dos cosas se dice en los límites, salga cuando salga.
- **La culpa es de dormirse** si sin la regla el parecido queda 0,02 o más por encima tras cinco heridas o tras doce. Si queda por debajo, la regla no es la causa.
- **El tiempo ayuda** si con 800 pasos queda 0,02 o más por encima tras cinco o tras doce.
- **Cada vez cura peor** si de lo que se lleva la herida 12 vuelve una parte al menos 10 puntos menor que de la primera (allí, un 82 %). Si la diferencia es menor, es que cada herida deja su cicatriz y se suman.
- Si nuestras cifras y las del jurado se separan más de 0,03 en alguna medida, se busca por qué y se dice.

Se mide una vez y se publica lo que salga.

## Después de medir, 06:34 UTC
Se midió una vez, de 05:12 a 06:25 UTC. Con lo escrito arriba: aguanta una herida y falla en la segunda, por cuatro letras (se reconocen 2.070 y hacían falta 2.074). El parecido baja de 0,60 en la quinta. Con el toque del pincel falla en la novena. La culpa no es de dormirse, el tiempo no ayuda y cada vez cura peor: de lo que se lleva la primera vuelve un 82 %, y de la duodécima, un 68 %.
Dos cosas no eran como se suponía. A los 200 pasos no están todas dormidas: en 228 de 2.304 queda alguna célula despierta antes de la primera herida, y en 24 o menos desde la segunda. Con 800 pasos quedan 2 y sale lo mismo. Y el jurado no midió las 36 formas, sino casi seguro solo la e, la r, la c y la l: está en el LEEME.
