# Órdenes, tal cual se lanzaron (24-dic-2026, cuatro núcleos de un procesador de servidor)

Solo cambian las rutas: se lanzan desde `cadena/`, después de `mkdir -p run`. Con más de un hilo (`-h`) no salen dos veces los mismos pesos: los lotes que le tocan a cada uno cambian, y con ellos el redondeo de las sumas.

Compilar:

    patch -R -o entrena_b1.cpp entrena.cpp registros/b1.diff    # la versión de a1 y b1, que es anterior
    clang++ -O3 -march=native -ffast-math -std=c++20 -pthread -I.. -DPATAS_=9 -DCENTROS_=3 -DSUELTAS=.33f -DTOPE_SUELTA=.35f -Wno-everything entrena_b1.cpp -o entrena_b1    # a1, b1
    clang++ -O3 -march=native -ffast-math -std=c++20 -pthread -I.. -DPATAS_=9 -DCENTROS_=3 -DSUELTAS=.33f -DTOPE_SUELTA=.35f -Wno-everything entrena.cpp -o entrena      # b2, c3
    clang++ -O3 -march=native -ffast-math -std=c++20 -pthread -I.. -DPATAS_=10 -DCENTROS_=4 -DSUELTAS=.33f -DTOPE_SUELTA=.35f -Wno-everything entrena.cpp -o entrena4    # b3, b4

Común a todas: `-h 4 -lotes 96 -mb 16 -ep 2 -cur 6e7 -cur0 5e6 -rumbo 0 -maestro ../pub.bin`.

| | Practica | Orden | Minutos | Qué pasó |
|---|---|---|---|---|
| a1 | uno a tres centros, solo imitando | `-tics 1.02e8 -ent .0005 -ls -1.9 -lsm -1.9 -suave .02 -lr .002 -ps 1.3 -imi 1e9 -imib 1 -imis 1 -imem 3 -i ../pub.bin -o run/a1` | 7,8 | en la cadena que lleva a la red |
| b1 | uno a tres centros | `-tics 1.12e8 -ent .0005 -ls -1.8 -lsm -1.8 -suave .03 -kl .014 -lrmax .002 -lr .001 -ps 1.3 -imi 1e7 -imax .6 -imin .15 -imis 1.5 -imem 3 -i run/a1_fin.bin -o run/b1` | 11 | seis centros: 134 de 192. En la cadena |
| b2 | uno a tres centros | `-tics 1.24e8 -ent .0005 -ls -1.8 -lsm -1.85 -suave .03 -kl .012 -lrmax .0015 -lr .0008 -ps 1.3 -imi 1 -imax .15 -imin .15 -imis 1.5 -imem 12 -imemlejos 1.5 -i run/b1_fin.bin -o run/b2` | 5 | seis centros: 59 de 96 a la mitad y 52 de 96 al pararla. Tirada |
| **b3** | uno a cuatro centros | `-tics 1.28e8 -ent .0005 -ls -1.85 -lsm -1.85 -suave .03 -kl .014 -lrmax .002 -lr .0012 -ps 1.3 -imi 8e6 -imax .6 -imin .15 -imis 1.5 -imem 8 -imemlejos 1 -i run/b1_fin.bin -o run/b3` | 10 | seis centros: 183 de 192. **Es la que se usa (`nueva.bin`)** |
| c3 | uno a tres centros, con la misma receta que b3 | la de b3, con el programa de hasta tres centros, `-h 3` y `-o run/c3` | 16 | seis centros: 153 de 192. De comparación, para saber qué aportan los cuerpos de cuatro |
| b4 | uno a cuatro centros, a pasos cortos | `-tics 1.40e8 -ent .0002 -ls -1.85 -lsm -1.85 -suave .03 -kl .006 -lrmax .0005 -lr .0005 -ps 1.3 -imi 8e6 -imax .15 -imin .15 -imis 1.5 -imem 8 -imemlejos 1 -i run/b3_fin.bin -o run/b4` | 6 | seis centros: 175 de 192. Tirada |

Las cifras de esta tabla son con los cuerpos de desarrollo (semilla 5000000). La media de b3 y b4 dio 184 en seis centros, pero 160 contra 165 al azar: tirada. Se eligió b3 antes de mirar la semilla del examen.

En los cuerpos del examen (semilla 20261224), seis centros en fila: b1, 130 de 192; c3, 152; b3, 190. Al azar: 161, 162 y 167. Salidas en `medidas/b1_*` y `medidas/c3_*`.
