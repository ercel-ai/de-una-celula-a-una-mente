// Cuerpos de cualquier forma: cómo se reparten las patas, cómo se sortean y cómo se montan en el
// motor libre (libre.cpp). Es el mismo código en la página, en su obrero y en estas medidas.
//
// Con un centro, la red practicó con entre tres y seis patas iguales entre sí y todas del
// derecho. Con dos a cuatro centros, otra que siguió practicando, con hasta diez. Lo demás no lo
// ha visto nunca.
//
// Un cuerpo es un objeto con estos campos. Los ángulos, en radianes; los largos, en metros:
//   c     sus centros. De cada uno:
//           de    de qué centro cuelga; -1, el primero
//           dir   hacia dónde le queda, visto desde el que lo sujeta
//           R     su radio, antes de aplicar el tamaño del cuerpo
//   p     sus patas. De cada una:
//           c     en qué centro va
//           en    si cuelga de otra pata, de cuál; y cu, con qué ángulo
//           l     los largos de sus tres tramos, antes de aplicar su tamaño
//           e, f  su tamaño y su fuerza; 1, lo normal
//           rev   si va del revés
//           ang   en qué ángulo del centro está, y meta, en cuál debería estar
//           r     cuánto se aparta de su sitio, en partes del hueco que le toca
//   e     el tamaño de todo el cuerpo; 1, lo normal
//   a0    por qué ángulo se empiezan a repartir las patas, si hay un solo centro
//   lado  si todas van en un trozo de la vuelta, cuánto mide
//   cl    la clase de la que salió (ver CLASES)
//   ve    en el examen, qué centro ve la luz; -1, todos
//
// En las funciones que hablan con el motor, 'lote' es uno de sus mundos y 'criatura', cuál de las
// cuatro que lleva.
function CUERPOS() {
  const TAU = Math.PI * 2;
  const SEG = 3; // tramos de cada pata
  const MAXP = 12; // las patas que caben en el motor
  const MAXC = 6; // y los centros
  const ELEVACION = 0.42; // cuánto miran hacia arriba las patas al salir del centro, en radianes
  const LADO = 0.75; // lo que deja libre a cada lado un centro pegado a otro, en radianes
  const RADIO = 0.24; // de un centro, en metros
  const LARGOS = [0.3, 0.3, 0.28]; // de los tramos de una pata, en metros

  // un ángulo, entre -PI y PI; y entre 0 y TAU
  const vuelta = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const positivo = (a) => ((a % TAU) + TAU) % TAU;

  /** El cuerpo de siempre: un centro y patas iguales. */
  const normal = (nPatas = 5) => ({
    c: [{ de: -1, dir: 0, R: RADIO }],
    p: Array.from({ length: nPatas }, () => ({ c: 0, l: LARGOS.slice(), e: 1, f: 1 })),
    e: 1,
    a0: 0.3,
  });

  // ---------- dónde va cada pata ----------
  // Los trozos de un centro que dejan libres los otros. De cada uno, dónde empieza y cuánto mide
  function huecosLibres(cuerpo, centro, nPatas) {
    if (cuerpo.lado && cuerpo.c.length === 1) return [[cuerpo.a0, cuerpo.lado]];
    const ocupado = cuerpo.c.filter((otro) => otro.de === centro).map((otro) => otro.dir);
    const { de, dir } = cuerpo.c[centro];
    if (de >= 0) ocupado.push(dir + Math.PI);
    if (!ocupado.length) return [[cuerpo.a0 - Math.PI / nPatas, TAU]];
    const enOrden = ocupado.map(positivo).sort((a, b) => a - b);
    return enOrden
      .map((a, i) => [a + LADO, (enOrden[i + 1] ?? enOrden[0] + TAU) - a - 2 * LADO])
      .filter(([, ancho]) => ancho > 0.3);
  }

  // Reparte las patas entre esos huecos, cada una donde más sitio le quede. Devuelve los sitios:
  // de cada uno, su ángulo y el ancho que le toca
  function sitiosPara(nPatas, huecos) {
    const patasEn = huecos.map(() => 0);
    for (let i = 0; i < nPatas; i++) {
      let mejor = 0;
      huecos.forEach(([, ancho], h) => {
        if (ancho / (patasEn[h] + 1) > huecos[mejor][1] / (patasEn[mejor] + 1) + 1e-6) mejor = h;
      });
      patasEn[mejor]++;
    }
    const sitios = [];
    huecos.forEach(([empieza, ancho], h) => {
      for (let i = 0; i < patasEn[h]; i++)
        sitios.push([empieza + ((i + 0.5) * ancho) / patasEn[h], ancho / patasEn[h]]);
    });
    return sitios;
  }

  // Da un sitio a cada pata de un centro. Las que ya estaban, al que les queda más cerca, sin
  // cruzarse: así, al poner o quitar una, las demás solo se corren un poco
  function asigna(patas, sitios) {
    const pon = (pata, [angulo, ancho]) => {
      pata.meta = angulo + (pata.r || 0) * ancho;
    };
    const viejas = patas.filter((pata) => pata.ang != null);
    const nuevas = patas.filter((pata) => pata.ang == null);
    if (!viejas.length) {
      nuevas.forEach((pata, i) => pon(pata, sitios[i]));
      return;
    }
    viejas.sort((a, b) => positivo(a.ang) - positivo(b.ang));
    sitios.sort((a, b) => positivo(a[0]) - positivo(b[0]));
    // Se prueban todas las maneras de elegir tantos sitios como patas viejas (los bits que valen 1
    // en 'eleccion') y, con cada una, de cuál se empieza
    const cuantas = viejas.length;
    let menor = 1e9;
    let mejor = null;
    for (let eleccion = 0; eleccion < 1 << sitios.length; eleccion++) {
      const elegidos = [];
      for (let i = 0; i < sitios.length; i++) if ((eleccion >> i) & 1) elegidos.push(i);
      if (elegidos.length !== cuantas) continue;
      for (let primero = 0; primero < cuantas; primero++) {
        let corrido = 0; // lo que se mueven entre todas, al cuadrado
        for (let i = 0; i < cuantas && corrido < menor; i++) {
          const [angulo] = sitios[elegidos[(i + primero) % cuantas]];
          corrido += vuelta(angulo - viejas[i].ang) ** 2;
        }
        if (corrido < menor - 1e-9) {
          menor = corrido;
          mejor = { elegidos, primero };
        }
      }
    }
    const { elegidos, primero } = mejor;
    viejas.forEach((pata, i) => pon(pata, sitios[elegidos[(i + primero) % cuantas]]));
    const sobran = sitios.filter((_, i) => !elegidos.includes(i));
    nuevas.forEach((pata, i) => pon(pata, sobran[i]));
  }

  /** Apunta en 'meta' dónde va cada pata: se reparten por igual en los huecos de su centro. */
  function reparte(cuerpo) {
    cuerpo.c.forEach((_, centro) => {
      const suyas = cuerpo.p.filter((pata) => pata.en == null && pata.c === centro);
      if (!suyas.length) return;
      asigna(suyas, sitiosPara(suyas.length, huecosLibres(cuerpo, centro, suyas.length)));
    });
    return cuerpo;
  }
  /** Lleva cada pata a su sitio de golpe. */
  const ponAngulos = (cuerpo) => {
    for (const pata of cuerpo.p) pata.ang = pata.meta;
    return cuerpo;
  };

  // ---------- montarlo en el motor ----------
  /** Le dice al motor por dónde sale una pata y con qué giro. */
  function ancla(motor, lote, criatura, cuerpo, i) {
    const pata = cuerpo.p[i];
    const ladeo = pata.rev ? Math.PI : 0;
    if (pata.en != null) {
      // a mitad del primer tramo de la que la sujeta
      const sujeta = cuerpo.p[pata.en];
      const x = sujeta.l[0] * sujeta.e * 0.5;
      motor.ponPata(lote, criatura, i, x, 0, 0, pata.cu || 1.2, 0, ladeo);
      return;
    }
    const radio = cuerpo.c[pata.c].R * cuerpo.e;
    const x = 0.86 * radio * Math.cos(pata.ang);
    const y = 0.86 * radio * Math.sin(pata.ang);
    motor.ponPata(lote, criatura, i, x, y, 0.1 * radio, pata.ang, ELEVACION, ladeo);
  }
  /** A qué distancia va un centro del que lo sujeta, en metros. */
  const junto = (cuerpo, centro) =>
    (cuerpo.c[centro].R + cuerpo.c[cuerpo.c[centro].de].R) * cuerpo.e * 1.08;
  /** Le dice al motor las medidas de todas las piezas de una criatura. */
  function medidas(motor, lote, criatura, cuerpo) {
    cuerpo.c.forEach(({ R, dir }, centro) => {
      const lejos = centro ? junto(cuerpo, centro) : 0;
      const x = lejos * Math.cos(dir);
      const y = lejos * Math.sin(dir);
      motor.ponCentro(lote, criatura, centro, R * cuerpo.e, x, y, cuerpo.e);
    });
    cuerpo.p.forEach(({ l, e, f }, i) => {
      motor.mide(lote, criatura, i, l[0] * e, l[1] * e, l[2] * e, e, f);
      ancla(motor, lote, criatura, cuerpo, i);
    });
    motor.pesa(lote, criatura);
  }
  /**
   * Vacía un lote del motor y pone en él las piezas de un cuerpo, sin medidas: primero los
   * centros y luego las patas. Devuelve el árbol: n, cuántas piezas; np, cuántas patas; nc,
   * cuántos centros; cen y cad, qué pieza es cada centro y la primera de cada pata; y de cada
   * pieza, pad, de cuál cuelga (-1, ninguna); pata, de qué pata es (-1, de ninguna); y niv, cuál de
   * sus tres tramos (1, 2 o 3; 0, un centro).
   */
  function arbol(motor, lote, cuerpo, semilla) {
    motor.vacia(lote, semilla | 0);
    const a = {
      n: 0,
      np: cuerpo.p.length,
      nc: cuerpo.c.length,
      cen: [],
      cad: [],
      pad: [],
      niv: [],
      pata: [],
    };
    cuerpo.c.forEach(({ de }) => {
      const pieza = motor.centro(lote, de < 0 ? 0 : a.cen[de]);
      a.cen.push(pieza);
      a.pad[pieza] = de < 0 ? -1 : a.cen[de];
      a.niv[pieza] = 0;
      a.pata[pieza] = -1;
    });
    cuerpo.p.forEach((pata, i) => {
      const sujeta = pata.en != null ? a.cad[pata.en] : a.cen[pata.c];
      const cadera = motor.pata(lote, sujeta);
      a.cad.push(cadera);
      for (let tramo = 0; tramo < SEG; tramo++) {
        a.pad[cadera + tramo] = tramo ? cadera + tramo - 1 : sujeta;
        a.niv[cadera + tramo] = tramo + 1;
        a.pata[cadera + tramo] = i;
      }
    });
    a.n = cuerpo.c.length + SEG * cuerpo.p.length;
    return a;
  }

  // ---------- sorteos ----------
  // Clases de cuerpo. n: patas; c: centros; dist: cada pata de un tamaño; rev: cuántas del
  // revés; en: cuántas cuelgan de otra; lado: todas en ese trozo de vuelta; fila: los centros, en
  // línea recta
  const CLASES = {
    cinco: { n: 5 },
    seis: { n: 6 },
    ocho: { n: 8 },
    diez: { n: 10 },
    doce: { n: 12 },
    distintas: { n: 5, dist: 1 },
    reves: { n: 5, rev: 1 },
    dosreves: { n: 6, rev: 2 },
    colgada: { n: 5, en: 1 },
    lado: { n: 5, lado: Math.PI },
    dos: { c: 2, n: 8 },
    tres: { c: 3, n: 9 },
    ciempies: { c: 4, n: 8, fila: 1 },
    largo: { c: 6, n: 12, fila: 1 },
  };
  /** Una fuente de números al azar entre 0 y 1: con la misma semilla, siempre los mismos. */
  const azar = (semilla) => () => {
    semilla = (semilla + 0x6d2b79f5) | 0;
    let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  /** Si una clase es de las que la red practicó. */
  const practicado = (clase) =>
    clase.c === 1 && clase.n <= 6 && !clase.dist && !clase.rev && !clase.en;

  // De uno a cuatro centros y de cuatro a doce patas. Lo que ya conocía no vale para el examen: se
  // vuelve a sortear
  function claseAlAzar(sortea1) {
    let clase;
    do {
      const c = 1 + Math.floor(sortea1() * 4);
      const n = Math.max(4, Math.min(12, c * 2 + Math.floor(sortea1() * (c === 1 ? 9 : 6))));
      const conMas = sortea1() > 0.7;
      clase = {
        c,
        n: c === 1 && n < 7 && conMas ? n + 4 : n,
        fila: sortea1() < 0.4,
        dist: sortea1() < 0.4,
        rev: sortea1() < 0.2 ? 1 : 0,
        en: sortea1() < 0.12 ? 1 : 0,
      };
    } while (practicado(clase));
    return clase;
  }

  // Hacia dónde sale un centro del que lo sujeta: de 24 intentos, el que más lejos quede de los
  // que ya hay, o el primero que quede lo bastante lejos
  function direccionLibre(cuerpo, centro, sortea1) {
    const { de } = cuerpo.c[centro];
    let mejor = 0;
    let masLejos = -1;
    for (let intento = 0; intento < 24; intento++) {
      const a = sortea1() * TAU;
      let hueco = 9; // hasta el más cercano, en radianes
      cuerpo.c.forEach((otro, i) => {
        if (i && i < centro && otro.de === de)
          hueco = Math.min(hueco, Math.abs(vuelta(otro.dir - a)));
        if (i === de && otro.de >= 0)
          hueco = Math.min(hueco, Math.abs(vuelta(otro.dir + Math.PI - a)));
      });
      if (hueco > masLejos) {
        masLejos = hueco;
        mejor = a;
      }
      if (hueco > 1.9) break;
    }
    return mejor;
  }

  /**
   * Un cuerpo sin medidas de una clase: 'azar', el nombre de una de CLASES o un objeto como los
   * suyos. sortea1 es una fuente de azar().
   */
  function forma(que, sortea1) {
    const cl = que === 'azar' ? claseAlAzar(sortea1) : { ...(CLASES[que] || que) };
    cl.c = cl.c || 1;
    const cuerpo = { c: [{ de: -1, dir: 0 }], p: [], cl };
    // los tres primeros centros van seguidos; los demás, si no es una fila, cuelgan de cualquiera
    for (let i = 1; i < cl.c; i++)
      cuerpo.c.push({ de: cl.fila || i < 3 ? i - 1 : Math.floor(sortea1() * i), dir: 0 });
    const enFila = sortea1() * TAU;
    for (let i = 1; i < cl.c; i++)
      cuerpo.c[i].dir = cl.fila ? enFila : direccionLibre(cuerpo, i, sortea1);

    const cuelgan = cl.en || 0;
    const alReves = cl.rev || 0;
    for (let i = 0; i < cl.n - cuelgan; i++) cuerpo.p.push({ c: i % cl.c });
    for (let i = 0; i < cuelgan; i++)
      cuerpo.p.push({ c: 0, en: i, cu: sortea1() < 0.5 ? 1.2 : -1.2 });
    for (let i = 0; i < alReves; i++) cuerpo.p[Math.floor((i * cl.n) / alReves)].rev = true;
    cuerpo.a0 = sortea1() * TAU;
    if (cl.lado) cuerpo.lado = cl.lado;
    return cuerpo;
  }

  /** Una copia de ese cuerpo, con medidas sorteadas y las patas en su sitio. */
  function sortea(sinMedidas, sortea1) {
    const largos = () => LARGOS.map((largo) => largo * (0.82 + 0.38 * sortea1()));
    const cuerpo = {
      ...sinMedidas,
      c: sinMedidas.c.map((centro) => ({ ...centro, R: RADIO * (0.88 + 0.24 * sortea1()) })),
      p: sinMedidas.p.map((pata) => ({ ...pata })),
    };
    cuerpo.e = 0.85 + 0.3 * sortea1();
    const fuerza = 0.85 + 0.35 * sortea1();
    const comunes = largos();
    for (const pata of cuerpo.p) {
      pata.e = cuerpo.e;
      pata.f = fuerza;
      pata.l = comunes;
      pata.r = (sortea1() - 0.5) * 0.5;
      if (cuerpo.cl.dist) {
        pata.e = cuerpo.e * (0.7 + 0.6 * sortea1());
        pata.l = largos();
      }
    }
    return ponAngulos(reparte(cuerpo));
  }

  // ---------- dibujo ----------
  // Un cuerpo visto desde arriba. Devuelve un punto [x, y] por pieza, en metros: los centros y
  // luego los tres tramos de cada pata
  function puntosDesdeArriba(cuerpo) {
    const centros = [];
    cuerpo.c.forEach(({ de, dir }, i) => {
      const lejos = i ? junto(cuerpo, i) : 0;
      const [x, y] = i ? centros[de] : [0, 0];
      centros.push([x + lejos * Math.cos(dir), y + lejos * Math.sin(dir)]);
    });
    const salidas = []; // de cada pata, por dónde sale y hacia dónde: x, y, ángulo
    const salida = (i) => {
      if (salidas[i]) return salidas[i];
      const pata = cuerpo.p[i];
      let x, y, angulo;
      if (pata.en != null) {
        const sujeta = cuerpo.p[pata.en];
        const [x0, y0, a0] = salida(pata.en);
        const lejos = sujeta.l[0] * sujeta.e * 0.45;
        x = x0 + lejos * Math.cos(a0);
        y = y0 + lejos * Math.sin(a0);
        angulo = a0 + (pata.cu || 1.2);
      } else {
        const radio = cuerpo.c[pata.c].R * cuerpo.e * 0.86;
        angulo = pata.ang;
        x = centros[pata.c][0] + radio * Math.cos(angulo);
        y = centros[pata.c][1] + radio * Math.sin(angulo);
      }
      return (salidas[i] = [x, y, angulo]);
    };
    const puntos = [...centros];
    const VISTO = [0.9, 0.75, 0.45]; // lo que se ve de cada tramo desde arriba: van inclinados
    cuerpo.p.forEach((pata, i) => {
      const [x, y, angulo] = salida(i);
      let andado = 0;
      pata.l.forEach((l, tramo) => {
        const largo = l * pata.e * VISTO[tramo];
        const lejos = andado + largo * 0.55;
        puntos.push([x + lejos * Math.cos(angulo), y + lejos * Math.sin(angulo)]);
        andado += largo;
      });
    });
    return puntos;
  }
  /**
   * El dibujo de un cuerpo en pocas letras: cuántos centros y, de dos en dos letras (base 36, en
   * centímetros y con el 0 en 648), por dónde va cada pieza.
   */
  function silueta(cuerpo) {
    const puntos = puntosDesdeArriba(cuerpo);
    const medio = [0, 1].map((x) => puntos.reduce((s, punto) => s + punto[x], 0) / puntos.length);
    const dosLetras = (metros) =>
      Math.max(0, Math.min(1295, Math.round(metros * 100) + 648))
        .toString(36)
        .padStart(2, '0');
    const letras = puntos.map(([x, y]) => dosLetras(x - medio[0]) + dosLetras(y - medio[1]));
    return cuerpo.c.length + letras.join('');
  }

  // ---------- examen ----------
  /**
   * Hace andar a cuatro cuerpos de una clase, con las mismas piezas y medidas distintas: seis
   * segundos para arrancar y diez en los que se mide cuánto avanzan hacia donde se les pide, a un
   * metro por segundo. Devuelve de cada uno: v, sus m/s; pie, en qué parte de los instantes está
   * de pie; d, el cuerpo.
   *
   * Opciones. azar: cuánto se suma a los gestos; nervio: 0 corta los mensajes; mano: la mueve la
   * fórmula en vez de la red, y con qué modo; uno: la luz la ve un solo centro, sorteado; otra:
   * qué red mueve a los de varios centros; t: cuántas decisiones se miden, a 30 por segundo;
   * alto: a qué altura tiene que ir el primer centro para estar de pie, en metros. Si no se dice,
   * a 20 centímetros por el tamaño del cuerpo.
   */
  function examina(motor, clase, semilla, opciones = {}) {
    const LOTE = 1;
    const CRIATURAS = [0, 1, 2, 3];
    const POR_SEGUNDO = 30;
    const POR_PIEZA = 8; // lo que da el motor de cada una: x, y, z, orientación (4) y unión
    // quién ve la luz se sortea aparte, para que los cuerpos sean los mismos con uno que con todos
    const sorteaQuien = azar(semilla ^ 0x2f6b1c5d);
    sorteaQuien();
    const sortea1 = azar(semilla);
    const sinMedidas = forma(clase, sortea1);
    const { nc, np } = arbol(motor, LOTE, sinMedidas, semilla);

    motor.ponRuido(LOTE, opciones.azar || 0);
    motor.ponNervio(opciones.nervio ?? 1);
    motor.ponMano(LOTE, opciones.mano || 0);
    motor.ponEdad(LOTE, opciones.otra && nc > 1 ? opciones.otra : 0);
    const examinados = CRIATURAS.map((criatura) => {
      const cuerpo = sortea(sinMedidas, sortea1);
      cuerpo.ve = opciones.uno ? Math.floor(sorteaQuien() * nc) : -1;
      motor.ponVe(LOTE, criatura, cuerpo.ve);
      medidas(motor, LOTE, criatura, cuerpo);
      motor.mundo(LOTE, criatura, 0.5 + 0.7 * sortea1(), 9.81);
      motor.coloca(LOTE, criatura, 0, 0, 0.62 * cuerpo.e, 0, 0);
      motor.olvida(LOTE, criatura);
      for (let parte = 0; parte <= np; parte++) motor.meta(LOTE, criatura, parte, 1, 0, 1);
      return cuerpo;
    });

    // dónde empieza, en lo que da el motor, el primer centro de cada una
    const porCriatura = motor.piezas() * POR_PIEZA;
    const sale = new Float32Array(
      motor.memory.buffer,
      motor.salida(),
      (LOTE + 1) * 4 * porCriatura,
    );
    const centro = CRIATURAS.map((criatura) => (LOTE * 4 + criatura) * porCriatura);
    const estaDePie = (criatura) => {
      const q = centro[criatura];
      const haciaArriba = 1 - 2 * (sale[q + 3] ** 2 + sale[q + 4] ** 2); // 1, la espalda arriba
      return sale[q + 2] >= (opciones.alto ?? 0.2 * examinados[criatura].e) && haciaArriba >= 0.3;
    };

    for (let t = 0; t < 6 * POR_SEGUNDO; t++) motor.tic(LOTE, LOTE + 1);
    const salia = CRIATURAS.map((criatura) => sale[centro[criatura]]);
    const dePie = [0, 0, 0, 0];
    const decisiones = opciones.t || 10 * POR_SEGUNDO;
    for (let t = 0; t < decisiones; t++) {
      motor.tic(LOTE, LOTE + 1);
      for (const criatura of CRIATURAS) dePie[criatura] += estaDePie(criatura);
    }
    return CRIATURAS.map((criatura) => ({
      v: (sale[centro[criatura]] - salia[criatura]) / (decisiones / POR_SEGUNDO),
      pie: dePie[criatura] / decisiones,
      d: examinados[criatura],
    }));
  }

  return {
    silueta,
    practicado,
    TAU,
    MAXP,
    MAXC,
    CLASES,
    LARGOS,
    normal,
    reparte,
    ponAngulos,
    ancla,
    medidas,
    arbol,
    forma,
    sortea,
    azar,
    examina,
    vuelta,
    junto,
  };
}
