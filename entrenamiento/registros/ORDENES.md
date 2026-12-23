# Órdenes del entrenamiento de las letras (sacadas del registro de la máquina, no de memoria)

Máquina: 4 núcleos con AVX-512, sin tarjeta gráfica. Horas UTC del 23-dic-2026.

Compilar (igual todas las veces):
`g++ -O3 -march=native -ffast-math -fno-finite-math-only -fopenmp -DHIDN=128 nca.cpp -o nca128c`

Argumentos: `salida minutos entrada ritmo d1 d2 lote LO HI`. El ritmo baja a 0,35 a partir de la vuelta d1 y a 0,1 a partir de d2.

## La red que se ha enseñado hasta las 18:20 (`red-30000.bin`, `b.log`)
Desde cero, una sola tirada:
`nohup nice -n 8 ./nca128c b.bin 120 nada.bin 0.002 12000 25000 10 40 66 > b.log` (16:20)
Parada en la vuelta 30.000. El reloj del registro marca 48,5 minutos porque la máquina hacía otras cosas y el proceso se detuvo a ratos. `exporta_hitos.py` suma el tiempo de cada tramo con un tope de 0,075 s por vuelta y le salen unos 29 minutos: es una estimación sin pausas, no un tiempo cronometrado.

## Las pruebas anteriores (`a.log` a `a7.log`), encadenadas, ya no se usan
- 15:19 `./nca128 a.bin 100 - 0.002 6000 20000 16 40 68 > a.log`
- 15:27 `./nca128b a.bin 120 a0.bin 0.002 14000 40000 8 40 66 > a2.log`
- 15:35 `./nca128b a.bin 100 a1.bin 0.002 10000 26000 10 40 66 > a3.log`
- 15:37 `./nca128b a.bin 100 a2.bin 0.002 10000 26000 10 40 66 > a4.log`
- 15:42 `./nca128c a.bin 100 a3.bin 0.002 10000 27000 10 40 66 > a5.log`
- 15:52 `./nca128c a.bin 60 a5.bin 0.002 10000 20000 10 40 72 > a6.log`
- 16:07 `./nca128c a7.bin 60 final28k.bin 0.002 0 34600 10 40 66 > a7.log` (con otras formas para el acento y la tilde)

## La comparación con JAX: «unas 15 veces» no está bien medida, no la uséis
`train.py` y `bench.py` son los programas. `bench.py` dio 0,91 a 1,00 s por vuelta (12 letras, 32 pasos, 128 ocultas). El de C++ dio 0,038 a 0,075 s por vuelta (10 a 16 letras, 40 a 68 pasos) pero en otra máquina de carga y con un lote distinto. Por letra y paso salen 2,4 ms contra unos 0,09 ms, unas 25 veces, y el de C++ solo calcula las células vivas y la mitad que toca en cada paso. Hay que medirlo con el mismo lote y los mismos pasos antes de dar una cifra.

Comprobación del gradiente (`CHECK=1`, 15:19), numérico contra analítico: W1a -0,000204891 / -0,000205988; W1y -4,09782e-05 / -4,12602e-05; W2 -0,0377446 / -0,0377487; b1 -0,000733882 / -0,000725352; G 0,00051409 / 0,000510713.

## En marcha desde las 18:23: la red de Ercel
Se vuelve a entrenar desde cero con el logotipo y «ercel» en minúscula añadidos (46 formas en vez de 41), y a la vez el ensayo de ablación: igual y el mismo número de vueltas, sin averías ni memoria larga.
- `TOPE=30000 OMP_NUM_THREADS=2 ./nca46 c.bin 200 nada.bin 0.002 12000 25000 10 40 66 > c.log`
- `SINAV=1 TOPE=30000 OMP_NUM_THREADS=2 ./nca46 s.bin 200 nada.bin 0.002 12000 25000 10 40 66 > s.log`
Esta sustituirá a la anterior en la obra. Os aviso cuando acabe, con sus registros y su examen.
