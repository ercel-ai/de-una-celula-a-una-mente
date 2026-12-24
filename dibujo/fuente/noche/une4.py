import json, numpy as np

L = json.load(open("lab4.json"))
n = len(json.load(open("ar4.json"))) - 850
for p, q in ((-1, "búsqueda"), (0, "mejor de 24")):
    s = [x for x in L if x["t"] == "red" and x["puesto"] == p]
    print(
        q,
        "con comienzo de persona %.2f, con figura mía %.2f"
        % tuple(np.mean([x["y"] for x in s if (x["a"] >= n) == f]) for f in (False, True)),
    )
a = json.load(open("lab123.json"))
me = lambda L: np.mean([x["y"] for x in L if x["t"] == "persona"])
d = me(a) - me(L)
print("se suma", d)
m = max(x["a"] for x in a) + 1
for x in L:
    x["y"] += d
    if x["t"] == "red":
        x["a"] += m
json.dump(a + L, open("lab1234.json", "w"))
print(len(a + L))
