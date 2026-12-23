"""Comprueba el gradiente escrito a mano contra diferencias finitas, en doble precisión y con la red entrenada.

    python3 gradiente.py [pesos.bin]

Hace una copia de cerebro.h y grad2.cpp cambiando float por double, porque con 32 bits el redondeo tapa las
diferencias en cuanto la red está entrenada: ./grad2 a secas solo sirve con una red al azar (registros/fotos/foto-0).
Quita también el freno .004 de aprende(), que va en el gradiente pero no en la pérdida."""
import re, subprocess, sys, tempfile, os
pesos = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else 'pesos.bin')
def doble(s):
    s = re.sub(r'\bfloat\b', 'double', s)
    s = re.sub(r'(?<![\w.%])(\d+\.?\d*(?:e-?\d+)?|(?<!%)\.\d+(?:e-?\d+)?)f\b', lambda m: m.group(1) if re.search(r'[.e]', m.group(1)) else m.group(1) + '.', s)
    return s.replace('fabsf', 'fabs').replace('__builtin_sqrtf', '__builtin_sqrt')
def cambia(s, a, b, n=1):
    assert s.count(a) >= n, a
    return s.replace(a, b)
c = doble(open('cerebro.h').read())
c = cambia(cambia(c, 'vector_size(64)', 'vector_size(128)'), 'alignas(64)', 'alignas(128)'); c = cambia(c, 'sizeof(Red) / 4', 'sizeof(Red) / 8'); c = cambia(c, '.004 *', '0. *')
c = re.sub(r'(memset\(b\.\w, 0, .*) \* 4\);', r'\1 * 8);', c)
i, j = c.index('static double expo('), c.index('static double lnat('); k = c.index('\n}\n', j) + 3
c = c[:i] + 'static double expo(double x) { return __builtin_exp(x); }\nstatic double lnat(double x) { return __builtin_log(x); }\n' + c[k:]
g = doble(open('grad2.cpp').read()).replace('"arbol.h"', '"cerebro.h"')
g = cambia(g, 'fread(&R, sizeof R, 1, f);', '{ static float q[NPAR]; if (fread(q, 4, NPAR, f) != NPAR) return 1; for (int i = 0; i < NPAR; i++) ((double *)&R)[i] = q[i]; }')
g = cambia(g, '= 2e-4;', '= 1e-6;')
with tempfile.TemporaryDirectory() as d:
    open(d + '/cerebro.h', 'w').write(c); open(d + '/g.cpp', 'w').write(g); open(d + '/mundos.h', 'w').write(open('mundos.h').read())
    subprocess.run(['g++', '-O2', '-march=native', '-fopenmp', '-std=c++17', '-w', 'g.cpp', '-o', 'g'], cwd=d, check=True)
    subprocess.run([d + '/g', pesos], check=True)
