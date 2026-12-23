# Tercera red del ensayo: con memoria larga (vive más de una tanda) pero sin averías. Misma bifurcación y misma semilla. Espera a que acabe la de «sin nada».
cd "$(dirname "$0")"; while ! grep -q "^30000 " s.log; do sleep 10; done
cp p.log m.log; SEMILLA=1224 SINHERIDA=1 TOPE=30000 OMP_NUM_THREADS=2 ./nca46m m.bin 200 p.bin 0.002 12000 25000 10 40 66 >> m.log 2>&1
