# Marcha escrita a mano (control de «La que anda»)

Una onda por pata y 13 números, sin red ni memoria. Se mueve con la misma física (`mundo.h`), los mismos cuerpos sorteados y las mismas masas que la red. Los 13 números salen de buscar al azar 40 rondas de 64 candidatos, menos de un minuto.

Compilar desde esta carpeta:

    clang++ -O3 -march=native -ffast-math -std=c++20 -pthread -Wno-everything -I../.. marcha.cpp -o marcha
    ./marcha 40 11 semilla-11.csv > semilla-11.txt

Cada `semilla-N.txt` lleva el resumen y los 13 números; cada `semilla-N.csv`, los 192 cuerpos en llano y tras perder una pata.

Dos cosas que hay que decir al compararla con la red:
- A esta marcha se le da el rumbo en todas las patas. En la red solo lo sabe el centro.
- «Parado» es ir a menos de 0,2 m/s. El examen dura 10 s en llano y 8 s tras perder la pata, así que conviene pasar las dos por el mismo examen antes de poner las cifras juntas.
- Esta búsqueda solo practica en llano. Si se la deja practicar también sin una pata, como practicó la red, aguanta la pérdida igual de bien. Con estas cifras no se puede decir que la red gane ahí.

## La misma marcha, practicando lo que practicó la red (`marcha-practica.cpp`)

Es la rival justa. Se busca más rato, el mejor se elige con cuerpos aparte y el examen es el mismo (192 cuerpos; 10 s en llano y de los 2 a los 10 s tras perder la pata).

    clang++ -O3 -march=native -ffast-math -std=c++20 -Wno-everything -I../.. marcha-practica.cpp -o marcha-practica -lpthread
    ./marcha-practica 130 11 2 salida.json     # vueltas, semilla y qué practica: 0 llano, 1 también sin una pata, 2 también volcada

- Practicando las tres cosas (`practica-llano-sin-pata-y-volcada-11`): en llano 192 de 192 y 1,03 m/s; recién perdida una pata, 0,82 y 5 parados; si empieza volcada, 0,81 y 1 parado; con 4 patas 0,89, con 3 patas 0,60 y 30 parados.
- La red de la obra, en lo mismo: 0,90 y 0; 0,76 y 0; 0,88 y 3; 0,78 y 0; 0,62 y 2.

Conclusión: para andar no hace falta la red. Lo que la marcha a mano necesita y la red no tiene es un reloj común y el rumbo en todas las patas. Es lo que se dice en la pantalla «Para andar bastan trece números a mano».
`red-sin-una-pata.json`: la red de la obra recién perdida una pata, con mensajes y sin ellos (`red-sin-una-pata.mjs`).
