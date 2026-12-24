"""Del examen, caso a caso, a sus cifras. No se redondea nada a mano.

    python3 resume.py casos_con.csv casos_sin.csv examen.json casos_memoria.csv > resumen.txt

Los registros son los que escribe examen.cpp, con las mismas heridas en todos: la red de la página,
la que nunca se rompió y, si se da, la que tiene memoria larga sin averías. Valen también
comprimidos: si un .csv no está, se lee el .csv.gz que haya a su lado. Escribe el JSON y enseña un
resumen por pantalla. Vale igual para el examen durmiéndose, que está en ../sueno/oficial/.
"""

import csv
import gzip
import json
import sys
from pathlib import Path

import numpy as np

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI.parent))
from mira import CANALES, ENTRADAS, LETRAS, OCULTAS

UMBRAL = 0.9  # parecido a partir del que un caso está bien; se fijó antes de medir (UMBRAL.md)
NOMBRES = {"⊕": "logotipo", "˜": "tilde", "´": "acento", ".": "punto"}
OPERACIONES = ENTRADAS * OCULTAS + OCULTAS * CANALES  # multiplicaciones por célula y paso

# Los brazos del examen, y cómo se llaman en el JSON.
HERIDA, SIN_HERIDA, HERIDA_PRONTO = "herida_en_100", "sin_herida", "herida_en_60"
BRAZOS = {"A": HERIDA, "B": SIN_HERIDA, "C": HERIDA_PRONTO}
SIN_ACTUAR = "linea_base_herida_sin_actuar"

COLUMNAS = {
    "brazo": str,
    "forma": int,
    "rep": int,
    "paso": int,
    "se_lee_como": int,
    "radio": float,
    "quita": float,
    "ops": float,
    "base_parecido": float,
    "base_perdida": float,
    "parecido": float,
    "perdida": float,
    "error_alfa": float,
    "visibles": float,
    "repuesto": float,
}


def abre(fichero):
    """El registro, esté comprimido o no. Si no está, el mismo con .gz detrás."""
    fichero = Path(fichero)
    if not fichero.exists():
        fichero = fichero.with_name(f"{fichero.name}.gz")
    descomprime = gzip.open if fichero.suffix == ".gz" else open
    return descomprime(fichero, "rt", encoding="utf-8")


def lee_casos(fichero):
    """La primera línea del registro, que dice qué red es, y sus columnas."""
    with abre(fichero) as registro:
        cabecera = registro.readline().strip()
        filas = list(csv.DictReader(registro))
    casos = {
        columna: np.array([tipo(fila[columna]) for fila in filas])
        for columna, tipo in COLUMNAS.items()
    }
    return cabecera, casos


def en_el_paso(casos, brazo, paso, ademas=True):
    """Qué filas son de un brazo y un paso. «ademas» es otra condición sobre las filas."""
    return (casos["brazo"] == brazo) & (casos["paso"] == paso) & ademas


def parecidos(casos, brazo, paso, ademas=True):
    return casos["parecido"][en_el_paso(casos, brazo, paso, ademas)]


def se_leen(casos, paso):
    """De cada caso con herida, si lo que queda se parece más a su forma que a cualquier otra."""
    filas = en_el_paso(casos, "A", paso)
    return casos["se_lee_como"][filas] == casos["forma"][filas]


def multiplicaciones_por_caso(casos):
    return round(float(casos["ops"][en_el_paso(casos, "A", 2000)].mean()) * OPERACIONES)


def media(valores, decimales=4):
    return round(float(valores.mean()), decimales)


def intervalo_de_wilson(aciertos, casos, z=1.96):
    """Entre qué dos proporciones está la de verdad, con un 95 % de confianza."""
    proporcion = aciertos / casos
    escala = 1 + z * z / casos
    centro = (proporcion + z * z / 2 / casos) / escala
    ancho = proporcion * (1 - proporcion) / casos + z * z / 4 / casos / casos
    mitad = z * np.sqrt(ancho) / escala
    return [round(float(centro - mitad), 4), round(float(centro + mitad), 4)]


