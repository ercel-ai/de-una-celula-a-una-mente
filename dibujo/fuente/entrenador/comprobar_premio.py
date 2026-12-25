"""Compara con PyTorch las derivadas del entrenador cuando practica con premio: el mérito de cada final, que
puede ser negativo, la temperatura con la que se hizo y el freno de PPO, con su tope. Lo demás de la derivada
se comprueba en comprobar_noche.py, y de allí sale casi todo lo de aquí. Que premio.h pase a los lotes el mérito
de cada final, la temperatura y lo apuntado se mira en comprobar_genera.py. La cuenta que va de los premios al
mérito, en pruebas/premio.test.mjs.

    python3 comprobar_premio.py [lotes] [cuántos] [pesos]

lotes, cuántos y pesos son como en comprobar_noche.py. Los lotes son de dibujos de personas, pero se tratan
como finales practicados: solo cuenta desde un punto al azar. El mérito, la temperatura y lo probable que
era cada decisión cuando se tomó se sortean, para que haya de todo: decisiones frenadas por los dos lados y
alguna que llegue al tope.

En PyTorch la pérdida está escrita desde la definición de PPO y las derivadas las saca él. Se comparan todas,
matriz a matriz. Los seis números sueltos de la atención solo entran en el total: casi se anulan, y el
redondeo cambia alguno más del doble, también en PyTorch de 16 bits. Sale con 1 si algo se separa más de TOPE
o si el número de decisiones frenadas no es el mismo, salvo una de cada mil.

Con los 4 lotes del examen y los pesos de la tercera red (registros/tercera-red/) salen 785 dibujos, 357 de ellos
con mérito positivo, y 63.680 decisiones: 24.651 frenadas y 11.011 al tope. Las derivadas se separan de las de 32
bits un 8 % como mucho, y un 16 % en el peor grupo. A PyTorch con números de 16 bits, como los nuestros, le pasa
más: 16 % y 23 %. Para ver si el programa se entera de un error, se rompió red.h a propósito. En el peor grupo de
cada lote, las derivadas se separan por lo menos un 220 % sin el signo del mérito, un 36 % sin la temperatura, un
90 % sin el freno y un 26 % sin el tope.

Con los de la cuarta, que son los de ahora, las derivadas se separan un 7 % como mucho, y PyTorch de 16 bits, un
13 %. Pero en uno de los cuatro lotes el programa dice que no cuadra: los tres sesgos de la pluma (hp.bias) se
separan un 34 %. En ese lote casi se anulan, valen de 12 a 35 veces menos que en los otros tres, y lo que se
separan, 0,0004, es del tamaño de lo que se separan en los demás. El límite se ha dejado como estaba.
"""

import sys
import tempfile

import numpy as np
import torch
import torch.nn.functional as F

import comprobar_noche as noche

MARGEN = 0.25  # el freno: una razón de más de 1,25 o de menos de 0,75
MAXIMO = 2  # el tope de lo que empuja una decisión
CERCA = 0.05  # las razones se sortean a más de esto de los bordes del freno, en logaritmos
TOPE = 0.2  # entre lo que da el redondeo, 0,16, y lo que da el menor de los errores de arriba, 0,26
GRUPOS = {
    "entrada": ("ent", "ec", "eq"),
    "atención": ("n1", "qkv", "o", "t"),
    "densas": ("n2", "a", "b"),
    "última norma": ("nf",),
    "pluma": ("hp",),
    "x": ("ax", "rx"),
    "y": ("ay", "ry"),
    "lo ya decidido": ("ep", "ex", "mx"),  # la pluma para la x y la y, y la x para la y
    "nota": ("hq",),
}


