# Vuelca el código máquina que Chromium genera para el motor (solo para mirar el bucle interior)
import os, re, sys, subprocess, time

sal, ver = sys.argv[1], sys.argv[2]
pr = subprocess.Popen(
    ["taskset", "-c", "0,1", "node", "velozweb.cjs", "../pesos.js", ver, "32", "4"]
)
time.sleep(5)
for pid in filter(str.isdigit, os.listdir("/proc")):
    try:
        c = open(f"/proc/{pid}/cmdline").read()
    except OSError:
        continue
    if "--type=renderer" not in c:
        continue
    for l in open(f"/proc/{pid}/maps"):
        m = re.match(r"([0-9a-f]+)-([0-9a-f]+) (\S+) \S+ \S+ (\d+)\s*(.*)", l)
        if "x" in m[3] and not m[5].startswith("/") and "vdso" not in m[5]:
            a, b = int(m[1], 16), int(m[2], 16)
            if b - a < 30000 or b - a > 1 << 28:
                continue
            f = open(f"/proc/{pid}/mem", "rb")
            f.seek(a)
            try:
                d = f.read(b - a)
            except OSError:
                continue
            n = d.count(b"\xc4\xe2")
            if n > 40:
                open(f"{sal}/cr_{ver}_{pid}_{a:x}.bin", "wb").write(d.rstrip(b"\0"))
                print(pid, l.strip(), n)
pr.wait()
