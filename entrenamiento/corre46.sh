# La red de Ercel, de principio a fin. Las 5.000 primeras vueltas son comunes; ahí se bifurca:
#   c: con averías y memoria larga (la que se enseña)     s: igual, sin ellas (el ensayo de ablación)
# SERIE=222 ./corre46.sh usa otro azar: semillas 2223 y 2224. Los números de partida salen siempre del reloj.
cd "$(dirname "$0")"; SERIE=${SERIE:-122}; export SEMILLA=${SERIE}3
guarda(){ f=$1; g=$2; shift 2; for h in "$@"; do while [ "$(tail -n 1 $g | cut -d' ' -f1)" -lt $h ] 2>/dev/null || ! grep -q "^$h " $g; do sleep .5; done; sleep .4; cp $f momentos/h$h.bin; echo "$h $(grep "^$h " $g)" >> momentos/lista.txt; done; }
guarda p.bin p.log 200 600 1400 3000 & 
SINAV=1 TOPE=5000 OMP_NUM_THREADS=4 ./nca46 p.bin 200 nada.bin 0.002 12000 25000 10 40 66 > p.log 2>&1
cp p.bin momentos/h5000.bin; echo "5000 $(tail -n 1 p.log)" >> momentos/lista.txt; cp p.log c.log; cp p.log s.log
guarda c.bin c.log 8000 12000 17000 23000 30000 &
SEMILLA=${SERIE}4 TOPE=30000 OMP_NUM_THREADS=2 ./nca46 c.bin 200 p.bin 0.002 12000 25000 10 40 66 >> c.log 2>&1 &
SEMILLA=${SERIE}4 SINAV=1 TOPE=30000 OMP_NUM_THREADS=2 ./nca46 s.bin 200 p.bin 0.002 12000 25000 10 40 66 >> s.log 2>&1 &
wait
