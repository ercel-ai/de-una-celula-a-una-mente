"""El parecido medio y cuántas se leen, por paso. A: heridas en el paso 100; B: sin herir. python3 res.py"""
import csv, glob, gzip, os

for f in sorted(glob.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)), "e_*.csv.gz"))):
    with gzip.open(f, "rt", encoding="utf8") as a:
        filas = list(csv.DictReader(linea for linea in a if linea[0] != "#"))
    print(os.path.basename(f))
    for brazo in "AB":
        for paso in ("100", "200", "500", "1000", "2000"):
            q = [r for r in filas if r["brazo"] == brazo and r["paso"] == paso]
            if q:
                parecido = sum(float(r["parecido"]) for r in q) / len(q)
                print(f"  {brazo} {paso:>4}: {parecido:.3f}, se leen {sum(r['forma'] == r['se_lee_como'] for r in q)} de {len(q)}")
