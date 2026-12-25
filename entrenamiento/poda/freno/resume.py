"""De las letras medidas a resultado.json: qué cambia al mover el 6.204, y si lo hacen otros números.

    python3 resume.py [resultado.json]

Contesta, una a una, a las preguntas de ANTES_DE_MEDIR.md. Todo se hace con la media de cada forma y,
luego, con la media de las formas, para que las letras grandes no pesen más.
"""

import csv
import gzip
import json
import sys
from pathlib import Path

import numpy as np

AQUI = Path(__file__).resolve().parent
LETRAS = "ABCDEFGHIJKLMNÑOPQRSTUVWXYZ˜´¿3456789,.&?⊕ercl"  # el sitio de cada forma en la red
SUYO = -0.889  # lo que vale en la página
VECES_DE_LOS_SESGOS = 8  # las de cada forma en sesgos.csv.gz
PRIMER_SESGO = 6144
NEURONA_DEL_FRENO = 60
SIGUE_SIENDO_LETRA = 0.74  # el mismo límite que en ../comun.py

# lo que se pidió en ANTES_DE_MEDIR.md
DE_LA_OBRA = [-2, -1.25, SUYO, -0.6, -0.4, -0.3, 0]
AL_LADO = [-1, -0.8]
SUELTO, APRETADO = -2, -0.5  # los dos lados que se comparan con el suyo
MITAD, DECIMA = 0.5, 0.1
EN_CASI_TODAS = 30  # de las 32 formas que aprendieron todas las redes
BAJA_EL_PARECIDO = 0.05
SE_SEPARA = 0.05


def lee(nombre):
    """Las filas de un .csv, en columnas."""
    abre = gzip.open if nombre.endswith(".gz") else open
    with abre(AQUI / nombre, "rt", encoding="utf8") as fichero:
        cabecera, *filas = csv.reader(fichero)
    columnas = dict(zip(cabecera, map(np.array, zip(*filas))))
    return {
        nombre: columna if nombre in ("red", "letra") else columna.astype(float)
        for nombre, columna in columnas.items()
    }


def redondo(numero, cifras=3):
    return round(float(numero), cifras) + 0.0  # sin ceros negativos


class PorForma:
    """Las medias de cada forma con cada valor: una matriz por medida, de formas por valores."""

    def __init__(self, filas, cuales):
        self.formas = np.unique(filas["forma"][cuales]).astype(int)
        self.valores = np.unique(filas["valor"][cuales])
        self.medidas = {}
        donde = (
            np.searchsorted(self.formas, filas["forma"][cuales]),
            np.searchsorted(self.valores, filas["valor"][cuales]),
        )
        self.casos = self.suma(donde, np.ones(cuales.sum()))
        for medida, columna in filas.items():
            if medida not in ("red", "numero", "forma", "valor", "vez", "paso"):
                self.medidas[medida] = self.suma(donde, columna[cuales]) / self.casos

    def suma(self, donde, columna):
        total = np.zeros((len(self.formas), len(self.valores)))
        np.add.at(total, donde, columna)
        return total

    def en(self, medida, valor):
        return self.medidas[medida][:, self.cual(valor)]

    def cual(self, valor):
        return int(np.flatnonzero(np.isclose(self.valores, valor))[0])


def de_cada_caso(filas, paso):
    """Lo mismo, desde los casos sueltos. Del trazo solo se hace la media de las que se ven."""
    cuales = filas["paso"] == paso
    filas = dict(filas, en_blanco=(filas["celulas"] == 0).astype(float))
    medias = PorForma(filas, cuales)
    se_ven = 1 - medias.medidas["en_blanco"]
    with np.errstate(divide="ignore", invalid="ignore"):
        for medida in ("largo", "grosor", "trozos", "agujeros", "borde", "parecido_borde"):
            medias.medidas[medida] /= se_ven
    return medias


def tabla(medias, moldes):
    filas = []
    for k, valor in enumerate(medias.valores):
        de = {medida: matriz[:, k] for medida, matriz in medias.medidas.items()}
        fila = dict(
            valor=redondo(valor),
            celulas=redondo((de["celulas"] / moldes["celulas"]).mean()),
            parecido=redondo(de["parecido"].mean()),
            silueta=redondo(de["silueta"].mean()),
            en_blanco=int(round((de["en_blanco"] * medias.casos[:, k]).sum())),
        )
        if (de["en_blanco"] < 0.5).all():  # con casi todas en blanco no hay trazo que medir
            fila |= dict(
                grosor=redondo(de["grosor"].mean(), 2),
                largo=redondo((de["largo"] / medias.en("largo", SUYO)).mean()),
                trozos=redondo(de["trozos"].mean(), 2),
                agujeros=redondo((de["agujeros"] - moldes["agujeros"]).mean(), 2),
                borde=redondo(de["borde"].mean(), 2),
                parecido_borde=redondo(de["parecido_borde"].mean()),
            )
        filas.append(fila)
    return filas