def cifras(valores, **mas):
    """Cuántos pasan el umbral y cómo se reparten los parecidos."""
    casos = len(valores)
    bien = int((valores >= UMBRAL).sum())
    percentiles = {
        f"p{q}": round(float(np.percentile(valores, q)), 4) for q in (5, 10, 25, 50, 75, 90, 95)
    }
    return dict(
        casos=casos,
        bien=bien,
        bien_pct=round(100 * bien / casos, 1),
        bien_ic95=intervalo_de_wilson(bien, casos),
        media=media(valores),
        **percentiles,
        desde={
            str(corte): round(100 * float((valores >= corte).mean()), 1)
            for corte in (0.95, 0.9, 0.85, 0.8, 0.7, 0.5)
        },
        **mas,
    )


def resume_brazo(casos, brazo):
    """Las cifras de cada paso que se midió y, si hubo herida, cómo la dejó."""
    pasos = sorted(set(casos["paso"][casos["brazo"] == brazo]))
    resumen = {}
    for paso in pasos:
        filas = en_el_paso(casos, brazo, paso)
        mas = dict(
            perdida=media(casos["perdida"][filas], 5),
            error_alfa=media(casos["error_alfa"][filas], 5),
            visibles=media(casos["visibles"][filas], 1),
            se_lee_pct=round(
                100 * float((casos["se_lee_como"][filas] == casos["forma"][filas]).mean()), 1
            ),
        )
        if brazo != "B" and paso != pasos[0]:
            # de lo que arrancó la herida; hay heridas que no se llevan nada
            mas["repuesto"] = media(casos["repuesto"][filas & (casos["quita"] > 0)])
        resumen[f"paso_{paso}"] = cifras(casos["parecido"][filas], **mas)
    if brazo == "B":
        return resumen

    filas = en_el_paso(casos, brazo, pasos[0])
    resumen[SIN_ACTUAR] = cifras(
        casos["base_parecido"][filas], perdida=media(casos["base_perdida"][filas], 5)
    )
    filas = en_el_paso(casos, brazo, pasos[1])
    sin_nada = casos["base_parecido"][filas] == 0
    resumen["arrasadas"] = dict(
        que="heridas que no dejan ninguna célula visible",
        casos=int(sin_nada.sum()),
        vuelven=int((sin_nada & (casos["parecido"][filas] >= UMBRAL)).sum()),
    )
    return resumen


def resume_radio(casos, desde):
    """Las heridas de un tamaño: de «desde» a dos células más de radio."""
    de_ese_radio = (casos["radio"] >= desde) & (casos["radio"] < desde + 2)
    curada = parecidos(casos, "A", 200, de_ese_radio)
    final = parecidos(casos, "A", 2000, de_ese_radio)
    filas = en_el_paso(casos, "A", 200, de_ese_radio)
    return dict(
        radio=[desde, desde + 2],
        casos=len(curada),
        base=media(casos["base_parecido"][filas]),
        paso_200=media(curada),
        paso_2000=media(final),
        bien_200=int((curada >= UMBRAL).sum()),
        bien_2000=int((final >= UMBRAL).sum()),
        repuesto=media(casos["repuesto"][filas]),
    )


def resume_forma(casos, forma):
    """Cómo le va a una de las formas, con herida y sin ella."""
    suyas = casos["forma"] == forma
    crece = parecidos(casos, "A", 100, suyas)
    curada = parecidos(casos, "A", 200, suyas)
    final = parecidos(casos, "A", 2000, suyas)
    sin_herida = parecidos(casos, "B", 2000, suyas)
    letra = LETRAS[forma]
    return dict(
        forma=int(forma),
        letra=letra,
        nombre=NOMBRES.get(letra, letra),
        casos=len(final),
        crece=media(crece),
        herida=media(casos["base_parecido"][en_el_paso(casos, "A", 100, suyas)]),
        curada=media(curada),
        final=media(final),
        final_sin_herida=media(sin_herida),
        bien_crece=int((crece >= UMBRAL).sum()),
        bien_curada=int((curada >= UMBRAL).sum()),
        bien_final=int((final >= UMBRAL).sum()),
        bien_final_sin_herida=int((sin_herida >= UMBRAL).sum()),
    )


