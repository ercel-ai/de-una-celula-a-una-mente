"""Junta las fuentes de la escena en un solo fichero: ../fuentes/*.js -> ../cuerpo.js"""
import os

AQUI = os.path.dirname(os.path.abspath(__file__))
FUENTES = os.path.join(AQUI, "..", "fuentes")
ORDEN = ["manada.js", "escena.js", "motor.js", "red.js", "obrero.js", "examen.js", "cuerpo.js"]
partes = [f"// ===== {f} =====\n" + open(os.path.join(FUENTES, f), encoding="utf8").read() for f in ORDEN]
cabeza = """// «Cuerpo», la pieza que anda. Todo en un fichero: manada, escena, motor (C++ compilado), números entrenados, obrero y pieza.
// Las fuentes sueltas y el entrenador están en fuentes/ y entrenamiento/.
"""
with open(os.path.join(AQUI, "..", "cuerpo.js"), "w", encoding="utf8") as s:
    s.write(cabeza + "(()=>{\n" + "\n".join(partes) + "\n})();\n")