def log_probs(red, estado, lote, inv_temperatura):
    """La log-probabilidad de cada decisión, a la temperatura de su dibujo: [dibujo, ficha, pluma/x/y]. Y cuáles hay."""
    cuenta = lote["obp"] >= 0
    hay_punto = cuenta & (lote["obp"] < 2)
    hay = torch.stack([cuenta, hay_punto, hay_punto], -1)
    lp = torch.zeros(hay.shape)

    def apunta(cual, donde, dice, era):
        de_su_dibujo = inv_temperatura[donde.nonzero()[:, 0], None]
        todas = F.log_softmax(dice.float() * de_su_dibujo, -1)
        lp[..., cual][donde] = todas.gather(1, era[:, None])[:, 0]

    apunta(0, cuenta, red.hp(estado[cuenta]), lote["obp"][cuenta])
    pluma, era = lote["obp"][hay_punto], lote["obxy"][hay_punto]
    actual = lote["xy"][hay_punto].long().clamp(0, 255)
    h = estado[hay_punto] + red.ep(pluma)
    apunta(1, hay_punto, red.junta(red.ax(h), red.rx(h), actual[:, 0]), era[:, 0])
    h = h + red.mx(F.relu(h + red.ex(red.fo(era[:, 0].float() + 0.5))))
    apunta(2, hay_punto, red.junta(red.ay(h), red.ry(h), actual[:, 1]), era[:, 1])
    return lp, hay


def practica(red, lote, azar):
    """Hace del lote uno de finales practicados. Devuelve los bytes para el entrenador, lo sorteado, cuáles son
    las decisiones y sus razones: por cuánto se ha multiplicado la probabilidad de cada una."""
    crudo, (puntuacion, fichas, practicados) = noche.marca(lote, azar, 1)
    n = len(fichas)
    assert practicados == n
    merito = torch.from_numpy(azar.uniform(0.1, 2.5, n) * azar.choice([-1, 1], n)).float()
    # al practicar es 0,62 para todos; aquí cada uno lleva la suya, por si se confunden de dibujo
    inv_temperatura = torch.from_numpy(1 / azar.uniform(0.5, 0.9, n)).float()
    with torch.no_grad():
        ahora, hay = log_probs(red, red.tronco(lote).float(), lote, inv_temperatura)
    cambio = azar.uniform(-1, 1.5, ahora.shape)  # el logaritmo de la razón
    for borde in np.log([1 - MARGEN, 1 + MARGEN]):
        cambio[abs(cambio - borde) < CERCA] += 2 * CERCA
    antes = ahora - torch.from_numpy(cambio).float()
    trozos, sitio = [crudo[:4]], 4
    for i, t in enumerate(fichas.tolist()):  # detrás de cada dibujo, lo suyo, y un bit que lo avisa
        dibujo = bytearray(crudo[sitio : sitio + 12 + 20 * t])
        dibujo[11] |= 1 << 3
        suyo = torch.cat([merito[i, None], inv_temperatura[i, None], antes[i, :t].flatten()])
        trozos += [dibujo, suyo.numpy().tobytes()]
        sitio += len(dibujo)
    sorteado = (puntuacion, fichas, merito, inv_temperatura, antes)
    return b"".join(trozos), sorteado, hay, np.exp(cambio)


def perdida(red, lote, puntuacion, fichas, merito, inv_temperatura, antes):
    """La de PPO, y la de saber qué nota tiene. La clase no se adivina: en lo practicado se sabe siempre."""
    estado = red.tronco(lote).float()
    lp, hay = log_probs(red, estado, lote, inv_temperatura)
    merito = merito[:, None, None]
    razon = (lp - antes).exp()
    # El tope no es de PPO. Recortar aquí la razón a 2 dejaría la derivada en 0, y lo que hace el entrenador es
    # otra cosa: la decisión sigue empujando, pero como si la razón fuera 2. Por eso se la divide por lo que le
    # sobra y a eso se le quita la derivada con detach
    con_tope = razon / (razon / MAXIMO).clamp(min=1).detach()
    recortada = razon.clamp(1 - MARGEN, 1 + MARGEN)
    gana = torch.minimum(merito * con_tope, merito * recortada)
    return (
        -(gana * hay).sum() / hay[..., 0].sum(),
        noche.error_de_la_nota(red, estado, lote, puntuacion, fichas),
    )