def resume_red(casos):
    """Todas las cifras de una red. Las formas van de la que acaba peor a la que acaba mejor."""
    resumen = {
        nombre: resume_brazo(casos, brazo)
        for brazo, nombre in BRAZOS.items()
        if (casos["brazo"] == brazo).any()
    }
    resumen["por_radio"] = [resume_radio(casos, desde) for desde in (4, 6, 8, 10)]
    formas = [resume_forma(casos, forma) for forma in sorted(set(casos["forma"]))]
    resumen["formas"] = sorted(formas, key=lambda forma: forma["final"])
    resumen["peores"] = [forma["nombre"] for forma in resumen["formas"][:8]]
    resumen["multiplicaciones_por_caso"] = multiplicaciones_por_caso(casos)
    return resumen


def mismas_heridas(casos, otros):
    """Que los dos registros tengan las mismas formas y las mismas heridas, en el mismo orden."""
    filas, otras = en_el_paso(casos, "A", 2000), en_el_paso(otros, "A", 2000)
    return all((casos[que][filas] == otros[que][otras]).all() for que in ("forma", "radio"))


def cara_a_cara(con, otra, nombre, paso):
    """Herida a herida, cuál de las dos redes acaba mejor."""
    suyo, ajeno = parecidos(con, "A", paso), parecidos(otra, "A", paso)
    return {
        "casos": len(suyo),
        "mejor_con": int((suyo > ajeno).sum()),
        f"mejor_{nombre}": int((ajeno > suyo).sum()),
        "iguales": int((suyo == ajeno).sum()),
    }


def imprime(nombre, resumen):
    """El resumen de una red, por pantalla."""
    print(nombre.upper())
    for brazo in BRAZOS.values():
        for momento, suyas in resumen.get(brazo, {}).items():
            if momento == "arrasadas":
                print("  ", momento, suyas)
                continue
            print(
                f"  {brazo:14s}{momento:30s} n {suyas['casos']} media {suyas['media']:.3f} "
                f"p10 {suyas['p10']:.2f} p50 {suyas['p50']:.2f} p90 {suyas['p90']:.2f} "
                f"bien {suyas['bien']} ({suyas['bien_pct']}%) "
                f">=.8 {suyas['desde']['0.8']}% >=.7 {suyas['desde']['0.7']}% "
                f"pérdida {suyas['perdida']:.4f} se lee {suyas.get('se_lee_pct')} "
                f"repuesto {suyas.get('repuesto')}"
            )
    for radio in resumen["por_radio"]:
        print("  ", radio)
    formas = resumen["formas"]
    columnas = ("letra", "crece", "herida", "curada", "final")
    print("   peores", [tuple(forma[que] for que in columnas) for forma in formas[:8]])
    print("   mejores", [(forma["letra"], forma["final"]) for forma in formas[-6:]])


def main():
    if len(sys.argv) not in (4, 5):
        sys.exit("uso: python3 resume.py con.csv sin.csv examen.json [memoria.csv]")
    cabecera_con, con = lee_casos(sys.argv[1])
    cabecera_sin, sin = lee_casos(sys.argv[2])
    if not mismas_heridas(con, sin):
        sys.exit("los dos registros no tienen las mismas heridas")
    examen = dict(
        umbral=UMBRAL,
        por_que=(AQUI / "UMBRAL.md").read_text(encoding="utf-8"),
        protocolo=(
            "Una célula crece 100 pasos; se arranca un disco de radio 4 a 12 con el centro al azar "
            "sobre la forma; se la deja sola hasta el paso 2.000. Mismas heridas y mismas semillas "
            "de azar para las dos redes. Pesos en enteros de 16 bits y estado recortado a ±9, como "
            "en la página."
        ),
        registros=[cabecera_con, cabecera_sin],
        con=resume_red(con),
        sin=resume_red(sin),
        cara_a_cara=cara_a_cara(con, sin, "sin", 2000),
    )
    if len(sys.argv) > 4:
        cabecera_memoria, memoria = lee_casos(sys.argv[4])
        examen["registros"].append(cabecera_memoria)
        examen["memoria"] = resume_red(memoria)
        examen["cara_a_cara_memoria"] = {
            str(paso): cara_a_cara(con, memoria, "memoria", paso) for paso in (200, 2000)
        }
    with open(sys.argv[3], "w", encoding="utf-8") as salida:
        json.dump(examen, salida, ensure_ascii=False, indent=1)

    for nombre in ("con", "sin", "memoria"):
        if nombre in examen:
            imprime(nombre, examen[nombre])
    print(examen["cara_a_cara"], examen.get("cara_a_cara_memoria"))


if __name__ == "__main__":
    main()