# ---- las preguntas, en orden


def baja_en_todas(medias, valores):
    """En cuántas formas suben alguna vez las células al subir el número, y las subidas."""
    celulas = np.array([medias.en("celulas", valor) for valor in valores]).T
    suben = [
        dict(
            letra=LETRAS[medias.formas[forma]],
            de=valores[k],
            a=valores[k + 1],
            celulas=[redondo(celulas[forma, k], 1), redondo(celulas[forma, k + 1], 1)],
        )
        for forma, k in np.argwhere(np.diff(celulas) > 0)
    ]
    return dict(formas=len({x["letra"] for x in suben}), suben=suben)


def mejor_parecido(medias):
    parecidos = medias.medidas["parecido"]
    mejores = [float(medias.valores[k]) for k in parecidos.argmax(1)]
    en_el_suyo = medias.en("parecido", SUYO)
    lejos = [m not in (SUYO, *AL_LADO) for m in mejores]
    return dict(
        de_la_media=float(medias.valores[parecidos.mean(0).argmax()]),
        en_el_suyo=mejores.count(SUYO),
        al_lado=sum(mejores.count(valor) for valor in AL_LADO),
        lejos={
            LETRAS[medias.formas[forma]]: dict(
                mejor=mejores[forma],
                parecido=redondo(parecidos[forma].max()),
                con_el_suyo=redondo(en_el_suyo[forma]),
            )
            for forma in np.flatnonzero(lejos)
        },
        lo_que_mas_se_pierde=redondo((parecidos.max(1) - en_el_suyo).max()),
    )


def letra_a_letra(medias, letras, valores):
    """El grosor, el largo, las células y el parecido de unas letras, que es lo que enseña la pantalla."""
    salen = {}
    for letra in letras:
        forma = list(medias.formas).index(LETRAS.index(letra))
        salen[letra] = [
            dict(
                valor=valor,
                celulas=redondo(medias.en("celulas", valor)[forma], 1),
                grosor=redondo(medias.en("grosor", valor)[forma], 2),
                largo=redondo(medias.en("largo", valor)[forma], 1),
                parecido=redondo(medias.en("parecido", valor)[forma]),
            )
            for valor in valores
        ]
    return salen


def corte(finas, medias):
    """Dónde pasan las células de más de la mitad a menos de la décima parte de las que salen con el
    suyo, en la media de las formas y en cada una. De −0,45 a −0,25 se mira de centésima en centésima,
    y por fuera, con los valores de siempre."""
    fuera = (medias.valores < finas.valores.min()) | (medias.valores > finas.valores.max())
    valores = np.concatenate([medias.valores[fuera], finas.valores])
    celulas = np.hstack([medias.medidas["celulas"][:, fuera], finas.medidas["celulas"]])
    parte = celulas / medias.en("celulas", SUYO)[:, None]
    parte, valores = parte[:, valores.argsort()], np.sort(valores)

    def entre(partes):
        arriba = valores[partes > MITAD].max()
        abajo = valores[(partes < DECIMA) & (valores > arriba)].min()
        return [redondo(arriba, 2), redondo(abajo, 2)]

    de_cada_una = [entre(fila) for fila in parte]
    anchos = np.array([abajo - arriba for arriba, abajo in de_cada_una])
    return dict(
        de_la_media=entre(parte.mean(0)),
        de_cada_forma=dict(zip([LETRAS[forma] for forma in finas.formas], de_cada_una)),
        ancho_mediano=redondo(np.median(anchos), 2),
        en_mas_de_una_decima=int((anchos > 0.1 + 1e-6).sum()),
        curva=[
            [redondo(valor, 2), redondo(cuanto)]
            for valor, cuanto in zip(valores, parte.mean(0))
            if finas.valores.min() <= valor <= finas.valores.max()
        ],
    )


def parte_del_grosor(medias, valor):
    """Qué parte de lo que cambian las células es del grosor y qué parte del largo, en logaritmos."""
    cambia = {
        medida: np.log(medias.en(medida, valor) / medias.en(medida, SUYO))
        for medida in ("celulas", "grosor", "largo")
    }
    sube = np.sign(SUYO - valor)
    return dict(
        formas_como_se_espera=int((np.sign(cambia["grosor"]) == sube).sum()),
        excepciones=[
            LETRAS[medias.formas[forma]]
            for forma in np.flatnonzero(np.sign(cambia["grosor"]) != sube)
        ],
        celulas=redondo(np.exp(cambia["celulas"].mean()), 4),
        grosor=redondo(np.exp(cambia["grosor"].mean()), 4),
        largo=redondo(np.exp(cambia["largo"].mean()), 4),
        del_grosor=redondo(cambia["grosor"].mean() / cambia["celulas"].mean()),
        del_largo=redondo(cambia["largo"].mean() / cambia["celulas"].mean()),
    )


