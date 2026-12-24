# resume-letras.py casos.csv[.gz] examen.json: lo que sale en docs/resultados/repetido.md, de los casos del examen de la que escribe
import csv, gzip, json, sys

abre = (lambda f: gzip.open(f, "rt")) if sys.argv[1].endswith(".gz") else open
f = abre(sys.argv[1])
f.readline()
R = list(csv.DictReader(f))
A = [r for r in R if r["brazo"] == "A"]  # con herida; en el B no se la toca
en = lambda t: [r for r in A if int(r["paso"]) == t]
media = lambda l: round(sum(l) / len(l), 4)
sal = {"casos": len(en(100)), "herida": media([float(r["base_parecido"]) for r in en(100)])}
for t in (100, 200, 2000):
    p = [float(r["parecido"]) for r in en(t)]
    sal[f"paso_{t}"] = {
        "media": media(p),
        "llegan_a_0_90": sum(x >= 0.9 for x in p),
        "se_reconocen": sum(r["forma"] == r["se_lee_como"] for r in en(t)),
    }
sal["sin_tocar_paso_2000"] = {
    "media": media([float(r["parecido"]) for r in R if r["brazo"] == "B" and r["paso"] == "2000"])
}
json.dump(sal, open(sys.argv[2], "w"), indent=1)
print(sal)
