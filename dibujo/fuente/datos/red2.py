"""La red de ahora: la de red.py, con notas.

    from red2 import Red

Se le puede pedir que el dibujo sea bueno, regular o flojo, y al acabar dice qué nota le pondría a
lo que ha hecho. Con eso practica y con eso elige la página entre sus intentos. Todo lo demás, y lo
que exporta este fichero, es de red.py.
"""

import red
from red import *


class Red(red.Red):
    """eq: qué nota se le pide (0 sin decir, 1 bueno, 2 regular, 3 flojo). hq: la que se pone."""

    CON_NOTAS = True

    def __init__(self, d=192, nl=6, nh=None, mlp=None):
        super().__init__(d, nl, nh or d // 32, mlp or 3 * d)

    def pedido(self, b):
        """La clase y, si el lote lleva q, la nota."""
        if "q" not in b:
            return self.ec(b["c"])
        return self.ec(b["c"]) + self.eq(b["q"]) * (b["q"] > 0)[:, None]
