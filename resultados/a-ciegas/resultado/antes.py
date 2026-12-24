"""Los comienzos reservados terminados por la red de antes y por la de ahora, uno al lado del otro y
sin elegir ninguno: así se hizo antes-y-ahora.png.

    python3 antes.py semilla salida.png [comienzo,comienzo...]

semilla: cuál de las cuatro, de 0 a 3. Sin decir comienzos, todos. Lee sal/vv.json (la red de antes
con su regla) y sal/nn.json (la de ahora con la suya), lo que deja ../corre.sh con sal de carpeta.
Hacen falta Pillow y la letra DejaVu.
"""

import json
import sys

from PIL import Image, ImageDraw, ImageFont

LADO = 300  # píxeles de un dibujo
COLUMNAS = 4
ANCHO, ALTO = 2 * LADO + 30, LADO + 40  # de cada casilla, con sus dos dibujos
LETRA = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 22)
BLANCO, AZUL = (235, 240, 240), (80, 165, 255)  # lo empezado y lo añadido


def lee(ruta):
    """{(comienzo, semilla): dibujo}"""
    with open(ruta) as f:
        return {(dibujo["a"], dibujo["s"]): dibujo for dibujo in json.load(f)}


def pinta(lienzo, izquierda, arriba, dibujo):
    """El dibujo, centrado en un cuadro de LADO píxeles y agrandado hasta dos veces. b: el
    comienzo; p: lo que añadió la red. Cada punto es [x, y, si empieza trazo]"""
    puntos = dibujo["b"] + dibujo["p"]
    xs = [punto[0] for punto in puntos]
    ys = [punto[1] for punto in puntos]
    escala = min(2, (LADO - 50) / max(max(xs) - min(xs), max(ys) - min(ys), 1))
    centro_x = (min(xs) + max(xs)) / 2
    centro_y = (min(ys) + max(ys)) / 2
    anterior = None
    for i, (x, y, empieza) in enumerate(puntos):
        aqui = (
            izquierda + LADO / 2 + (x - centro_x) * escala,
            arriba + LADO / 2 + (y - centro_y) * escala,
        )
        color = BLANCO if i < len(dibujo["b"]) else AZUL
        if anterior and not empieza:
            lienzo.line([anterior, aqui], fill=color, width=4)
        anterior = aqui


antes, ahora = lee("sal/vv.json"), lee("sal/nn.json")
semilla = min(s for _, s in antes) + int(sys.argv[1])
# los de personas, delante
comienzos = sorted({a for a, _ in antes}, key=lambda a: (a.split("-")[0] != "persona", a))
if len(sys.argv) > 3:
    comienzos = [comienzo for comienzo in comienzos if comienzo in sys.argv[3].split(",")]

filas = -(-len(comienzos) // COLUMNAS)
hoja = Image.new("RGB", (COLUMNAS * ANCHO, filas * ALTO), (8, 6, 30))
lienzo = ImageDraw.Draw(hoja)
for i, comienzo in enumerate(comienzos):
    x = (i % COLUMNAS) * ANCHO
    y = (i // COLUMNAS) * ALTO
    for lado, (titulo, dibujos, color) in enumerate(
        (("antes", antes, (150, 160, 190)), ("ahora", ahora, (255, 190, 110)))
    ):
        dibujo = dibujos[comienzo, semilla]
        pinta(lienzo, x + lado * LADO, y + 30, dibujo)
        texto = titulo + ": " + dibujo["c"]
        lienzo.text((x + lado * LADO + 10, y + 6), texto, font=LETRA, fill=color)
    lienzo.rectangle([x + 2, y + 2, x + 2 * LADO + 22, y + LADO + 36], outline=(50, 50, 95))
hoja.save(sys.argv[2])
print(hoja.size, semilla)
