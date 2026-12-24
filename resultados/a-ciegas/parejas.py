"""Las hojas que ven los revisores, sin decir de qué red es cada dibujo.

    python3 parejas.py vieja.json nueva.json salida semilla

Los dos .json son lo que deja visitante.js con cada red y los mismos comienzos. Con la misma semilla
salen siempre las mismas hojas. En la carpeta salida deja:
    parejas/hoja-NN.png    de ocho en ocho, los dos dibujos de cada comienzo y semilla, a la
                           izquierda y a la derecha al azar, con lo que la máquina dice que son
    clave-parejas.json     de qué red es el de la izquierda
    sueltos/sin-NN.png     todos los dibujos mezclados y numerados, de un color y sin decir qué son
    sueltos/con-NN.png     los mismos, con lo añadido en azul y lo que la máquina dice que son
    clave-sueltos.json     de qué red es cada uno
Hacen falta Pillow y la letra DejaVu.
"""

import json
import os
import random
import sys

from PIL import Image, ImageDraw, ImageFont

LADO = 440  # píxeles de un dibujo
LETRA = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 30)
FONDO = (8, 6, 30)
BLANCO, AZUL = (235, 240, 240), (80, 165, 255)  # lo empezado y lo añadido
NARANJA = (255, 170, 90)


def lee(ruta):
    """{(comienzo, semilla): dibujo}"""
    with open(ruta) as f:
        return {(dibujo["a"], dibujo["s"]): dibujo for dibujo in json.load(f)}


def guarda(ruta, cosa, **opciones):
    with open(ruta, "w") as f:
        json.dump(cosa, f, **opciones)


def pinta(lienzo, izquierda, arriba, dibujo, de_colores=True):
    """El dibujo, centrado en un cuadro de LADO píxeles y agrandado hasta tres veces. b: el
    comienzo; p: lo que añadió la red. Cada punto es [x, y, si empieza trazo]"""
    puntos = dibujo["b"] + dibujo["p"]
    xs = [punto[0] for punto in puntos]
    ys = [punto[1] for punto in puntos]
    escala = min(3, (LADO - 60) / max(max(xs) - min(xs), max(ys) - min(ys), 1))
    centro_x = (min(xs) + max(xs)) / 2
    centro_y = (min(ys) + max(ys)) / 2
    anterior = None
    for i, (x, y, empieza) in enumerate(puntos):
        aqui = (
            izquierda + LADO / 2 + (x - centro_x) * escala,
            arriba + LADO / 2 + (y - centro_y) * escala,
        )
        color = BLANCO if i < len(dibujo["b"]) or not de_colores else AZUL
        if anterior and not empieza:
            lienzo.line([anterior, aqui], fill=color, width=5)
        redondo = [aqui[0] - 2.5, aqui[1] - 2.5, aqui[0] + 2.5, aqui[1] + 2.5]
        lienzo.ellipse(redondo, fill=color)
        anterior = aqui


def hoja_de_parejas(parejas, vieja, nueva):
    """parejas: hasta ocho entradas de la clave. Van en dos columnas."""
    COLUMNAS = 2
    ancho, alto = 2 * LADO + 40, LADO + 90  # de cada casilla
    filas = -(-len(parejas) // COLUMNAS)
    hoja = Image.new("RGB", (COLUMNAS * ancho, filas * alto), FONDO)
    lienzo = ImageDraw.Draw(hoja)
    for i, pareja in enumerate(parejas):
        x = (i % COLUMNAS) * ancho
        y = (i // COLUMNAS) * alto
        cual = tuple(pareja["k"])
        lados = [vieja[cual], nueva[cual]]
        if pareja["izq"] == "nueva":
            lados.reverse()
        for lado, dibujo in enumerate(lados):
            pinta(lienzo, x + lado * LADO, y + 46, dibujo)
            debajo = (x + lado * LADO + 12, y + 50 + LADO - 4)
            lienzo.text(debajo, dibujo["c"], font=LETRA, fill=(170, 180, 210))
        lienzo.text((x + 10, y + 6), f"{pareja['n']}", font=LETRA, fill=NARANJA)
        lienzo.text((x + LADO - 90, y + 6), "izq    der", font=LETRA, fill=(120, 130, 160))
        lienzo.rectangle([x, y, x + 2 * LADO + 30, y + LADO + 84], outline=(60, 60, 110))
    return hoja


COLUMNAS_SUELTOS = 6


def hoja_de_sueltos(dibujos, con_todo):
    """con_todo: de dos colores y con lo que la máquina dice que son."""
    ancho, alto = LADO, LADO + 44  # de cada casilla
    filas = -(-len(dibujos) // COLUMNAS_SUELTOS)
    hoja = Image.new("RGB", (COLUMNAS_SUELTOS * ancho, filas * alto), FONDO)
    lienzo = ImageDraw.Draw(hoja)
    for i, dibujo in enumerate(dibujos):
        x = (i % COLUMNAS_SUELTOS) * ancho
        y = (i // COLUMNAS_SUELTOS) * alto
        pinta(lienzo, x, y + 44, dibujo, con_todo)
        titulo = str(dibujo["num"]) + (": " + dibujo["c"] if con_todo else "")
        lienzo.text((x + 10, y + 6), titulo, font=LETRA, fill=NARANJA)
        lienzo.rectangle([x, y, x + LADO - 1, y + LADO + 43], outline=(50, 50, 95))
    return hoja.resize((hoja.width * 2 // 3, hoja.height * 2 // 3), Image.LANCZOS)


def en_hojas(cosas, por_hoja):
    """Las reparte en hojas numeradas desde la 1."""
    for desde in range(0, len(cosas), por_hoja):
        yield desde // por_hoja + 1, cosas[desde : desde + por_hoja]


def prepara(ruta_vieja, ruta_nueva, salida, semilla):
    vieja, nueva = lee(ruta_vieja), lee(ruta_nueva)
    claves = sorted(vieja)
    assert claves == sorted(nueva)
    # el orden de los sorteos no se puede cambiar: parejas, lados y sueltos
    azar = random.Random(semilla)
    azar.shuffle(claves)
    os.makedirs(salida + "/parejas", exist_ok=True)
    os.makedirs(salida + "/sueltos", exist_ok=True)

    parejas = [
        {"n": n, "k": list(clave), "izq": "vieja" if azar.random() < 0.5 else "nueva"}
        for n, clave in enumerate(claves, 1)
    ]
    for n, de_la_hoja in en_hojas(parejas, 8):
        hoja_de_parejas(de_la_hoja, vieja, nueva).save(f"{salida}/parejas/hoja-{n:02d}.png")
    guarda(salida + "/clave-parejas.json", parejas)

    sueltos = [{**dibujo, "red": "vieja"} for dibujo in vieja.values()]
    sueltos += [{**dibujo, "red": "nueva"} for dibujo in nueva.values()]
    azar.shuffle(sueltos)
    for n, dibujo in enumerate(sueltos, 1):
        dibujo["num"] = n
    guarda(salida + "/clave-sueltos.json", sueltos, ensure_ascii=False)
    for n, de_la_hoja in en_hojas(sueltos, COLUMNAS_SUELTOS * 5):
        for nombre, con_todo in (("sin", False), ("con", True)):
            hoja_de_sueltos(de_la_hoja, con_todo).save(f"{salida}/sueltos/{nombre}-{n:02d}.png")
    print(len(parejas), "parejas", len(sueltos), "sueltos")


if __name__ == "__main__":
    if len(sys.argv) != 5:
        sys.exit("uso: python3 parejas.py vieja.json nueva.json salida semilla")
    prepara(*sys.argv[1:])
