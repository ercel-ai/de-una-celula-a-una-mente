# Compila el motor y lo mete en la pieza, junto con los trozos de red.h que se enseñan: salen del mismo fichero y en el mismo momento.
import base64, json, re, subprocess

S = "./"
r = subprocess.run(["bash", "compila.sh"], cwd=S + "motor", capture_output=True, text=True)
if "error" in r.stderr:
    raise SystemExit(r.stderr)
h = open(S + "motor/red.h").read()
t = {k: v.rstrip("\n") for k, v in re.findall(r"//<<(\w+)\n(.*?)//>>", h, re.S)}
for k, v in t.items():
    L = v.split("\n")
    assert len(L) <= 26 and max(map(len, L)) <= 84, (k, len(L), max(map(len, L)))
open(S + "cuerpo/motor.js", "w").write(
    "// El motor (física y red en C++) compilado para el navegador, y los dos trozos de red.h que se enseñan en la página.\nconst MOTOR_CUERPO='"
    + base64.b64encode(open(S + "motor/cuerpo.wasm", "rb").read()).decode()
    + "';\nconst CODIGO_CUERPO="
    + json.dumps(t, ensure_ascii=False, indent=1)
    + ";\n"
)
print({k: len(v.split("\n")) for k, v in t.items()})
