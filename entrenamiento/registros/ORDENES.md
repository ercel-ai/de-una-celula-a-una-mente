# Órdenes del entrenamiento de las letras (copiadas del registro de la máquina)

Máquina: 4 núcleos con AVX-512, sin tarjeta gráfica. Horas UTC del 23-dic-2026.

Compilar (igual todas las veces):
`g++ -O3 -march=native -ffast-math -fno-finite-math-only -fopenmp -DHIDN=128 nca.cpp -o nca128c`

Estas son las órdenes tal como se lanzaron. Después el entrenador se reescribió para que se pueda leer y ahora todo se le pide con opciones (`./nca --ayuda`). Hace las mismas cuentas: con un hilo y la misma semilla salen los mismos números. Las órdenes de ahora están en `corre46.sh`, `corre_m.sh` y `nuevared/`.

Argumentos de entonces: `salida minutos entrada ritmo d1 d2 lote LO HI`. El ritmo baja a 0,35 a partir de la vuelta d1 y a 0,1 a partir de d2.

## La red anterior, sin el logotipo (`anterior/b.log`)
Desde cero, una sola tirada:
`nohup nice -n 8 ./nca128c b.bin 120 nada.bin 0.002 12000 25000 10 40 66 > b.log` (16:20)
Parada en la vuelta 30.000. El reloj del registro marca 48,5 minutos porque la máquina hacía otras cosas y el proceso se detuvo a ratos. `exporta_hitos.py` suma el tiempo de cada tramo con un tope de 0,075 s por vuelta y le salen unos 29 minutos: es una estimación sin pausas, no un tiempo cronometrado.

## Las primeras pruebas (`anterior/a.log` a `anterior/a7.log`), encadenadas
- 15:19 `./nca128 a.bin 100 - 0.002 6000 20000 16 40 68 > a.log`
- 15:27 `./nca128b a.bin 120 a0.bin 0.002 14000 40000 8 40 66 > a2.log`
- 15:35 `./nca128b a.bin 100 a1.bin 0.002 10000 26000 10 40 66 > a3.log`
- 15:37 `./nca128b a.bin 100 a2.bin 0.002 10000 26000 10 40 66 > a4.log`
- 15:42 `./nca128c a.bin 100 a3.bin 0.002 10000 27000 10 40 66 > a5.log`
- 15:52 `./nca128c a.bin 60 a5.bin 0.002 10000 20000 10 40 72 > a6.log`
- 16:07 `./nca128c a7.bin 60 final28k.bin 0.002 0 34600 10 40 66 > a7.log` (con otras formas para el acento y la tilde)

## La comparación con JAX, sin acabar
`anterior/train.py` y `anterior/bench.py` son los programas. `bench.py` dio 0,91 a 1,00 s por vuelta (12 letras, 32 pasos, 128 ocultas). El de C++ dio 0,038 a 0,075 s por vuelta (10 a 16 letras, 40 a 68 pasos) pero en otra máquina de carga y con un lote distinto. Por letra y paso salen 2,4 ms contra unos 0,09 ms, unas 25 veces, y el de C++ solo calcula las células vivas y la mitad que toca en cada paso. Para dar una cifra habría que medirlo con el mismo lote y los mismos pasos. No se ha hecho.

Comprobación del gradiente de entonces (15:19; ahora la hace `pruebas/gradiente-letras.cpp`), numérico contra analítico: W1a -0,000204891 / -0,000205988; W1y -4,09782e-05 / -4,12602e-05; W2 -0,0377446 / -0,0377487; b1 -0,000733882 / -0,000725352; G 0,00051409 / 0,000510713.

## La red de la página, hasta la vuelta 30.000
Lo que vino después, las letras de la marca y dormirse, está en [`../sueno/`](../sueno/LEEME.md). Desde cero, con el logotipo y «ercel» en minúscula añadidos (46 huecos de forma, 36 en uso). `corre46.sh` es la orden completa, la misma que se lanzó a las 18:28:
- `p`: 5.000 vueltas comunes, sin averías ni memoria larga (semilla 1223). Ahí se bifurca.
- `c` (`red-ercel-30000.bin`, `c.log`): sigue hasta la 30.000 con averías y memoria larga (semilla 1224). Acabó a las 19:28. Es la que llevó la obra hasta la versión 20.
- `s` (`sin-averias-30000.bin`, `s.log`): lo mismo, sin averías ni memoria larga. Es el interruptor «A esta nunca la rompimos».
- `m` (`corre_m.sh`, `memoria-sin-averias-30000.bin`): con memoria larga y sin averías.
`../momentos/` son copias de los pesos de esa misma tirada (de la vuelta 200 a la 30.000); de ahí salen `hitos.js` y «Así aprendió a dibujar el logotipo».
Las etiquetas `SINAV`, `SINHERIDA`, `TOPE` y `SEMILLA` eran variables de entorno de `nca.cpp`. Se compiló con `g++ -O3 -march=native -ffast-math -fno-finite-math-only -fopenmp -DHIDN=128 nca.cpp -o nca46`.

`intento-fallido/`: la primera tirada (18:23) entrenaba con averías desde la vuelta cero y se quedó con letras muertas para siempre. Por eso las 5.000 primeras van sin averías.

Las vueltas por reloj no valen como tiempo: `c` y `s` se entrenaron a la vez y con exámenes en marcha en la misma máquina.
