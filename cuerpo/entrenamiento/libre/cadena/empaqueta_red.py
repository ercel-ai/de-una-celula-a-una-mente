"""La red de los cuerpos de varios centros, como va en la página.

    python3 empaqueta_red.py pesos.bin creencias.json

Escribe red_lejos.json: los pesos en enteros de 16 bits, como las demás redes de la página, y la
cuenta de sonda.mjs que lee, de la memoria de un centro, dónde cree que está la luz.
"""

import base64, json, os, struct, sys

import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
# cuántos pesos tiene cada trozo de la red: las matrices y los sesgos de sus tres capas, y los
# ritmos de la memoria
TROZOS = [4992, 48, 2304, 48, 1248, 26, 24]
MAXIMO = 32767  # el mayor entero de 16 bits con signo


def en_enteros(trozo):
    """Un trozo en enteros, y por cuánto hay que multiplicarlos para volver a los pesos."""
    escala = float(f"{float(np.abs(trozo).max()) / MAXIMO or 1e-9:.6g}")
    enteros = np.clip(np.round(trozo / escala), -MAXIMO, MAXIMO).astype("<i2")
    return enteros, escala


pesos, creencias = sys.argv[1:]
with open(pesos, "rb") as f:
    crudo = f.read()
red = np.frombuffer(crudo[: sum(TROZOS) * 4], np.float32)
tics = struct.unpack("<d", crudo[-8:])[0]  # las decisiones que practicó: van al final del archivo
trozos = np.split(red, np.cumsum(TROZOS)[:-1])
enteros, escalas = zip(*map(en_enteros, trozos))
with open(creencias) as f:
    cuenta = json.load(f)["W"]

empaquetada = {
    "t": int(tics),
    "r": 0.15,  # el azar que lleva en los gestos
    "k": [[n, escala] for n, escala in zip(TROZOS, escalas)],
    "b": base64.b64encode(np.concatenate(enteros).tobytes()).decode(),
}
with open(os.path.join(AQUI, "red_lejos.json"), "w") as f:
    json.dump({"lejos": empaquetada, "cree": cuenta}, f, separators=(",", ":"))
peor = max(float(np.abs(e * k - t).max()) for e, k, t in zip(enteros, escalas, trozos))
print("tics", tics, "peor redondeo", peor)
