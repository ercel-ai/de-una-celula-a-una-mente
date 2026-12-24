"""Dibuja las 46 formas que aprende «La que escribe»: letras, signos y el logotipo.

    python3 targets.py

Lee la tipografía (fonts/Archivo.ttf) y el logotipo oficial (../marca/mascara.png) y escribe aquí:

    T.bin, S.bin, peso.bin   lo que lee el entrenador: los dibujos, la primera célula de cada una y
                             lo a menudo que sale en el sorteo
    targets.npz              los dibujos, los anchos y las primeras células, para Python
    targets.png              una hoja con todas, para mirarlas

Cada dibujo son 40 x 40 células con su opacidad, su relieve y su tono, entre 0 y 1.
"""

import numpy as np
from PIL import Image, ImageDraw, ImageFont

from mira import AQUI, LADO, LETRAS, MARCA, Formas, en_bytes, guarda_ampliado

FINO = 16  # píxeles por célula al dibujar en grande, antes de reducir
ALTO_MAYUSCULA = 26  # en células
# Altura de la x. Con ella, «ercel» al lado del logotipo guarda la proporción de la marca.
ALTO_X = 20.5
LADO_LOGOTIPO = 37
LINEA_BASE = (LADO - ALTO_MAYUSCULA) / 2 + 1 + ALTO_MAYUSCULA  # en filas, para todas las letras
REDONDEO = 3.2  # células del borde en las que el relieve va subiendo
OPACIDAD_MINIMA = 0.12  # lo que se vea menos que esto se queda en nada

SIN_ENTRENAR = "Ñ3456789,&"  # tienen hueco en la red, pero nunca salen en el sorteo
# Las que peor se aprendían salen más a menudo. Las que no están aquí, 1,2.
PESO = {
    "¿": 2.6,
    "?": 2.6,
    ".": 1.6,
    "U": 2.6,
    "W": 2.2,
    "Q": 2,
    "S": 1.8,
    "E": 1.6,
    "´": 1.6,
    "˜": 1.6,
    "⊕": 4,
    "e": 2.6,
    "r": 2,
    "c": 2,
    "l": 1.6,
}


def distancia_al_borde(mascara):
    """De cada píxel de dentro, cuánto hay hasta el de fuera más cercano."""
    fuera = np.stack(np.nonzero(~mascara), 1).astype(np.float32)
    distancia = np.zeros(mascara.shape, np.float32)
    for fila, columna in zip(*np.nonzero(mascara)):
        distancia[fila, columna] = np.sqrt(((fuera - [fila, columna]) ** 2).sum(1).min())
    return distancia


def componentes(mascara):
    """Numera desde el 1 los trozos que se tocan por los lados, en orden de lectura."""
    con_borde = np.pad(mascara, 1)
    trozos = np.zeros(con_borde.shape, np.int32)
    cuantos = 0
    for primera in zip(*np.nonzero(con_borde)):
        if trozos[primera]:
            continue
        cuantos += 1
        trozos[primera] = cuantos
        pendientes = [primera]
        while pendientes:
            fila, columna = pendientes.pop()
            for vecina in (
                (fila + 1, columna),
                (fila - 1, columna),
                (fila, columna + 1),
                (fila, columna - 1),
            ):
                if con_borde[vecina] and not trozos[vecina]:
                    trozos[vecina] = cuantos
                    pendientes.append(vecina)
    return trozos[1:-1, 1:-1], cuantos


def relieve(hondura):
    """El canto redondeado: un cuarto de círculo en las primeras células desde el borde."""
    subida = np.clip(hondura / REDONDEO, 0, 1)
    return np.sqrt(np.clip(1 - (1 - subida) ** 2, 0, 1))


def tono_del_logotipo(columnas, lado):
    """El degradado de la marca, de hielo a la izquierda a azul a la derecha."""
    return np.clip(1.02 - 0.86 * columnas / lado, 0, 1)


def colorea_letra(opacidad, hondura):
    """El dibujo de una letra: su opacidad, su relieve y un tono que cambia en diagonal."""
    filas, columnas = np.mgrid[0:LADO, 0:LADO]
    diagonal = (columnas - LADO / 2) * 0.35 - (filas - LADO / 2)
    tono = np.clip(0.5 + diagonal / ALTO_MAYUSCULA, 0, 1)
    return np.stack([opacidad, relieve(hondura) * opacidad, tono * opacidad], -1)


