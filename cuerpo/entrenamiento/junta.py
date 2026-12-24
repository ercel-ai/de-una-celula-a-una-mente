"""Junta las fuentes de la escena en un solo fichero: ../fuentes/*.js -> ../cuerpo.js

    python3 junta.py

Da igual desde qué carpeta se lance.
"""

import os

AQUI = os.path.dirname(os.path.abspath(__file__))
FUENTES = os.path.join(AQUI, "..", "fuentes")
ORDEN = ["manada.js", "escena.js", "motor.js", "red.js", "obrero.js", "examen.js", "cuerpo.js"]
CABEZA = (
    "// «Cuerpo», la pieza que anda. Todo en un fichero: manada, escena, motor (C++ compilado), "
    "números entrenados, obrero y pieza.\n"
    "// Las fuentes sueltas y el entrenador están en fuentes/ y entrenamiento/.\n"
)


def con_titulo(fichero):
    with open(os.path.join(FUENTES, fichero), encoding="utf8") as f:
        return f"// ===== {fichero} =====\n" + f.read()


if __name__ == "__main__":
    partes = "\n".join(map(con_titulo, ORDEN))
    with open(os.path.join(AQUI, "..", "cuerpo.js"), "w", encoding="utf8") as f:
        # dentro de una función, para que nada quede suelto en la página
        f.write(CABEZA + "(()=>{\n" + partes + "\n})();\n")
