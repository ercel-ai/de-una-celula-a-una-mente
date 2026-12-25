// Una presa entrenada aparte, solo contra la red de «La que caza», y otra, solo contra nuestra mejor regla. Lo escribe datospresa.py
(window.DATOS = window.DATOS || {}).decide.presa = {
  de: 240,
  red: {
    siempre: [
      367, 196, 424, 166, 0, 595, 0, 0, 166, 130, 112, 130, 379, 205, 193, 292, 157, 346, 121, 298,
      0, 0, 514, 403, 283, 319, 265, 0, 241, 139, 148, 163, 112, 217, 133, 211, 118, 127, 97, 148,
      103, 121, 133, 124, 115, 229, 112, 115, 244, 136, 154, 136, 295, 163, 127, 217, 337, 235, 472,
      205, 196, 124, 121, 103, 124, 145, 277, 544, 0, 340, 0, 244, 196, 181, 112, 232, 268, 511, 0,
      0, 0, 598, 0, 0, 265, 223, 313, 184, 280, 175, 127, 136, 196, 169, 199, 0, 124, 499, 499, 124,
      463, 529, 112, 127, 382, 220, 460, 199, 343, 247, 115, 145, 337, 253, 178, 160, 190, 259, 181,
      148, 241, 334, 574, 139, 130, 130, 145, 241, 157, 133, 205, 163, 451, 283, 154, 262, 0, 244,
      232, 502, 145, 301, 307, 160, 211, 172, 115, 214, 133, 154, 220, 253, 106, 232, 166, 169, 217,
      136, 127, 133, 109, 253, 127, 130, 106, 160, 151, 127, 0, 0, 0, 478, 112, 115, 208, 112, 175,
      412, 94, 148, 202, 259, 271, 295, 172, 436, 136, 0, 133, 157, 283, 127, 214, 97, 115, 91, 130,
      106, 325, 106, 127, 157, 106, 196, 316, 400, 121, 205, 235, 130, 247, 241, 157, 178, 178, 205,
      121, 205, 262, 220, 0, 0, 0, 190, 283, 508, 244, 0, 124, 292, 298, 283, 0, 0, 349, 0, 0, 0,
      163, 0,
    ],
    suya: [
      250, 154, 430, 265, 0, 0, 0, 0, 142, 271, 100, 154, 154, 0, 265, 511, 415, 121, 136, 268, 0,
      0, 0, 193, 0, 445, 0, 307, 238, 193, 409, 178, 226, 145, 148, 145, 112, 112, 73, 142, 109,
      136, 283, 301, 190, 121, 253, 322, 340, 181, 214, 160, 220, 343, 0, 184, 0, 0, 0, 0, 115, 247,
      121, 109, 214, 211, 265, 223, 0, 0, 0, 295, 151, 190, 409, 235, 559, 0, 589, 0, 0, 0, 0, 0,
      154, 178, 490, 169, 0, 175, 535, 496, 0, 0, 316, 232, 268, 172, 136, 568, 271, 0, 178, 0, 190,
      0, 0, 223, 139, 184, 328, 169, 226, 0, 301, 0, 169, 76, 97, 142, 172, 0, 0, 439, 133, 334,
      109, 304, 325, 226, 256, 244, 286, 220, 238, 133, 0, 0, 0, 0, 136, 214, 136, 148, 376, 133,
      160, 133, 124, 187, 142, 439, 160, 184, 307, 154, 190, 151, 421, 130, 142, 100, 115, 100, 211,
      199, 142, 280, 244, 0, 0, 0, 301, 94, 184, 124, 154, 166, 106, 127, 0, 244, 0, 0, 0, 0, 0,
      190, 175, 115, 457, 172, 109, 94, 142, 88, 202, 172, 127, 124, 256, 154, 118, 169, 331, 286,
      121, 334, 133, 469, 148, 139, 466, 397, 427, 184, 121, 271, 133, 172, 0, 0, 0, 0, 0, 0, 0,
      292, 538, 511, 490, 175, 0, 0, 0, 0, 0, 0, 0, 0,
    ],
  },
  regla: {
    siempre: [
      514, 595, 121, 124, 589, 0, 433, 0, 85, 112, 244, 268, 394, 85, 505, 112, 112, 445, 214, 172,
      337, 265, 0, 0, 0, 307, 0, 214, 0, 0, 0, 598, 0, 226, 412, 133, 76, 316, 76, 151, 220, 0, 505,
      598, 100, 121, 37, 0, 394, 118, 166, 493, 169, 538, 391, 364, 235, 0, 0, 115, 286, 112, 364,
      361, 154, 301, 202, 199, 412, 196, 340, 397, 232, 361, 250, 118, 292, 559, 550, 0, 0, 466,
      211, 175, 0, 265, 0, 0, 85, 493, 0, 214, 229, 0, 208, 250, 0, 0, 502, 0, 127, 91, 85, 223, 76,
      436, 259, 139, 403, 0, 256, 346, 598, 0, 0, 457, 103, 286, 82, 208, 592, 0, 0, 241, 124, 376,
      172, 0, 76, 142, 115, 79, 517, 469, 241, 0, 0, 0, 0, 115, 307, 190, 0, 0, 0, 580, 97, 0, 0,
      244, 0, 0, 496, 94, 0, 118, 262, 319, 172, 409, 109, 343, 91, 250, 118, 88, 70, 187, 0, 580,
      0, 421, 88, 235, 103, 262, 0, 298, 0, 316, 0, 0, 139, 115, 334, 145, 280, 0, 442, 313, 112,
      151, 103, 142, 112, 73, 511, 94, 349, 88, 85, 70, 0, 169, 0, 328, 100, 400, 193, 0, 145, 94,
      0, 397, 115, 244, 538, 313, 76, 271, 0, 175, 0, 271, 0, 226, 0, 208, 0, 307, 454, 0, 0, 0, 0,
      0, 0, 0, 0, 0,
    ],
    suya: [
      0, 0, 0, 295, 430, 217, 0, 0, 160, 226, 256, 205, 130, 0, 0, 0, 379, 178, 0, 0, 0, 0, 0, 0, 0,
      124, 484, 343, 358, 0, 0, 0, 0, 121, 250, 0, 127, 130, 82, 199, 193, 136, 394, 598, 0, 247, 0,
      0, 325, 0, 319, 0, 316, 292, 79, 0, 0, 0, 0, 0, 151, 0, 106, 274, 211, 313, 97, 145, 466, 478,
      415, 433, 0, 0, 310, 583, 0, 0, 0, 0, 0, 0, 0, 0, 271, 0, 0, 0, 0, 0, 334, 0, 514, 0, 265,
      199, 217, 0, 0, 448, 223, 0, 85, 478, 124, 550, 496, 0, 0, 0, 490, 0, 0, 0, 0, 0, 193, 115,
      109, 118, 0, 166, 280, 0, 493, 439, 172, 136, 103, 364, 139, 208, 0, 0, 229, 0, 0, 433, 175,
      151, 478, 0, 400, 0, 100, 0, 0, 0, 0, 529, 0, 0, 421, 0, 496, 0, 190, 313, 274, 382, 109, 496,
      106, 121, 133, 184, 208, 124, 520, 0, 0, 0, 115, 121, 181, 418, 148, 0, 430, 0, 0, 190, 559,
      0, 0, 235, 0, 0, 295, 187, 559, 442, 115, 97, 109, 343, 325, 268, 550, 235, 106, 349, 0, 286,
      532, 115, 109, 0, 250, 322, 130, 445, 232, 0, 0, 430, 0, 0, 598, 0, 0, 0, 0, 0, 295, 0, 0, 0,
      121, 133, 0, 334, 0, 0, 0, 0, 0, 0, 0, 0,
    ],
  },
  titulo: 'Entrenamos a una presa solo para escapar de la red.',
  texto:
    'A la presa de siempre la mueve la misma red que la persigue: de 240 partidas, la caza en 211. A la nueva, en 177. Otra se entrenó contra nuestra mejor regla escrita a mano, que baja de 173 a 132.',
  textoMovil:
    'La red cazaba 211 de 240; a esta presa, 177. Otra practicó contra nuestra mejor regla, que baja de 173 a 132. Toca una luz.',
  pie: 'Cada luz es una partida. En azul, cazada antes de dos minutos. Toca una y la verás.',
  pieMovil:
    'Cada luz es una partida. En azul, cazada antes de dos minutos. A la presa de siempre la mueve la misma red.',
  pregunta: '¿Y si una presa se entrena solo contra la red?',
  condiciones:
    'Las mismas 240 salidas que en la pantalla anterior: 60 mundos de 30 por 18 casillas, seis cazadoras y dos minutos. Solo cambia la presa. A la de siempre la mueve la misma red que la persigue, y esas cifras ya estaban medidas. De las nuevas, una practicó solo contra la red y otra, solo contra nuestra mejor regla escrita a mano. Para ellas, el criterio se escribió antes de medir y el examen se pasó una sola vez.',
  cabeza: [
    'Cazadas, de 240',
    'Presa de siempre',
    'Practicó contra la red',
    'Practicó contra la regla',
  ],
  tabla: [
    ['La red', '211', '177', '210'],
    ['La regla', '173', '157', '132'],
    ['La red, en un minuto', '174', '138', '176'],
    ['La regla, en un minuto', '112', '104', '80'],
  ],
  parrafos: [
    [
      'Qué dice',
      'Las dos presas aprendieron: la red caza a la suya en 34 partidas menos y la regla, en 41 menos. Cada una contra la presa que la estudió, la red sigue por delante: en 64 partidas solo caza la red y en 19, solo la regla. Contra una misma presa, depende de cuál: con la que practicó contra la regla gana la red, 210 a 132; con la que practicó contra la red, 177 a 157, por delante, pero empatan por la regla que habíamos escrito. Se repitió después con 480 salidas nuevas y salió lo mismo: 366 a 340. Allí la red cazó 403 a la de siempre. La que practicó contra la regla no se le escapa a la red más que la de siempre: 210 y 211. La que practicó contra la red quizá se le escape más a la regla, 157 en vez de 173, pero también puede ser azar.',
    ],
    [
      'Cómo practicaron',
      'Las dos empezaron siendo la presa de siempre y practicaron con la misma receta: tres millones de jugadas cada una, contando las de las cazadoras; tres de cada cuatro son de la presa. Son unas 10.000 partidas contra la red y unas 9.000 contra la regla, en mundos al azar. Las cazadoras no aprendían nada mientras tanto. En ocho de cada diez partidas pensaban la cuarta parte, para que diera tiempo a jugar más; en el resto, lo mismo que en el examen. Una tardó hora y media; la otra, diez minutos más. Fueron a la vez, en cuatro núcleos. En el examen, las presas imaginan 400 futuros por paso, como la de siempre.',
    ],
    [
      'Lo que se tiró',
      'Un primer intento de las dos se paró a los 20 minutos: no se escapaban más que la de siempre. Se cambió la forma de practicar, igual para las dos, y se empezó de nuevo.',
    ],
    [
      'Lo que no prueba',
      'No son presas perfectas: hay un solo entrenamiento de cada una y puede que con más práctica se escapen más. La de siempre se crio huyendo de esta misma red, no de la regla, así que la que practicó contra la red salía con ventaja. Tampoco sabemos si la red aprendería a cazar a la presa nueva: no ha vuelto a practicar.',
    ],
    [
      'Las partidas',
      'Las 960 están aquí enteras, tal como se jugaron en el examen: tocando una luz se ve la suya. El botón enseña, por orden, las 40 que la red cazaba con la presa de siempre y con la nueva ya no.',
    ],
  ],
  fuentes: [
    'Entrenar a un rival solo contra una red que no cambia, para buscarle el punto flaco: Gleave y otros, «Adversarial Policies: Attacking Deep Reinforcement Learning» (ICLR, 2020). Contra programas de go: Wang, Gleave y otros, «Adversarial Policies Beat Superhuman Go AIs» (ICML, 2023).',
  ],
};