def por_grupos(unas, exactas):
    """La separación en cada grupo de números. Los de adivinar la clase no están: su derivada tiene que ser 0."""
    pieza = lambda n: n.split(".")[2 if n.startswith("bl.") else 0]
    de = {g: {n: exactas[n] for n in exactas if pieza(n) in suyas} for g, suyas in GRUPOS.items()}
    fuera = set(exactas) - {n for suyas in de.values() for n in suyas}
    assert fuera == {"hc.weight", "hc.bias"}, fuera
    assert not any(unas[n].any() or exactas[n].any() for n in fuera)
    return {g: noche.separacion(unas, suyas) for g, suyas in de.items()}


def main():
    cuales = sys.argv[1] if len(sys.argv) > 1 else "examen"
    cuantos = int(sys.argv[2]) if len(sys.argv) > 2 else 4
    pesos = sys.argv[3] if len(sys.argv) > 3 else noche.PESOS
    torch.set_num_threads(noche.HILOS)
    azar = np.random.default_rng(0)
    red = noche.trae_red(pesos)
    lotes = noche.trae_lotes(cuales, cuantos, azar)
    preparados = [practica(red, lote, azar) for lote in lotes]
    mal = 0
    with tempfile.TemporaryDirectory() as carpeta:
        sale = noche.pasa_el_entrenador([p[0] for p in preparados], pesos, carpeta).splitlines()
        cuentas = [linea.split() for linea in sale if linea.startswith("frenadas")]
        assert len(cuentas) == len(lotes), sale
        for k, (lote, (_, sorteado, hay, razon)) in enumerate(zip(lotes, preparados)):
            hay, positivo = hay.numpy(), sorteado[2].numpy()[:, None, None] > 0
            frenadas = np.where(positivo, razon > 1 + MARGEN, razon < 1 - MARGEN) & hay
            al_tope = ~positivo & (razon > MAXIMO) & hay
            nuestras_frenadas, decisiones = int(cuentas[k][1]), int(cuentas[k][3])
            assert decisiones == hay.sum()
            # con 16 bits, alguna suelta puede caer al otro lado del borde
            otras = abs(nuestras_frenadas - frenadas.sum()) > decisiones / 1000
            _, de32 = noche.de_pytorch(red, lote, sorteado, 32, perdida)
            _, de16 = noche.de_pytorch(red, lote, sorteado, 16, perdida)
            nuestras = noche.del_entrenador(red, carpeta, k)
            total, total16 = (noche.separacion(g, de32) for g in (nuestras, de16))
            grupos, grupos16 = (por_grupos(g, de32) for g in (nuestras, de16))
            # una a una, para que una pequeña no se esconda en su grupo; sin los seis números sueltos de la
            # atención, que casi se anulan (comprobar_escalares.py). Escrito así, un NaN tampoco pasa
            peor, cual = max(
                (noche.separacion({n: nuestras[n]}, {n: g}), n)
                for n, g in de32.items()
                if g.numel() > 1 and g.any()
            )
            peor16 = noche.separacion({cual: de16[cual]}, {cual: de32[cual]})
            mal += not (total <= TOPE and peor <= TOPE) or otras
            print(
                f"lote {k}: {len(positivo)} dibujos, {positivo.sum()} con mérito positivo"
                f" | {decisiones} decisiones, {frenadas.sum()} frenadas (el nuestro, {nuestras_frenadas}),"
                f" {al_tope.sum()} al tope"
                f" | derivadas, diferencia con PyTorch de 32 bits: el nuestro {total:.1e},"
                f" PyTorch de 16 bits {total16:.1e}"
                "\n   por grupos: "
                + ", ".join(f"{g} {grupos[g]:.1e} ({grupos16[g]:.1e})" for g in GRUPOS)
                + f"\n   la peor, una a una: {cual} {peor:.1e} ({peor16:.1e})",
                flush=True,
            )
    if mal:
        sys.exit(f"no cuadra en {mal} de {len(lotes)} lotes")
    print("bien")


if __name__ == "__main__":
    main()