def primera_celula(opacidad, fila, columna):
    """Dónde nace la forma: la célula bien cubierta más cercana a un punto."""
    filas, columnas = np.nonzero(opacidad > 0.9)
    elegida = np.argmin((filas - fila) ** 2 + (columnas - columna) ** 2)
    return filas[elegida], columnas[elegida]


def fuente(altura, proporcion, grosor, anchura):
    """Archivo al tamaño en que una letra que ocupa esa proporción del cuerpo mide esa altura."""
    letra = ImageFont.truetype(str(AQUI / "fonts/Archivo.ttf"), int(altura * FINO / proporcion))
    pedidos = {"Weight": grosor, "Width": anchura}
    ejes = []
    for eje in letra.get_variation_axes():
        nombre = eje["name"]
        if isinstance(nombre, bytes):
            nombre = nombre.decode()
        ejes.append(pedidos.get(nombre, eje["default"]))
    letra.set_variation_by_axes(ejes)
    return letra


def hoja_en_blanco():
    return Image.new("L", (LADO * FINO, LADO * FINO), 0)


def escribe(letra, tipo, arriba):
    """La letra en grande, centrada a lo ancho, y lo que mide de ancho en células."""
    izquierda, _, derecha, _ = tipo.getbbox(letra)
    ancho = derecha - izquierda
    imagen = hoja_en_blanco()
    lapiz = ImageDraw.Draw(imagen)
    lapiz.text(((LADO * FINO - ancho) // 2 - izquierda, arriba), letra, fill=255, font=tipo)
    return imagen, ancho / FINO


def centra(imagen):
    """Lo dibujado, en el centro justo de la hoja."""
    trozo = imagen.crop(imagen.getbbox())
    centrada = hoja_en_blanco()
    centrada.paste(trozo, ((LADO * FINO - trozo.width) // 2, (LADO * FINO - trozo.height) // 2))
    return centrada


def quita_punto(imagen):
    """El signo de interrogación sin su punto, que es otra forma.

    Devuelve también dónde iba, en células: la fila y la columna de su centro, y la fila del hueco
    que lo separa del gancho. La página lo necesita para poner el punto en su sitio.
    """
    pixeles = np.array(imagen)
    con_tinta = pixeles.max(1) > 127
    filas = np.nonzero(con_tinta)[0]
    hueco = [fila for fila in range(filas[0], filas[-1]) if not con_tinta[fila]]
    columnas = np.nonzero(pixeles[hueco[-1] + 1 :].max(0) > 127)[0]
    punto = (
        float((hueco[-1] + filas[-1]) / 2 / FINO),
        float(columnas.mean() / FINO),
        hueco[len(hueco) // 2] / FINO,
    )
    pixeles[hueco[0] :] = 0
    return pixeles, punto


def en_celulas(imagen):
    """Reduce la hoja grande: la opacidad de cada célula y su distancia al borde del dibujo."""
    opacidad = np.asarray(imagen.resize((LADO, LADO), Image.BOX), np.float32) / 255.0
    # la distancia se mide a cuatro píxeles por célula y se toma la del centro
    cuartos = np.asarray(imagen.resize((LADO * 4, LADO * 4), Image.BOX)) > 127
    return opacidad, distancia_al_borde(cuartos)[2::4, 2::4] / 4


def dibuja_logotipo():
    """El logotipo de una pieza: nueve placas separadas por juntas finas.

    Las juntas y el hueco del centro son células vivas pero transparentes: así la forma no se parte.
    """
    marca = Image.open(AQUI.parent / "marca/mascara.png").convert("L")
    lado = LADO_LOGOTIPO * FINO
    margen = (LADO * FINO - lado) // 2
    imagen = hoja_en_blanco()
    imagen.paste(marca.resize((lado, lado), Image.LANCZOS), (margen, margen))
    opacidad, hondura = en_celulas(imagen)

    filas, columnas = np.mgrid[0:LADO, 0:LADO]
    canto = relieve(hondura) * opacidad
    tono = tono_del_logotipo(columnas - 1.5, LADO_LOGOTIPO) * opacidad
    dentro = (filas - 19.5) ** 2 + (columnas - 19.5) ** 2 < (LADO_LOGOTIPO / 2 - 0.3) ** 2
    opacidad = np.where(dentro, np.maximum(opacidad, 0.2), opacidad)
    opacidad = np.where(opacidad < OPACIDAD_MINIMA, 0, opacidad)
    return np.stack([opacidad, canto, tono], -1), LADO_LOGOTIPO, (LADO // 2, LADO // 2)


def dibuja_minuscula(letra, tipo):
    """Una letra de la palabra de la marca, con la misma línea de base que las mayúsculas."""
    base_de_la_x = tipo.getbbox("x")[3]
    imagen, ancho = escribe(letra, tipo, int(LINEA_BASE * FINO) - base_de_la_x)
    dibujo = colorea_letra(*en_celulas(imagen))
    return dibujo, ancho, primera_celula(dibujo[..., 0], 23, LADO / 2)


def escribe_mayuscula(letra, tipo):
    """Una mayúscula o un signo, con el techo y el suelo de las mayúsculas en su fila."""
    techo = tipo.getbbox("H")[1]
    return escribe(letra, tipo, int((LINEA_BASE - ALTO_MAYUSCULA) * FINO) - techo)


def dibuja_mayuscula(letra, tipo):
    """Una mayúscula o un signo. Las piezas sueltas (tilde, acento y punto) van centradas."""
    # el signo de abrir es el de cerrar dado la vuelta
    imagen, ancho = escribe_mayuscula("?" if letra == "¿" else letra, tipo)
    if letra in "˜´.":
        imagen = centra(imagen)
    if letra in "?¿":
        pixeles, _ = quita_punto(imagen)
        if letra == "¿":
            _, techo, _, suelo = tipo.getbbox("H")
            fila_central = int((LINEA_BASE - ALTO_MAYUSCULA) * FINO + (suelo - techo) / 2)
            pixeles = np.roll(pixeles[::-1, ::-1], 2 * fila_central - LADO * FINO, 0)
        imagen = Image.fromarray(pixeles)
    dibujo = colorea_letra(*en_celulas(imagen))
    if letra == "U":
        semilla = (30, 20)  # en la curva de abajo: el centro está hueco y caería en un palo
    else:
        semilla = primera_celula(dibujo[..., 0], LADO / 2, LADO / 2)
    return dibujo, ancho, semilla


def dibuja_formas(mayusculas, minusculas):
    """Las 46 formas, en el orden de LETRAS."""
    hechas = []
    for letra in LETRAS:
        if letra == "⊕":
            hechas.append(dibuja_logotipo())
        elif letra in MARCA:
            hechas.append(dibuja_minuscula(letra, minusculas))
        else:
            hechas.append(dibuja_mayuscula(letra, mayusculas))
    dibujos, anchos, semillas = zip(*hechas)
    return Formas(np.array(dibujos, np.float32), np.array(anchos), np.array(semillas))


def guarda_formas(formas, carpeta):
    """Las formas para Python (targets.npz) y para el entrenador (T.bin y S.bin)."""
    np.savez(carpeta / "targets.npz", T=formas.dibujos, W=formas.anchos, S=formas.semillas)
    formas.dibujos.astype("<f4").tofile(carpeta / "T.bin")
    formas.semillas.astype("<i4").tofile(carpeta / "S.bin")


def en_hoja(dibujos, por_fila=10):
    """Todos los dibujos en una sola imagen."""
    filas = (len(dibujos) + por_fila - 1) // por_fila
    hoja = np.zeros((filas * LADO, por_fila * LADO, 3))
    for i, dibujo in enumerate(dibujos):
        fila, columna = i // por_fila * LADO, i % por_fila * LADO
        hoja[fila : fila + LADO, columna : columna + LADO] = dibujo
    return hoja


def main():
    mayusculas = fuente(ALTO_MAYUSCULA, 0.70, grosor=760, anchura=108)
    minusculas = fuente(ALTO_X, 0.527, grosor=720, anchura=104)
    formas = dibuja_formas(mayusculas, minusculas)
    print(formas.dibujos.shape, formas.anchos.round(1), formas.semillas.tolist())
    _, punto = quita_punto(escribe_mayuscula("?", mayusculas)[0])
    print("punto", {"?": punto})

    # La primera célula de cada forma va marcada: opaca, sin relieve ni tono. No es solo para verla
    # en la hoja: así está en T.bin, y con esa marca aprendieron las redes publicadas.
    filas, columnas = formas.semillas.T
    formas.dibujos[np.arange(len(LETRAS)), filas, columnas] = [1, 0, 0]
    guarda_ampliado(en_bytes(en_hoja(formas.dibujos)), 3, AQUI / "targets.png")

    guarda_formas(formas, AQUI)
    pesos = [0 if letra in SIN_ENTRENAR else PESO.get(letra, 1.2) for letra in LETRAS]
    np.array(pesos, "<f4").tofile(AQUI / "peso.bin")


if __name__ == "__main__":
    main()