def con_los_moldes(moldes):
    """Lo que dicen las medidas de un molde engordado o adelgazado una célula por cada lado."""
    corrido = {
        cuanto: {
            medida: moldes[medida][moldes["corrido"] == cuanto] for medida in ("grosor", "largo")
        }
        for cuanto in (-1, 0, 1)
    }
    return {
        nombre: dict(
            grosor=redondo((corrido[cuanto]["grosor"] - corrido[0]["grosor"]).mean(), 2),
            largo=redondo((corrido[cuanto]["largo"] / corrido[0]["largo"]).mean(), 2),
        )
        for nombre, cuanto in (("engordado", 1), ("adelgazado", -1))
    }


def media_de_las_que_se_ven(medias, medida):
    return np.ma.masked_equal(medias.medidas[medida], 0).mean(0)


def alcance(medias, parecido):
    """Lo que va del trazo más grueso al más delgado, entre los valores que dejan una letra: los que
    llegan al límite con ese parecido, el de siempre o el que se tiene con el molde corregido."""
    se_ven = 1 - medias.medidas["en_blanco"] / VECES_DE_LOS_SESGOS
    grosor = media_de_las_que_se_ven(medias, "grosor")
    valen = (medias.medidas[parecido] * se_ven).mean(0) >= SIGUE_SIENDO_LETRA
    return dict(
        cambia=float(grosor[valen].max() - grosor[valen].min()),
        mas_grueso=redondo(grosor[valen].max(), 2),
        mas_delgado=redondo(grosor[valen].min(), 2),
    )


def como_se_espera(medias):
    """Formas que salen más gruesas sumándole −1,1 al sesgo y más delgadas sumándole 0,3."""
    suelto, suyo, apretado = (medias.en("grosor", valor) for valor in (-1.1, 0, 0.3))
    return int(((suelto > suyo) & (apretado < suyo) & (apretado > 0)).sum())


def los_128_sesgos(filas):
    """Cuántos cambian el grosor al menos la mitad que el freno.

    Lo escrito antes de medir cuenta el parecido con el molde engordado o adelgazado, y una mancha
    que lo tapa todo se parece mucho a un molde muy engordado. Por eso se cuenta también, después de
    verlo, con el parecido de siempre.
    """
    salen = {}
    for nombre, parecido in (("como_se_escribio", "parecido_borde"), ("sin_manchas", "parecido")):
        todos = []
        for neurona in range(1, 129):
            medias = PorForma(filas, filas["numero"] == PRIMER_SESGO + neurona - 1)
            todos.append(
                dict(
                    neurona=neurona,
                    **alcance(medias, parecido),
                    como_se_espera=como_se_espera(medias),
                    sumando_1_1=dict(
                        parecido=redondo(medias.en("parecido", 1.1).mean()),
                        en_blanco=int(medias.en("en_blanco", 1.1).sum()),
                    ),
                )
            )
        todos.sort(key=lambda sesgo: -sesgo["cambia"])
        del_freno = next(x["cambia"] for x in todos if x["neurona"] == NEURONA_DEL_FRENO)
        llegan = [sesgo for sesgo in todos if sesgo["cambia"] >= del_freno / 2]
        for sesgo in todos:
            sesgo["cambia"] = redondo(sesgo["cambia"], 2)
        salen[nombre] = dict(llegan_a_la_mitad=len(llegan) - 1, los_que_llegan=llegan)
    return salen


def los_que_mas_apagan(filas):
    """De cada sesgo, las veces que deja la hoja en blanco con lo que peor le sienta. Los dos peores."""
    peores = []
    for neurona in range(1, 129):
        medias = PorForma(filas, filas["numero"] == PRIMER_SESGO + neurona - 1)
        en_blanco = medias.medidas["en_blanco"].sum(0)
        peor = int(en_blanco.argmax())
        sumado = redondo(medias.valores[peor], 2)
        peores.append(dict(neurona=neurona, sumado=sumado, en_blanco=int(en_blanco[peor])))
    return sorted(peores, key=lambda sesgo: -sesgo["en_blanco"])[:2]


