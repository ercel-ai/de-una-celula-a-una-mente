"""De la nota que puso el maestro a los dibujos de aprender, a lo que lee el entrenador.

    python3 haz_notas.py

Lee trabajo/cpp/tren.bin (a_bin.py; aquí solo hace falta dónde empieza cada clase) y las notas,
trabajo/mejora/notas20M.f32, una por dibujo. Deja en trabajo/mejora:
    notas.u8        dentro de su clase, 1 bueno (el 25 % mejor), 2 regular (el 35 % siguiente)
                    y 3 flojo (el resto)
    puntos.u8       la nota en un byte, de 1 a 254: 1,4 es la mitad y cada 0,7, un quinto
    por_clase.npy   de cada clase, la nota media y los dos cortes, el de regular y el de bueno
"""

import numpy as np

CARPETA = "trabajo/"
MEDIA, DESVIACION = 1.4, 0.7  # las que se dan por buenas al pasar la nota a un byte


def principios_de_clase(fichero):
    """El primer dibujo de cada clase y, al final, cuántos hay."""
    with open(fichero, "rb") as f:
        assert f.read(4) == b"DIB1"
        clases = int(np.frombuffer(f.read(4), np.int32)[0])
        dibujos, _puntos = np.frombuffer(f.read(16), np.int64)
        principios = np.frombuffer(f.read(8 * (clases + 1)), np.int64)
    assert dibujos == principios[-1]
    return principios


def main():
    notas = np.fromfile(CARPETA + "mejora/notas20M.f32", np.float32)
    principios = principios_de_clase(CARPETA + "cpp/tren.bin")
    assert len(notas) == principios[-1], (len(notas), principios[-1])
    sin_nota = ~np.isfinite(notas)
    print("sin nota", sin_nota.sum())
    notas[sin_nota] = 0
    print("media %.3f desviación %.3f" % (float(notas.mean()), float(notas.std())))

    marcas = np.zeros(len(notas), np.uint8)
    por_clase = []
    for desde, hasta in zip(principios[:-1], principios[1:]):
        suyas = notas[desde:hasta]
        regular, bueno = np.quantile(suyas, [0.40, 0.75])
        marcas[desde:hasta] = np.where(suyas >= bueno, 1, np.where(suyas >= regular, 2, 3))
        por_clase.append((suyas.mean(), regular, bueno))
    por_clase = np.array(por_clase)
    medias, _, buenos = por_clase.T
    print(
        "nota media por clase: mín %.2f máx %.2f" % (medias.min(), medias.max()),
        "| corte de bueno: mín %.2f mediana %.2f máx %.2f"
        % (buenos.min(), np.median(buenos), buenos.max()),
    )

    # cinco desviaciones en 254 pasos; el 0 es, para el entrenador, «sin puntuación»
    en_byte = (((notas - MEDIA) / DESVIACION + 2.5) * 254 / 5).round()
    en_byte = 1 + np.clip(en_byte, 0, 253).astype(np.uint8)
    marcas.tofile(CARPETA + "mejora/notas.u8")
    en_byte.tofile(CARPETA + "mejora/puntos.u8")
    np.save(CARPETA + "mejora/por_clase.npy", por_clase)
    print(np.bincount(marcas), en_byte.min(), en_byte.max(), en_byte.mean())


if __name__ == "__main__":
    main()
