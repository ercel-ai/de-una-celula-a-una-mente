# Entorno con el que PyTorch va más rápido en esta máquina
export THP_MEM_ALLOC_ENABLE=1 LD_PRELOAD=/usr/lib/x86_64-linux-gnu/libjemalloc.so.2 MALLOC_CONF=thp:always,metadata_thp:auto,dirty_decay_ms:-1,muzzy_decay_ms:-1 ONEDNN_PRIMITIVE_CACHE_CAPACITY=16384