def otras_redes(filas):
    salen = {}
    for red in dict.fromkeys(filas["red"]):
        medias = PorForma(filas, filas["red"] == red)
        grosor = media_de_las_que_se_ven(medias, "grosor")
        salen[str(red)] = dict(
            neurona=int(filas["numero"][filas["red"] == red][0]) - PRIMER_SESGO + 1,
            como_se_espera=como_se_espera(medias),
            de=len(medias.formas),
            curva=[
                dict(
                    sumado=redondo(valor, 2),
                    grosor=redondo(grosor[k], 2),
                    parecido=redondo(medias.medidas["parecido"][:, k].mean()),
                    en_blanco=int(medias.medidas["en_blanco"][:, k].sum()),
                )
                for k, valor in enumerate(medias.valores)
            ],
        )
    return salen


def a_los_700(cien, setecientos):
    """Cuánto se separan las células de las de los 100 pasos, y con qué valores más de un 5 %."""
    entre = [valor for valor in cien.valores if SUELTO <= valor <= APRETADO]
    parte = {
        redondo(valor): redondo(
            (setecientos.en("celulas", valor) / cien.en("celulas", valor)).mean()
        )
        for valor in entre
    }
    return dict(
        parte={str(valor): x for valor, x in parte.items()},
        se_separan=[valor for valor, x in parte.items() if abs(x - 1) >= SE_SEPARA],
    )


def se_cumple(salen):
    """Lo que se escribió antes de medir, punto por punto."""
    grosor, corte_medio = salen["grosor"], salen["corte"]["de_la_media"]
    formas = 36
    en_la_tabla = {fila["valor"]: fila for fila in salen["tabla_100"]}
    pierde = [
        en_la_tabla[SUYO]["parecido_borde"] - en_la_tabla[valor]["parecido_borde"]
        for valor in (SUELTO, APRETADO)
    ]
    return dict(
        baja_en_las_36=salen["baja"]["con_los_siete"]["formas"] == 0,
        mejor_en_el_suyo=salen["mejor"]["de_la_media"] == SUYO
        and salen["mejor"]["en_el_suyo"] + salen["mejor"]["al_lado"] >= 27,
        corte_brusco=corte_medio[1] - corte_medio[0] <= 0.1 + 1e-9,
        grosor_en_las_36=all(lado["formas_como_se_espera"] == formas for lado in grosor.values()),
        grosor_la_mitad=all(lado["del_grosor"] >= MITAD for lado in grosor.values()),
        se_deforma=max(pierde) > BAJA_EL_PARECIDO,
        es_especial=salen["sesgos"]["como_se_escribio"]["llegan_a_la_mitad"] == 0,
        otras_redes={
            red: suya["como_se_espera"] >= EN_CASI_TODAS for red, suya in salen["redes"].items()
        },
        se_sostiene=not salen["a_los_700"]["se_separan"],
    )


def main():
    filas = lee("valores.csv.gz")
    cien, setecientos = de_cada_caso(filas, 100), de_cada_caso(filas, 700)
    finas = de_cada_caso(lee("corte.csv.gz"), 100)
    sesgos = lee("sesgos.csv.gz")
    moldes = lee("moldes.csv")
    sin_correr = moldes["corrido"] == 0
    suyos = {medida: moldes[medida][sin_correr] for medida in ("celulas", "agujeros")}

    resultado = dict(
        baja=dict(
            con_los_siete=baja_en_todas(cien, DE_LA_OBRA),
            con_los_veinte=baja_en_todas(cien, [redondo(valor) for valor in cien.valores]),
        ),
        mejor=mejor_parecido(cien),
        corte=corte(finas, cien),
        grosor=dict(
            suelto=parte_del_grosor(cien, SUELTO),
            apretado=parte_del_grosor(cien, APRETADO),
        ),
        sesgos=dict(los_128_sesgos(sesgos), los_que_mas_apagan=los_que_mas_apagan(sesgos)),
        redes=otras_redes(lee("otras-redes.csv.gz")),
        a_los_700=a_los_700(cien, setecientos),
        de_ercel=letra_a_letra(cien, "ercl", [SUELTO, -1.25, SUYO, -0.6, APRETADO]),
        moldes=con_los_moldes(moldes),
        tabla_100=tabla(cien, suyos),
        tabla_700=tabla(setecientos, suyos),
    )
    resultado = dict(se_cumple=se_cumple(resultado), **resultado)
    salida = Path(sys.argv[1]) if len(sys.argv) > 1 else AQUI / "resultado.json"
    texto = json.dumps(resultado, ensure_ascii=False, indent=1)
    salida.write_text(texto + "\n", encoding="utf8")


if __name__ == "__main__":
    main()
