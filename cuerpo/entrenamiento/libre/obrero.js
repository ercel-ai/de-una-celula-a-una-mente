// El obrero: lleva la física y las redes en segundo plano, treinta decisiones por segundo. En la
// página se crea desde un Blob; fuera de ella lo lanza obr.mjs. Se le mandan las órdenes de
// 'ordenes', y contesta con un cuadro por decisión.
//
// Cada obrero tiene lotes de cuatro criaturas de la manada, en el motor de la manada
// (../web.cpp). El primero lleva además a la protagonista («ella»), en su propio motor
// (libre.cpp): el mismo código, pero admite cuerpos de cualquier forma. Cómo son y cómo se
// montan está en cuerpos.js.
//
// Distancias en metros, tiempos en segundos y ángulos en radianes. Una criatura de la manada se
// nombra por su número, m; su lote es m >> 2, y su sitio en el lote, k = m & 3.
function OBRERO() {
  const cuerpos = CUERPOS();
  const { TAU, MAXP, vuelta } = cuerpos;
  const SEG = 3; // tramos de cada pata
  const DT = 1 / 30; // segundos entre dos decisiones
  const PIEZAS_MANADA = 19; // las que guarda el motor de la manada para cada criatura
  const MAX_PIEZAS = cuerpos.MAXC + SEG * MAXP; // las que puede tener ella
  const POR_PIEZA = 8; // lo que dan los motores de cada una: x, y, z, orientación (4) y unión
  const POR_MENTE = 28; // y de cada pieza de ella: 24 de memoria, cambio, dos apoyos y esfuerzo
  const POR_CRIATURA = PIEZAS_MANADA * POR_PIEZA;
  const CASILLAS_SUELO = 128; // por lado
  const LADO_SUELO = 24; // cada cuántos metros se repite el suelo
  const ROCE = 0.9;
  const ROCE_HIELO = 0.16;

  // Lo que manda la página al crearlo.
  //   prota             si lleva a la protagonista
  //   numero, obreros   qué obrero es y cuántos hay
  //   manada            cuántas criaturas lleva
  //   semilla           de sus sorteos
  //   area              cuánto suelo le toca a cada una al nacer: metros cuadrados, partidos por pi
  //   radio             a qué distancia de ella se quedan atrás, y reaparecen por delante
  //   claro             el hueco que le dejan
  //   caidas            qué parte nace volcada
  //   vista             desde qué ángulo mira la cámara
  //   cx, cy            dónde está ella, si la lleva otro obrero
  //   vmax              su velocidad máxima
  //   bulto             cuánto más grande que de costumbre es ella
  //   base, otra        con la edad 'base', los cuerpos de varios centros usan la red 'otra'
  // Y para las patas sueltas de ella:
  //   tregua            cuántos segundos tardan en poder unirse
  //   iman              desde qué distancia se unen
  //   vuelve            a los cuántos segundos va ella a su encuentro
  //   espera            a qué distancia se para a esperarlas
  //   tiron             cuánto hay que estirar una para arrancarla, pasados los primeros 22 cm
  let cfg;

  // ---------- los motores y su memoria ----------
  let motorManada, piezasManada, alturas;
  let motorElla = null;
  let piezasElla = null;
  let menteElla, dedos, alturasElla;

  // ---------- el tiempo ----------
  let reloj = 0;
  let decisiones = 0;
  let enMarcha = false;
  let previsto = 0; // cuándo toca la siguiente decisión, en milisegundos
  let temporizador = 0;
  let retraso = 0; // cuántas veces no ha dado tiempo; cuando sí da, va bajando
  let gasto = 0; // milisegundos que cuesta una decisión, de media

  // ---------- los mandos ----------
  let edad = 0; // con qué red de las que hay se piensa
  let guiadas = []; // de cada edad, si a todas las piezas se les dice hacia dónde ir
  let ruido = 0; // azar en los gestos
  let nervio = 1; // 0: los mensajes, cortados
  let luz = [2, 0]; // hacia dónde va todo el mundo
  let ojo = null; // dónde está la cámara, y a qué distancia mira
  let distanciaOjo = 9;
  let hielo = 0;
  let gravedad = 9.81;
  let cables = 1; // -1: los de las rodillas, cruzados
  let quietas = false; // la manada, sin ir a ningún sitio
  // Con ayuda, a la que se atasca se la empuja y el imán alcanza más pasados nueve segundos. Sin
  // ella, como en el examen, nada de eso
  let ayuda = true;

  // ---------- la protagonista ----------
  const nPatasElla = () => ella.arbol.np;
  const ella = {
    cuerpo: cuerpos.ponAngulos(cuerpos.reparte(cuerpos.normal(5))),
    arbol: null, // de cuerpos.arbol(), más el largo y el radio de cada pieza
    version: 0, // cambia cada vez que se vuelve a montar
    numero: 0, // cambia cada vez que nace o que se le pide otro cuerpo
    ve: 0, // qué centro ve la luz
    sueltaDesde: new Float64Array(MAXP).fill(-1), // de cada pata, cuándo se soltó; -1, unida
    masLejos: new Float64Array(MAXP), // de cada pata suelta, lo más que se ha alejado de su destino
    cupo: [], // cuántas patas le tocan a cada centro
    tregua: 0, // en vez de cfg.tregua, cuando se ha desmontado entera
    piezaCogida: -1, // por el dedo
    // b, la pieza que coge; l, por dónde; t, a dónde la lleva; t0, dónde la cogió; tira, cuánto
    // ha estirado: con 1, se arranca
    dedo: null,
    auto: true, // si nadie la guía
    quieta: false,
    velocidad: 0, // la que se le pide
    pos: [0, 0, 0], // la del primer centro
  };

  // ---------- la manada ----------
  let lotes = 0;
  let lotesActivos = 0; // si el aparato no da más de sí, se mueven menos
  let nManada = 0;
  // de cada una: dónde está, qué velocidad se le pide, su tamaño y por dónde va su vaivén
  let manadaX, manadaY, manadaVel, manadaTam, manadaFase;
  let formas; // y sus medidas, para dibujarla: ver naceEnLaManada()
  let salto; // 1 en las que acaban de reaparecer en otro sitio
  let otros = new Float32Array(0); // las de los demás obreros: x, y, tamaño de cada una

  // Lo que ha pasado desde el último cuadro. De cada cosa: q, qué; pata, cuál, o b, qué pieza; p,
  // dónde; n, hacia dónde; y f, con cuánta fuerza
  let avisos = [];
  const libres = []; // memoria que la página ya ha devuelto

  let estadoAzar = 12345;
  const azar = () => {
    estadoAzar = (estadoAzar + 0x6d2b79f5) | 0;
    let t = Math.imul(estadoAzar ^ (estadoAzar >>> 15), 1 | estadoAzar);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // ---------- dónde está cada pieza ----------
  // dónde empieza una criatura de la manada en piezasManada: lo primero es su centro
  const sitioManada = (lote, k) => (lote * 4 + k) * PIEZAS_MANADA * POR_PIEZA;
  // y de ella: posición de una pieza, y de uno de sus extremos (-1, el de dentro; 1, el de fuera)
  const posElla = (pieza) => {
    const q = pieza * POR_PIEZA;
    return [piezasElla[q], piezasElla[q + 1], piezasElla[q + 2]];
  };
  const extremo = (pieza, lado) => {
    const q = pieza * POR_PIEZA;
    const [x, y, z, w] = piezasElla.subarray(q + 3, q + 7);
    const medio = (ella.arbol.largo[pieza] / 2) * lado;
    return [
      piezasElla[q] + (1 - 2 * (y * y + z * z)) * medio,
      piezasElla[q + 1] + 2 * (x * y + w * z) * medio,
      piezasElla[q + 2] + 2 * (x * z - w * y) * medio,
    ];
  };
  // a qué pata pertenece una de sus piezas; -1, a ninguna
  const pataDe = (pieza) => (pieza > 0 ? ella.arbol.pata[pieza] : -1);
  const tieneSueltas = () => ella.sueltaDesde.some((desde) => desde >= 0);
  const laTieneElDedo = (pata) => ella.piezaCogida >= 0 && pataDe(ella.piezaCogida) === pata;

  // su centro más cercano a un punto
  const centroCercano = (x, y) => {
    let mejor = 0;
    let menor = 1e9;
    for (const centro of ella.arbol.cen) {
      const [cx, cy] = posElla(centro);
      const distancia = Math.hypot(cx - x, cy - y);
      if (distancia < menor) {
        menor = distancia;
        mejor = centro;
      }
    }
    return mejor;
  };
  // y el más cercano al que todavía le faltan patas: a ese va la que anda suelta
  const destino = (x, y) => {
    const { arbol, cuerpo, cupo, sueltaDesde } = ella;
    const tiene = arbol.cen.map(() => 0);
    cuerpo.p.forEach((pata, i) => {
      if (sueltaDesde[i] < 0) tiene[pata.c]++;
    });
    let mejor = -1;
    let menor = 1e9;
    arbol.cen.forEach((centro, i) => {
      const [cx, cy] = posElla(centro);
      const distancia = Math.hypot(cx - x, cy - y);
      if (tiene[i] < (cupo[i] || 0) && distancia < menor) {
        menor = distancia;
        mejor = centro;
      }
    });
    return mejor < 0 ? centroCercano(x, y) : mejor;
  };
  // El cupo de cada centro son las patas que tenía al montarla
  const apuntaCupo = () => {
    const { cuerpo } = ella;
    ella.cupo = cuerpo.c.map((_, centro) => cuerpo.p.filter((pata) => pata.c === centro).length);
  };
  // el medio de sus centros
  const medioElla = () => {
    const { cen } = ella.arbol;
    let x = 0;
    let y = 0;
    for (const centro of cen) {
      const [cx, cy] = posElla(centro);
      x += cx / cen.length;
      y += cy / cen.length;
    }
    return [x, y];
  };

  // ---------- el suelo ----------
  let sueloPedido = 'liso';
  let versionSuelo = 0; // cambia cada vez que cambian las alturas
  let versionEnElla = -1; // la que tiene el motor de ella, y la que tiene la página
  let versionEnviada = -1;
  // mientras cambia: cómo era, cómo va a ser y por dónde va, de 0 a 1
  let alturasAntes = null;
  let alturasLuego = null;
  let cambioSuelo = 0;
  const SUELOS = {
    liso: () => 0,
    colinas: (x, y) =>
      0.55 * Math.sin((x * TAU) / 12 + 0.6) * Math.sin((y * TAU) / 12) +
      0.22 * Math.sin((x * TAU) / 6 + 2) * Math.sin((y * TAU) / 8 + 1) +
      0.1 * Math.sin((x * TAU) / 3 + 1) * Math.sin((y * TAU) / 3),
    escalones: (x, y) => {
      const altura =
        0.62 * Math.sin((x * TAU) / 12 + 0.6) * Math.sin((y * TAU) / 12) +
        0.25 * Math.sin((x * TAU) / 8 + 2) * Math.sin((y * TAU) / 6 + 1);
      return Math.round(altura / 0.11) * 0.11;
    },
  };
  const pintaSuelo = (alturaEn) => {
    const pintadas = new Float32Array(CASILLAS_SUELO * CASILLAS_SUELO);
    for (let j = 0; j < CASILLAS_SUELO; j++)
      for (let i = 0; i < CASILLAS_SUELO; i++) {
        const x = (i * LADO_SUELO) / CASILLAS_SUELO;
        const y = (j * LADO_SUELO) / CASILLAS_SUELO;
        pintadas[j * CASILLAS_SUELO + i] = alturaEn(x, y);
      }
    return pintadas;
  };
  function ponSuelo(cual) {
    if (cual === sueloPedido) return;
    alturasAntes = alturas.slice();
    alturasLuego = pintaSuelo(SUELOS[cual]);
    sueloPedido = cual;
    cambioSuelo = 1e-4;
  }
  // Tarda 1,6 segundos en pasar de uno a otro
  function mueveSuelo() {
    if (!alturasLuego) return;
    cambioSuelo = Math.min(1, cambioSuelo + DT / 1.6);
    const mezcla = cambioSuelo * cambioSuelo * (3 - 2 * cambioSuelo);
    for (let i = 0; i < alturas.length; i++)
      alturas[i] = alturasAntes[i] + (alturasLuego[i] - alturasAntes[i]) * mezcla;
    versionSuelo++;
    if (cambioSuelo >= 1) alturasLuego = null;
  }
  function ponMundoElla() {
    for (let k = 0; k < 4; k++) motorElla.mundo(0, k, hielo ? ROCE_HIELO : ROCE, gravedad);
  }

  // ---------- las redes ----------
  // Si es de varios centros, la luz la ve uno solo (ella.ve) y manda la red que practicó así. A
  // los demás el rumbo les llega por los mensajes
  const mandaLaOtra = () => !!cfg.otra && edad === cfg.base && ella.arbol.nc > 1;
  // En la primera parte del entrenamiento a todas las piezas se les decía hacia dónde ir y no se
  // hablaban; en la segunda solo lo sabe el centro
  function ponMandos() {
    const guiada = guiadas[edad];
    motorManada.ponRumbo(guiada ? 1 : 0);
    motorManada.ponNervio(0, guiada ? 0 : nervio);
    for (let lote = 0; lote < lotes; lote++) {
      motorManada.ponEdad(lote, edad);
      motorManada.ponRuido(lote, ruido);
    }
    if (motorElla) {
      motorElla.ponRumbo(guiada ? 1 : 0);
      motorElla.ponNervio(guiada ? 0 : nervio);
      motorElla.ponEdad(0, mandaLaOtra() ? cfg.otra : edad);
      motorElla.ponRuido(0, ruido);
      for (let k = 0; k < 4; k++) motorElla.ponVe(0, k, mandaLaOtra() ? ella.ve : -1);
    }
  }

  // ---------- montarla ----------
  // Pone en el motor las piezas de ella. Su lote tiene cuatro criaturas, pero solo se ve la
  // primera: las otras se dejan lejos
  function monta() {
    const { cuerpo } = ella;
    const arbol = cuerpos.arbol(motorElla, 0, cuerpo, cfg.semilla);
    ella.arbol = arbol;
    ella.version++;
    for (let k = 0; k < 4; k++) cuerpos.medidas(motorElla, 0, k, cuerpo);
    motorElla.ponVistas(0, 1);
    cuentasElla = cuentasDeUnCuerpo(arbol);
    arbol.largo = [];
    arbol.radio = [];
    for (let b = 0; b < arbol.n; b++) {
      arbol.largo.push(2 * motorElla.medio(0, 0, b));
      const radioCentro = () => cuerpo.c[arbol.cen.indexOf(b)].R * cuerpo.e;
      arbol.radio.push(arbol.niv[b] ? motorElla.grueso(0, 0, b) : radioCentro());
    }
    ponMundoElla();
    if (cables < 0) motorElla.rodillas(-1);
    for (let k = 1; k < 4; k++) motorElla.coloca(0, k, 400, 400 + k * 9, 0.6, 0, 0);
  }
  // Recién nacida: entera y quieta, donde estuviera
  function nace() {
    ella.numero++;
    ella.tregua = 0;
    ella.dedo = null;
    ella.piezaCogida = -1;
    ella.masLejos.fill(0);
    ella.sueltaDesde.fill(-1);
    monta();
    apuntaCupo();
    ponMandos();
    const [x, y] = ella.pos;
    motorElla.coloca(0, 0, x, y, motorElla.altura(x, y) + 0.62, 0, 0);
    motorElla.olvida(0, 0);
  }

  // Cambia de cuerpo sin dejar de andar: las piezas que ya tenía siguen como iban y las nuevas
  // brotan en su sitio. haz(cuerpo) cambia el cuerpo, o devuelve otro. Mientras tanto, cada centro
  // y cada pata llevan apuntado en 'antes' qué pieza eran; los que no lo llevan son nuevos
  function cambia(haz) {
    const viejo = ella.arbol;
    let { cuerpo } = ella;
    cuerpo.c.forEach((centro, i) => (centro.antes = viejo.cen[i]));
    cuerpo.p.forEach((pata, i) => {
      pata.antes = viejo.cad[i];
      pata.sueltaDesde = ella.sueltaDesde[i];
      pata.masLejos = ella.masLejos[i];
    });
    cuerpo = haz(cuerpo) || cuerpo;
    ella.cuerpo = cuerpo;
    cuerpos.reparte(cuerpo);
    for (const pata of cuerpo.p) if (pata.ang == null) pata.ang = pata.meta;

    motorElla.guarda();
    const piezasAntes = piezasElla.slice();
    monta();
    motorElla.ambiente();
    ella.ve = Math.min(ella.ve, ella.arbol.nc - 1);
    ponMandos();
    const nuevo = ella.arbol;
    cuerpo.c.forEach((centro, i) => {
      if (centro.antes != null) motorElla.trae(nuevo.cen[i], centro.antes);
      else {
        motorElla.brotaCentro(i);
        avisos.push({ q: 'brota', b: nuevo.cen[i] });
      }
    });
    ella.sueltaDesde.fill(-1);
    ella.masLejos.fill(0);
    cuerpo.p.forEach((pata, i) => {
      if (pata.antes != null) {
        for (let s = 0; s < SEG; s++) motorElla.trae(nuevo.cad[i] + s, pata.antes + s);
        ella.sueltaDesde[i] = pata.sueltaDesde;
        ella.masLejos[i] = pata.masLejos;
      } else {
        motorElla.brota(i, 0, 0);
        avisos.push({ q: 'brota', b: nuevo.cad[i], pata: i });
      }
    });
    ella.dedo = null;
    ella.piezaCogida = -1;
    apoyaba.fill(0);
    if (!tieneSueltas()) ella.tregua = 0;

    // Lo que se sabe de cada pieza va por su número, y los números han cambiado: hasta el
    // siguiente paso, cada una donde estaba y las nuevas donde brotan
    const comoEstaba = (pieza, antes) => {
      const q = antes * POR_PIEZA;
      piezasElla.set(piezasAntes.subarray(q, q + POR_PIEZA), pieza * POR_PIEZA);
    };
    const comoSuPadre = (pieza, padre) => {
      const q = padre * POR_PIEZA;
      piezasElla.set(piezasElla.slice(q, q + POR_PIEZA), pieza * POR_PIEZA);
    };
    cuerpo.c.forEach((centro, i) => {
      if (centro.antes != null) comoEstaba(nuevo.cen[i], centro.antes);
      else comoSuPadre(nuevo.cen[i], nuevo.cen[centro.de]);
    });
    cuerpo.p.forEach((pata, i) => {
      for (let s = 0; s < SEG; s++) {
        const pieza = nuevo.cad[i] + s;
        if (pata.antes != null) comoEstaba(pieza, pata.antes + s);
        else comoSuPadre(pieza, nuevo.pad[nuevo.cad[i]]);
      }
    });
  }

  // Las patas que han cambiado de sitio resbalan por el centro hasta el suyo mientras anda
  function acomoda() {
    const { cuerpo } = ella;
    cuerpo.p.forEach((pata, i) => {
      if (pata.en != null || pata.meta == null) return;
      const falta = vuelta(pata.meta - pata.ang);
      if (Math.abs(falta) < 1e-4) return;
      pata.ang += Math.abs(falta) < 0.05 ? falta : Math.sign(falta) * 0.05;
      cuerpos.ancla(motorElla, 0, 0, cuerpo, i);
      motorElla.pesa(0, 0);
    });
  }

  // ---------- la manada: nacer ----------
  // El sitio de la criatura m: anillos crecientes en torno a ella, repartidos entre los obreros.
  // Devuelve x, y
  function sitioParaNacer(m) {
    const n = m * cfg.obreros + cfg.numero;
    const radio = Math.sqrt(5.5 + (n + 0.5) * cfg.area);
    let angulo = n * 2.399963 + azar() * 0.5;
    if (radio < 9) {
      // ni delante ni justo detrás de ella, vista desde la cámara
      const vista = cfg.vista || 0;
      const desvio = Math.atan2(Math.sin(angulo - vista), Math.cos(angulo - vista));
      const lado = desvio < 0 ? -1 : 1;
      const ancho = Math.abs(desvio) < 1.57 ? 1.9 : 1.6 + 0.35 * radio;
      const margen = Math.asin(Math.min(0.97, ancho / radio)) * (1 + 0.3 * azar());
      if (Math.abs(desvio) < margen) angulo = vista + lado * margen;
      else if (Math.PI - Math.abs(desvio) < margen) angulo = vista + lado * (Math.PI - margen);
    }
    return [radio * Math.cos(angulo), radio * Math.sin(angulo)];
  }
  function naceEnLaManada(m) {
    const PATAS = [4, 5, 6, 5, 4, 6, 3, 5]; // cuántas, según el lote: las cuatro, las mismas
    const lote = m >> 2;
    const k = m & 3;
    const nPatas = PATAS[(lote * 5 + cfg.semilla) % 8];
    if (!k) {
      motorManada.crea(lote, nPatas, 0, lote * 7 + cfg.semilla * 131, 0);
      cuentasLote[lote] = 4 * cuentasDeUnaSola(nPatas);
    }
    const tam = 0.72 + 0.5 * azar() + (azar() < 0.08 ? 0.35 : 0);
    const angulo0 = azar() * TAU;
    const radio = 0.235 * (0.85 + 0.35 * azar());
    const largo0 = 0.3 * (0.8 + 0.45 * azar());
    const largo1 = 0.3 * (0.8 + 0.45 * azar());
    const largo2 = 0.28 * (0.8 + 0.4 * azar());
    manadaTam[m] = tam;
    motorManada.forma(lote, k, tam, radio, largo0, largo1, largo2, 1);
    const medidas = [radio * tam, largo0 * tam, largo1 * tam, largo2 * tam];
    formas.set([...medidas, tam, nPatas, azar(), 0], m * 8);
    for (let i = 0; i < nPatas; i++)
      motorManada.angulo(lote, k, i, angulo0 + ((i + (azar() - 0.5) * 0.35) * TAU) / nPatas);
    for (let i = 0; i < nPatas; i++)
      for (let s = 0; s < SEG; s++) motorManada.rigida(lote, k, 1 + i * SEG + s);
    const [x, y] = sitioParaNacer(m);
    const rumbo = azar() * TAU;
    const vuelco = azar() < cfg.caidas ? azar() * TAU : 0;
    motorManada.coloca(lote, k, x, y, 0.62 * tam + 0.05, rumbo, vuelco);
    motorManada.olvida(lote, k);
    manadaFase[m] = azar() * 100;
    azar(); // uno que ya no se usa: se saca para que lo demás salga igual
  }
  function prepara(loPedido) {
    cfg = loPedido;
    lotes = lotesActivos = Math.ceil(cfg.manada / 4);
    nManada = lotes * 4;
    manadaX = new Float32Array(nManada);
    manadaY = new Float32Array(nManada);
    manadaVel = new Float32Array(nManada);
    manadaTam = new Float32Array(nManada);
    manadaFase = new Float32Array(nManada);
    formas = new Float32Array(nManada * 8);
    estadoAzar = cfg.semilla;
    if (cfg.prota) nace();
    for (let m = 0; m < nManada; m++) naceEnLaManada(m);
    ponMandos();
  }

  // ---------- guiarla ----------
  // Una pata suelta va hacia el centro que la espera y, si lo alcanza, se une. arbol: el de antes
  // de empezar a guiar, que al unirse una puede cambiar
  function guiaSuelta(i, arbol) {
    const cadera = arbol.cad[i];
    const [x, y, z] = posElla(cadera);
    const centro = destino(x, y);
    const [cx, cy, cz] = posElla(centro);
    const dx = cx - x;
    const dy = cy - y;
    const distancia = Math.hypot(dx, dy) || 1;
    const cogida = laTieneElDedo(i);
    motorElla.meta(0, 0, 1 + i, dx / distancia, dy / distancia, cogida ? 0 : 0.5);

    ella.masLejos[i] = Math.max(ella.masLejos[i], distancia);
    const lleva = reloj - ella.sueltaDesde[i];
    if (cogida || lleva <= (ella.tregua || cfg.tregua)) return;
    if (ella.masLejos[i] <= 0.85 && lleva <= 6) return;
    const dentro = extremo(cadera, -1);
    const fuera = extremo(cadera + 2, 1);
    const [mx, my] = posElla(cadera + 1);
    const hasta =
      Math.min(
        Math.hypot(dentro[0] - cx, dentro[1] - cy),
        Math.hypot(x - cx, y - cy),
        Math.hypot(fuera[0] - cx, fuera[1] - cy) + 0.05,
        Math.hypot(mx - cx, my - cy) + 0.03,
      ) -
      (arbol.radio[centro] - 0.24);
    const deMas = ayuda ? Math.min(0.45, Math.max(0, (lleva - 9) * 0.06)) : 0;
    if (hasta < 0.24 + cfg.iman + deMas && Math.abs(z - cz) < 0.6) engancha(i, dentro, centro);
  }
  // La que cuelga de otra que va suelta, hacia el centro más cercano
  function guiaColgada(i, arbol) {
    const [x, y] = posElla(arbol.cad[i]);
    const [cx, cy] = posElla(centroCercano(x, y));
    const dx = cx - x;
    const dy = cy - y;
    const distancia = Math.hypot(dx, dy) || 1;
    motorElla.meta(0, 0, 1 + i, dx / distancia, dy / distancia, 0.5);
  }
  // Le dice al motor hacia dónde quiere ir cada parte de ella
  function guia() {
    const { arbol, sueltaDesde } = ella;
    const [x, y] = posElla(mandaLaOtra() ? arbol.cen[ella.ve] : 0);
    ella.pos = posElla(0);
    let dx = luz[0] - x;
    let dy = luz[1] - y;
    let distancia = Math.hypot(dx, dy) || 1;
    let rapidez = distancia < 0.35 ? 0 : Math.min(cfg.vmax || 1.15, 0.35 + distancia * 0.6);
    if (ella.quieta) rapidez = 0;
    for (let i = 0; i < arbol.np; i++) {
      const cuelgaDe = ella.cuerpo.p[i].en;
      if (sueltaDesde[i] >= 0) guiaSuelta(i, arbol);
      else if (cuelgaDe != null && sueltaDesde[cuelgaDe] >= 0) guiaColgada(i, arbol);
    }
    // cuando le falta una pata y nadie la guía, va al encuentro de la primera que se soltó
    if (ella.auto) {
      let primera = -1;
      let desde = 1e9;
      for (let i = 0; i < arbol.np; i++)
        if (sueltaDesde[i] >= 0 && sueltaDesde[i] < desde) {
          desde = sueltaDesde[i];
          primera = i;
        }
      if (primera >= 0 && reloj - desde > cfg.vuelve) {
        const [px, py] = posElla(arbol.cad[primera]);
        const [cx, cy] = posElla(destino(px, py));
        dx = px - cx;
        dy = py - cy;
        distancia = Math.hypot(dx, dy) || 1;
        rapidez = distancia < cfg.espera ? 0 : Math.min(0.9, 0.3 + distancia * 0.5);
      } else if (primera >= 0) rapidez = Math.min(rapidez, 0.6);
    }
    ella.velocidad = rapidez;
    motorElla.meta(0, 0, 0, dx / distancia, dy / distancia, rapidez);
  }

  // ---------- unir y arrancar patas ----------
  // en qué ángulo del centro queda un punto
  function anguloEnCentro(centro, punto) {
    const q = centro * POR_PIEZA;
    const [qx, qy, qz, qw] = piezasElla.subarray(q + 3, q + 7);
    const vx = punto[0] - piezasElla[q];
    const vy = punto[1] - piezasElla[q + 1];
    const vz = punto[2] - piezasElla[q + 2];
    // el giro del centro, al revés
    const tx = 2 * (-qy * vz + qz * vy);
    const ty = 2 * (-qz * vx + qx * vz);
    const tz = 2 * (-qx * vy + qy * vx);
    const x = vx + qw * tx - qy * tz + qz * ty;
    const y = vy + qw * ty - qz * tx + qx * tz;
    return Math.atan2(y, x);
  }
  // el hueco libre de un centro más cercano a un ángulo, para la pata i
  function huecoCercano(i, centro, angulo) {
    const { cuerpo, sueltaDesde } = ella;
    const ocupados = [];
    cuerpo.p.forEach((pata, otra) => {
      const suya = pata.en == null && pata.c === centro;
      if (otra !== i && suya && sueltaDesde[otra] === -1) ocupados.push(pata.ang);
    });
    cuerpo.c.forEach(({ de, dir }, otro) => {
      if (de === centro) ocupados.push(dir);
      if (otro === centro && de >= 0) ocupados.push(dir + Math.PI);
    });
    const suyas = cuerpo.p.filter((pata) => pata.en == null && pata.c === centro).length;
    const cuantas = Math.max(3, suyas + (cuerpo.c.length > 1 ? 2 : 0));
    const separadas = Math.min(0.95, (TAU / cuantas) * 0.8); // lo que se intenta dejar libre
    let mejor = angulo;
    let menor = 1e9;
    for (let intento = 0; intento < 72; intento++) {
      const a = (intento * TAU) / 72;
      let hueco = 9; // hasta lo más cercano que haya
      for (const ocupado of ocupados) hueco = Math.min(hueco, Math.abs(vuelta(a - ocupado)));
      const coste = Math.abs(vuelta(a - angulo)) + Math.max(0, separadas - hueco) * 9;
      if (coste < menor) {
        menor = coste;
        mejor = a;
      }
    }
    return mejor;
  }
  // Une la pata i a un centro por el hueco libre que le queda más a mano. punto: por dónde llega;
  // pieza: qué pieza es ese centro
  function engancha(i, punto, pieza) {
    const { arbol, cuerpo } = ella;
    const pata = cuerpo.p[i];
    const centro = arbol.cen.indexOf(pieza);
    pata.ang = huecoCercano(i, centro, anguloEnCentro(pieza, punto));
    pata.meta = null;
    ella.sueltaDesde[i] = -1;
    if (!tieneSueltas()) ella.tregua = 0;
    if (pata.c !== centro || pata.en != null) {
      // no es de donde colgaba: hay que volver a montarla
      const { dedo, piezaCogida } = ella;
      cambia(() => {
        pata.c = centro;
        delete pata.en;
      });
      ella.sueltaDesde[i] = -1;
      ella.dedo = dedo;
      ella.piezaCogida = piezaCogida;
    }
    cuerpos.ancla(motorElla, 0, 0, cuerpo, i);
    motorElla.pesa(0, 0);
    motorElla.une(0, 0, ella.arbol.cad[i]);
    avisos.push({ q: 'union', pata: i, p: punto });
  }
  // Suelta la pata i por uno de sus tramos: ese y los de más afuera salen despedidos
  function arranca(i, tramo = 0, brio = 1) {
    const { arbol, sueltaDesde } = ella;
    if (i >= arbol.np || i < 0 || (sueltaDesde[i] >= 0 && !tramo)) return;
    const cadera = arbol.cad[i];
    const desde = cadera + tramo;
    const hasta = cadera + SEG;
    const punto = extremo(desde, -1);
    const sujeta = arbol.pad[cadera];
    const centro = posElla(arbol.niv[sujeta] ? 0 : sujeta);
    motorElla.suelta(0, 0, desde);
    if (!tramo) {
      sueltaDesde[i] = reloj;
      ella.masLejos[i] = 0;
    }
    // del centro hacia fuera
    let hacia = punto.map((v, x) => v - centro[x]);
    const largo = Math.hypot(...hacia) || 1;
    hacia = hacia.map((v) => v / largo);
    const plano = Math.hypot(hacia[0], hacia[1]) || 1;
    if (!laTieneElDedo(i)) {
      const [dx, dy] = hacia;
      for (let b = desde; b < hasta; b++)
        motorElla.lanza(0, 0, b, (dx / plano) * 2.9 * brio, (dy / plano) * 2.9 * brio, 1.7 * brio);
      for (let b = 0; b < arbol.n; b++)
        if (b < desde || b >= hasta)
          motorElla.lanza(0, 0, b, (-dx / plano) * 0.35, (-dy / plano) * 0.35, 0);
    }
    avisos.push({ q: 'rotura', pata: i, p: punto, n: hacia });
  }

  // ---------- el dedo ----------
  // Tira de la pieza que tenga cogida. Si es de una pata y se estira de golpe o se la lleva lejos,
  // la arranca
  function mueveDedo() {
    const { dedo } = ella;
    dedos[0] = -1;
    if (!dedo) return;
    const pata = pataDe(dedo.b);
    new Int32Array(dedos.buffer, dedos.byteOffset, 1)[0] = dedo.b; // ver Dedo en libre.cpp
    dedos.set(dedo.l, 1);
    dedos.set(dedo.t, 4);
    dedos[7] = pata >= 0 ? 230 : 520; // dureza
    dedos[8] = pata >= 0 ? 70 : 130; // fuerza máxima
    const distancia = ([ax, ay, az], [bx, by, bz]) => Math.hypot(ax - bx, ay - by, az - bz);
    dedo.tira = 0;
    if (pata >= 0 && ella.sueltaDesde[pata] < 0) {
      const estira = distancia(dedo.t, posElla(dedo.b));
      const lejos = distancia(dedo.t, dedo.t0);
      const tira = Math.max(0, (estira - 0.22) / cfg.tiron, (lejos - 0.25) / 0.6);
      dedo.tira = Math.min(1, tira);
      if (dedo.tira >= 1) {
        arranca(pata);
        dedo.tira = 0;
      }
    }
  }

  // ---------- las pisadas ----------
  const apoyaba = new Float32Array(MAX_PIEZAS); // de cada pieza, si apoyaba en el paso anterior
  function pisadas() {
    for (let i = 0; i < nPatasElla(); i++) {
      const pie = ella.arbol.cad[i] + 2;
      const fuerza = menteElla[pie * POR_MENTE + 25]; // N
      const apoya = fuerza > 4 ? 1 : 0;
      if (apoya && !apoyaba[pie])
        avisos.push({ q: 'pie', pata: i, p: extremo(pie, 1), f: Math.min(1, fuerza / 55) });
      apoyaba[pie] = apoya;
    }
  }

  // ---------- la manada: andar ----------
  // La manada, repartida en casillas de 2,2 metros, para encontrar pronto a las vecinas. Las de los
  // demás obreros van con números negativos: -1 menos su sitio en 'otros', es decir -1, -4, -7...
  const CASILLA = 2.2;
  function ponEnCasillas() {
    const casillas = new Map();
    const mete = (x, y, m) => {
      const cual = Math.floor(x / CASILLA) * 7919 + Math.floor(y / CASILLA);
      let dentro = casillas.get(cual);
      if (!dentro) casillas.set(cual, (dentro = []));
      dentro.push(m);
    };
    for (let m = 0; m < nManada; m++) {
      const q = sitioManada(m >> 2, m & 3);
      manadaX[m] = piezasManada[q];
      manadaY[m] = piezasManada[q + 1];
      mete(piezasManada[q], piezasManada[q + 1], m);
    }
    for (let i = 0; i < otros.length; i += 3) mete(otros[i], otros[i + 1], -1 - i);
    return casillas;
  }
  // Las tres siguientes suman a 'aparta' [x, y] lo que la criatura m se tiene que apartar
  function apartaDeVecinas(m, casillas, aparta) {
    const x = manadaX[m];
    const y = manadaY[m];
    const fila = Math.floor(x / CASILLA);
    const columna = Math.floor(y / CASILLA);
    for (let i = -1; i < 2; i++)
      for (let j = -1; j < 2; j++)
        for (const n of casillas.get((fila + i) * 7919 + columna + j) || []) {
          if (n === m) continue;
          const ajena = -1 - n; // dónde está en 'otros', si es de otro obrero
          const dx = x - (n < 0 ? otros[ajena] : manadaX[n]);
          const dy = y - (n < 0 ? otros[ajena + 1] : manadaY[n]);
          const distancia2 = dx * dx + dy * dy;
          const juntas = 1.12 * (manadaTam[m] + (n < 0 ? otros[ajena + 2] : manadaTam[n]));
          if (distancia2 < juntas * juntas && distancia2 > 1e-6) {
            const distancia = Math.sqrt(distancia2);
            const cuanto = (1 - distancia / juntas) / distancia;
            aparta[0] += dx * cuanto;
            aparta[1] += dy * cuanto;
          }
        }
  }
  // dx, dy y distancia: de ella a la criatura m
  function apartaDeElla(m, dx, dy, distancia, claro, aparta) {
    // sobre el hielo resbalan hasta ella: si llegan demasiado cerca, algo las aparta con suavidad
    if (distancia < 2.3 + cfg.bulto * 0.7) {
      const golpe = (2.4 + cfg.bulto * 0.7 - distancia) * 0.8;
      const vx = (dx / distancia) * golpe;
      const vy = (dy / distancia) * golpe;
      for (let b = 0; b < PIEZAS_MANADA; b++) motorManada.lanza(m >> 2, m & 3, b, vx, vy, 0);
    }
    if (distancia < claro) {
      const cuanto = ((claro - distancia) / claro) * 2.2;
      aparta[0] += (dx / distancia) * cuanto;
      aparta[1] += (dy / distancia) * cuanto;
    }
  }
  // Nadie se cruza entre ella y la cámara. alOjo: x, y y distancia, de ella a la cámara
  function apartaDelOjo(dx, dy, alOjo, aparta) {
    const [ojoX, ojoY, hastaOjo] = alOjo;
    const delante = (dx * ojoX + dy * ojoY) / hastaOjo;
    if (delante >= hastaOjo + 1) return;
    const alLado = (dx * -ojoY + dy * ojoX) / hastaOjo;
    const ancho =
      delante > 0 ? 1.9 * Math.max(1, distanciaOjo / 3.6) : 1.35 * (1 - delante / hastaOjo);
    if (Math.abs(alLado) < ancho) {
      const cuanto = ((ancho - Math.abs(alLado)) / ancho) * 2.4 * (alLado < 0 ? -1 : 1);
      aparta[0] += (-ojoY / hastaOjo) * cuanto;
      aparta[1] += (ojoX / hastaOjo) * cuanto;
    }
  }
  // La que se queda atrás reaparece por delante, dentro de la bruma
  function reaparece(m, x, y, dx, dy, distancia, ellaX, ellaY) {
    const lote = m >> 2;
    const k = m & 3;
    const radio = cfg.radio - 0.5;
    const saltoX = ellaX - (dx / distancia) * radio * (0.9 + 0.1 * azar()) - x + (azar() - 0.5) * 3;
    const saltoY = ellaY - (dy / distancia) * radio * (0.9 + 0.1 * azar()) - y + (azar() - 0.5) * 3;
    const sube = motorManada.altura(x + saltoX, y + saltoY) - motorManada.altura(x, y);
    for (let b = 0; b < PIEZAS_MANADA; b++)
      motorManada.traslada(lote, k, b, saltoX, saltoY, sube, 0, 0, 0);
    salto[m] = 1;
  }
  // Cada una sigue el rumbo común sin pisar a las demás
  function pastorea() {
    const [ellaX, ellaY] = cfg.prota ? medioElla() : [cfg.cx, cfg.cy];
    const casillas = ponEnCasillas();
    const ojoX = ojo ? ojo[0] - ellaX : 0;
    const ojoY = ojo ? ojo[1] - ellaY : 0;
    const alOjo = [ojoX, ojoY, Math.hypot(ojoX, ojoY) || 1];
    const deCerca = 7 + cfg.bulto * 1.8;
    const hayPasillo = ojo && distanciaOjo < deCerca;
    const holgura = ella.tregua ? 4.8 : distanciaOjo > deCerca ? 2 : cfg.claro;
    const claro = holgura * (hielo ? 1.3 : 1) + cfg.bulto;

    let rumboX = luz[0] - ellaX;
    let rumboY = luz[1] - ellaY;
    const hastaLuz = Math.hypot(rumboX, rumboY);
    const rapidez = quietas || hastaLuz < 0.8 ? 0 : Math.min(1.05, 0.3 + hastaLuz * 0.35);
    rumboX /= hastaLuz || 1;
    rumboY /= hastaLuz || 1;

    for (let m = 0; m < nManada; m++) {
      const x = manadaX[m];
      const y = manadaY[m];
      const dx = x - ellaX;
      const dy = y - ellaY;
      const distancia = Math.hypot(dx, dy) || 1;
      const aparta = [0, 0];
      apartaDeVecinas(m, casillas, aparta);
      apartaDeElla(m, dx, dy, distancia, claro, aparta);
      if (hayPasillo && distancia < 9) apartaDelOjo(dx, dy, alOjo, aparta);

      manadaFase[m] += DT * 6;
      const vaiven = 0.35 * Math.sin(manadaFase[m] * 0.21 + m);
      const coseno = Math.cos(vaiven);
      const seno = Math.sin(vaiven);
      const vx = rumboX * rapidez * coseno - rumboY * rapidez * seno + aparta[0] * 1.5;
      const vy = rumboY * rapidez * coseno + rumboX * rapidez * seno + aparta[1] * 1.5;
      const v = Math.hypot(vx, vy);
      manadaVel[m] = v < 0.12 ? 0 : Math.min(1.2, v);
      const seMueve = v > 1e-4;
      const metaX = seMueve ? vx / v : 1;
      const metaY = seMueve ? vy / v : 0;
      motorManada.meta(m >> 2, m & 3, 0, metaX, metaY, manadaVel[m]);
      if (distancia > cfg.radio) reaparece(m, x, y, dx, dy, distancia, ellaX, ellaY);
    }
  }

  // ---------- ponerle otro cuerpo ----------
  const largosNuevos = (distintos) =>
    distintos
      ? cuerpos.LARGOS.map((largo) => largo * (0.82 + 0.38 * azar()))
      : cuerpos.LARGOS.slice();
  const tamNuevo = (cuerpo) => (cuerpo.dist ? cuerpo.e * (0.7 + 0.6 * azar()) : cuerpo.e);
  const brotaPata = (cuerpo, centro) =>
    cuerpo.p.push({ c: centro, l: largosNuevos(cuerpo.dist), e: tamNuevo(cuerpo), f: 1 });
  const avisaCae = (pieza, fuerza = 1) =>
    avisos.push({ q: 'cae', p: posElla(pieza), n: [0, 0, 1], f: fuerza });

  // la pata que menos falta hace: del centro que más tenga, la última que se puso; -1, ninguna
  function cualSobra(cuerpo) {
    const cuantas = cuerpo.c.map((_, i) => cuerpo.p.filter((pata) => pata.c === i).length);
    const centro = cuantas.lastIndexOf(Math.max(...cuantas));
    const sujetaA = (i) => cuerpo.p.some((otra) => otra.en === i);
    for (let i = cuerpo.p.length - 1; i >= 0; i--)
      if (cuerpo.p[i].c === centro && !sujetaA(i)) return i;
    return -1;
  }
  function quitaPata(cuerpo) {
    const i = cualSobra(cuerpo);
    if (i < 0) return false;
    if (cuerpo.p[i].antes != null) avisaCae(cuerpo.p[i].antes);
    cuerpo.p.splice(i, 1);
    for (const pata of cuerpo.p) if (pata.en > i) pata.en--;
    return true;
  }
  // el ángulo del primer centro más lejos de sus patas
  function mejorLado(cuerpo) {
    let mejor = 0;
    let masHueco = -1;
    for (let intento = 0; intento < 48; intento++) {
      const a = (intento * TAU) / 48;
      let hueco = 9;
      for (const pata of cuerpo.p)
        if (pata.c === 0 && pata.en == null)
          hueco = Math.min(hueco, Math.abs(vuelta(pata.ang - a)));
      if (hueco > masHueco) {
        masHueco = hueco;
        mejor = a;
      }
    }
    return mejor;
  }

  // Si va con patas sueltas, antes de cambiarla se le da a cada una un centro al que le falten
  function reparteSueltas() {
    if (!tieneSueltas()) return;
    cambia((cuerpo) => {
      const faltan = ella.cupo.slice();
      for (const pata of cuerpo.p) if (pata.sueltaDesde < 0) faltan[pata.c]--;
      for (const pata of cuerpo.p) {
        if (pata.sueltaDesde < 0) continue;
        const centro = faltan.findIndex((n) => n > 0);
        if (centro < 0) continue;
        pata.c = centro;
        delete pata.en;
        faltan[centro]--;
      }
    });
  }
  function unaPataMas() {
    if (ella.cuerpo.p.length >= MAXP) return;
    cambia((cuerpo) => {
      const suyas = (i) => cuerpo.p.filter((pata) => pata.c === i && pata.en == null).length;
      const cuantas = cuerpo.c.map((_, i) => suyas(i));
      brotaPata(cuerpo, cuantas.indexOf(Math.min(...cuantas)));
    });
  }
  function unaPataMenos() {
    if (ella.cuerpo.p.length <= 3) return;
    cambia((cuerpo) => {
      quitaPata(cuerpo);
    });
  }
  // Otro centro, a continuación del último: el segundo, con cuatro patas; los demás, con dos
  function unCentroMas() {
    if (ella.cuerpo.c.length >= cuerpos.MAXC) return;
    cambia((cuerpo) => {
      const nuevo = cuerpo.c.length;
      const ultimo = nuevo - 1;
      const dir = ultimo ? cuerpo.c[ultimo].dir : mejorLado(cuerpo);
      cuerpo.c.push({ de: ultimo, dir, R: 0.24 });
      const nPatas = nuevo > 1 ? 2 : 4;
      while (cuerpo.p.length + nPatas > MAXP && quitaPata(cuerpo));
      for (let i = 0; i < nPatas; i++) brotaPata(cuerpo, nuevo);
    });
  }
  // Se le cae el último, con sus patas y las que cuelguen de ellas. Se queda con cuatro como poco
  function unCentroMenos() {
    if (ella.cuerpo.c.length <= 1) return;
    cambia((cuerpo) => {
      const ultimo = cuerpo.c.length - 1;
      avisaCae(cuerpo.c[ultimo].antes, 2);
      const suyas = new Set();
      cuerpo.p.forEach((pata, i) => {
        if (pata.c === ultimo && pata.en == null) suyas.add(i);
      });
      const quedan = [];
      const nuevoNumero = {};
      cuerpo.p.forEach((pata, i) => {
        if (suyas.has(i) || suyas.has(pata.en)) avisaCae(pata.antes);
        else {
          nuevoNumero[i] = quedan.length;
          quedan.push(pata);
        }
      });
      for (const pata of quedan) if (pata.en != null) pata.en = nuevoNumero[pata.en];
      cuerpo.p = quedan;
      cuerpo.c.pop();
      while (cuerpo.p.length < 4) brotaPata(cuerpo, 0);
    });
  }
  // Le da la vuelta a una pata o, si ya tenía alguna del revés, la endereza
  function pataDelReves() {
    const { cuerpo } = ella;
    let i = cuerpo.p.findIndex((pata) => pata.rev);
    const alReves = i < 0;
    if (alReves) {
      // la primera que no cuelga de otra ni sujeta a ninguna
      const sujetaA = (cual) => cuerpo.p.some((otra) => otra.en === cual);
      i = Math.max(
        0,
        cuerpo.p.findIndex((pata, cual) => pata.en == null && !sujetaA(cual)),
      );
    }
    cambia((d) => {
      d.p[i].rev = alReves;
    });
    const cadera = ella.arbol.cad[i];
    motorElla.afloja(cadera, 0.02);
    avisos.push({ q: 'gira', b: cadera, pata: i });
  }
  // Cada pata de un tamaño; o, si ya lo eran, todas iguales
  function patasDistintas() {
    cambia((cuerpo) => {
      cuerpo.dist = !cuerpo.dist;
      for (const pata of cuerpo.p) {
        pata.e = tamNuevo(cuerpo);
        pata.l = largosNuevos(cuerpo.dist);
      }
    });
    for (const cadera of ella.arbol.cad) avisos.push({ q: 'gira', b: cadera });
  }
  // Uno sorteado, de los mismos que en el examen: se queda el primer centro con las patas que pueda
  // aprovechar, y lo demás brota
  function otroCuerpo(clase, semilla) {
    const sortea1 = cuerpos.azar(semilla ?? Math.floor(azar() * 1e9));
    const nuevo = cuerpos.sortea(cuerpos.forma(clase, sortea1), sortea1);
    ella.ve = clase === 'azar' ? Math.floor(sortea1() * nuevo.c.length) : 0;
    nuevo.dist = !!nuevo.cl.dist;
    cambia((viejo) => {
      nuevo.c[0].antes = viejo.c[0].antes;
      const delPrimero = (pata) => pata.c === 0 && pata.en == null;
      const tenia = viejo.p.filter((pata, i) => delPrimero(pata) && ella.sueltaDesde[i] < 0);
      const necesita = nuevo.p.filter(delPrimero);
      for (const pata of nuevo.p) pata.ang = null;
      necesita.forEach((pata, i) => {
        const vieja = tenia[i];
        if (!vieja) return;
        pata.antes = vieja.antes;
        pata.sueltaDesde = -1;
        pata.masLejos = 0;
        pata.ang = vieja.ang;
        if (!!vieja.rev !== !!pata.rev) pata.floja = true;
      });
      const aprovechadas = tenia.slice(0, necesita.length);
      for (const pata of viejo.p) if (!aprovechadas.includes(pata)) avisaCae(pata.antes);
      for (let i = 1; i < viejo.c.length; i++) avisaCae(viejo.c[i].antes, 2);
      return nuevo;
    });
    // las que se han dado la vuelta empiezan casi sin apretar
    ella.cuerpo.p.forEach((pata, i) => {
      if (!pata.floja) return;
      motorElla.afloja(ella.arbol.cad[i], 0.02);
      delete pata.floja;
    });
    ella.cuerpo.clase = clase;
  }
  // que: 'azar', 'clase' (v, cuál), 'patas' o 'centros' (v, 1 o -1), 'reves' o 'distintas'
  function cambiaCuerpo({ que, v, semilla }) {
    if (que === 'azar') otroCuerpo('azar', semilla);
    else if (que === 'clase') otroCuerpo(v, semilla);
    else {
      reparteSueltas();
      const cambios = {
        patas: v > 0 ? unaPataMas : unaPataMenos,
        centros: v > 0 ? unCentroMas : unCentroMenos,
        reves: pataDelReves,
        distintas: patasDistintas,
      };
      cambios[que]();
      ella.cuerpo.clase = '';
    }
    ella.numero++;
    apuntaCupo();
    const { c, p } = ella.cuerpo;
    cfg.bulto = Math.max(0, (c.length - 1) * 0.42 + (p.length > 8 ? 0.25 : 0));
  }

  // ---------- las cuentas ----------
  // Multiplicaciones de la física por criatura y decisión: siempre las mismas, contadas una a una
  // con cuentas/cuenta.sh y con ../cuentas/cuenta.sh
  const cuentasDeUnaSola = (nPatas) => 2617 + 22458 * nPatas;
  const cuentasDeUnCuerpo = ({ np, nc }) => 2613 + 22325 * np + 7385 * (nc - 1);
  const cuentasLote = [];
  let cuentasElla = 0;
  let cuentas = 0; // desde el último cuadro

  // ---------- golpes ----------
  // Los que quedan por dar. De cada uno: cuando, en qué momento; lote y k, a quién (lote -1, a
  // ella); y una de estas tres cosas:
  //   dx, dy, fuerza          un golpe hacia ese lado, en metros por segundo
  //   dx, dy, fuerza, giro    un empujón hacia arriba que la hace girar en torno a (dx, dy), en
  //                           radianes por segundo
  //   rueda (1 o -1)          a un cuerpo largo se le da la vuelta sobre su eje
  let golpes = [];
  // Una onda que sale de un punto a 14 metros por segundo y tira lo que encuentra
  function onda(x, y, fuerza, radio) {
    const alcanza = (lote, k) => {
      const piezas = lote < 0 ? piezasElla : piezasManada;
      const q = lote < 0 ? 0 : sitioManada(lote, k);
      const dx = piezas[q] - x;
      const dy = piezas[q + 1] - y;
      const distancia = Math.hypot(dx, dy) || 0.3;
      golpes.push({
        cuando: reloj + distancia / 14,
        lote,
        k,
        dx: dx / distancia,
        dy: dy / distancia,
        fuerza: fuerza * Math.max(0.35, 1 - distancia / radio),
      });
    };
    for (let m = 0; m < nManada; m++) alcanza(m >> 2, m & 3);
    if (cfg.prota) alcanza(-1, 0);
  }

  // La que quiere ir a algún sitio y lleva unos segundos con el cuerpo en el suelo, sin avanzar,
  // recibe un empujoncito y lo vuelve a intentar.
  // ultimos: dónde y cuándo se movió cada una por última vez (x, y, reloj). Primero la manada,
  // luego ella y luego sus patas sueltas
  let ultimos = null;
  let paciencia = 2.8; // segundos
  function apuntaSitio(i, x, y) {
    ultimos[i * 3] = x;
    ultimos[i * 3 + 1] = y;
    ultimos[i * 3 + 2] = reloj;
  }
  const cuantoSeHaMovido = (i, x, y) => Math.hypot(x - ultimos[i * 3], y - ultimos[i * 3 + 1]);
  const paradaDesde = (i) => ultimos[i * 3 + 2];
  function empujaSiParada(i, lote, k, quiere, tam) {
    const piezas = lote < 0 ? piezasElla : piezasManada;
    const q = lote < 0 ? 0 : sitioManada(lote, k);
    const x = piezas[q];
    const y = piezas[q + 1];
    const dePie = () => piezas[q + 2] - motorManada.altura(x, y) > 0.32 * tam;
    if (!quiere || dePie() || cuantoSeHaMovido(i, x, y) > 0.9) {
      apuntaSitio(i, x, y);
      return;
    }
    if (reloj - paradaDesde(i) <= paciencia) return;
    ultimos[i * 3 + 2] = reloj;
    const a = azar() * TAU;
    golpes.push({
      cuando: reloj,
      lote,
      k,
      dx: Math.cos(a),
      dy: Math.sin(a),
      fuerza: 3 * Math.sqrt(tam),
      giro: 5.6,
    });
  }
  // Una pata suelta que no avanza da un salto hacia el centro que la espera
  function empujaPataSiParada(pata) {
    const i = nManada + 1 + pata;
    const cadera = ella.arbol.cad[pata];
    const [x, y] = posElla(cadera + 1);
    const desde = ella.sueltaDesde[pata];
    if (desde < 0 || reloj - desde < 3 || laTieneElDedo(pata) || cuantoSeHaMovido(i, x, y) > 0.4) {
      apuntaSitio(i, x, y);
      return;
    }
    if (reloj - paradaDesde(i) <= 2.6) return;
    ultimos[i * 3 + 2] = reloj;
    const [cx, cy] = posElla(destino(x, y));
    const dx = cx - x;
    const dy = cy - y;
    const distancia = Math.hypot(dx, dy) || 1;
    const tuerce = (azar() - 0.5) * 2;
    for (let s = 0; s < SEG; s++) {
      const vx = (dx / distancia) * 1.1 - (dy / distancia) * tuerce * (1 - s);
      const vy = (dy / distancia) * 1.1 + (dx / distancia) * tuerce * (1 - s);
      motorElla.lanza(0, 0, cadera + s, vx, vy, 2.1 + 0.5 * s * tuerce);
    }
  }
  function reintenta() {
    if (!ayuda) return;
    if (!ultimos) ultimos = new Float32Array((nManada + 1 + MAXP) * 3);
    if (cfg.prota) {
      const quiere = ella.velocidad > 0.2 && ella.piezaCogida < 0;
      if (!volteaSiPanzaArriba()) empujaSiParada(nManada, -1, 0, quiere, 1);
      for (let i = 0; i < nPatasElla(); i++) empujaPataSiParada(i);
    }
    if (quietas) return;
    for (let m = 0; m < nManada; m++)
      empujaSiParada(m, m >> 2, m & 3, manadaVel[m] > 0.25, manadaTam[m]);
  }

  // Un cuerpo largo que se queda panza arriba tarda en darse la vuelta (lo practicó poco): con
  // ayuda, el programa lo voltea sobre su propio eje. Dice si está panza arriba
  let panzaDesde = -1;
  function volteaSiPanzaArriba() {
    const { cen, nc } = ella.arbol;
    if (nc < 2) return false;
    let haciaArriba = 0; // la espalda, de media: 1, arriba; -1, abajo
    for (const centro of cen) {
      const q = centro * POR_PIEZA;
      const x = piezasElla[q + 3];
      const y = piezasElla[q + 4];
      haciaArriba += (1 - 2 * (x * x + y * y)) / nc;
    }
    if (haciaArriba > 0.25 || ella.piezaCogida >= 0 || tieneSueltas()) {
      panzaDesde = -1;
      return false;
    }
    if (panzaDesde < 0) panzaDesde = reloj;
    if (reloj - panzaDesde > 1.5) {
      panzaDesde = reloj;
      golpes.push({ cuando: reloj, lote: -1, k: 0, rueda: azar() < 0.5 ? -1 : 1 });
    }
    return true;
  }

  // El giro que da la vuelta a un cuerpo largo sobre su eje, del primer centro al último
  function rueda(sentido) {
    const { cen, nc, n } = ella.arbol;
    const primero = posElla(cen[0]);
    const eje = posElla(cen[nc - 1]).map((v, x) => v - primero[x]);
    const largo = Math.hypot(...eje) || 1;
    const giro = eje.map((v) => (v / largo) * 6.2 * sentido); // radianes por segundo
    const medio = [0, 1, 2].map((x) => cen.reduce((s, c) => s + posElla(c)[x], 0) / nc);
    for (let b = 0; b < n; b++) {
      const [x, y, z] = posElla(b).map((v, i) => v - medio[i]);
      const vx = giro[1] * z - giro[2] * y;
      const vy = giro[2] * x - giro[0] * z;
      motorElla.lanza(0, 0, b, vx, vy, 3.1 + giro[0] * y - giro[1] * x);
    }
  }
  function da(golpe) {
    if (golpe.rueda) {
      rueda(golpe.rueda);
      return;
    }
    const aElla = golpe.lote < 0;
    const piezas = aElla ? piezasElla : piezasManada;
    const motor = aElla ? motorElla : motorManada;
    const lote = aElla ? 0 : golpe.lote;
    const nPiezas = aElla ? ella.arbol.n : PIEZAS_MANADA;
    const centro = aElla ? 0 : sitioManada(golpe.lote, golpe.k);
    const { k, dx, dy, fuerza, giro } = golpe;
    for (let b = 0; b < nPiezas; b++) {
      if (giro) {
        const q = centro + b * POR_PIEZA;
        const x = piezas[q] - piezas[centro];
        const y = piezas[q + 1] - piezas[centro + 1];
        const z = piezas[q + 2] - piezas[centro + 2];
        if (x * x + y * y + z * z < 2) {
          const sube = fuerza + (dx * y - dy * x) * giro;
          motor.lanza(lote, k, b, dy * z * giro, -dx * z * giro, sube);
        }
      } else {
        const cuanto = b ? 0.75 + 0.7 * azar() : 1;
        const sube = fuerza * (0.55 + 0.3 * azar());
        motor.lanza(lote, k, b, dx * fuerza * cuanto, dy * fuerza * cuanto, sube);
      }
    }
  }
  function daGolpes() {
    if (!golpes.length) return;
    const ahora = golpes.filter((golpe) => golpe.cuando <= reloj);
    golpes = golpes.filter((golpe) => golpe.cuando > reloj);
    ahora.forEach(da);
  }

  // ---------- una decisión ----------
  function paso() {
    const empieza = performance.now();
    reloj += DT;
    mueveSuelo();
    if (cfg.prota) {
      guia();
      mueveDedo();
      acomoda();
    }
    if (++decisiones % 5 === 0) {
      pastorea();
      if (decisiones % 15 === 0 && edad > 1) reintenta();
    }
    daGolpes();
    motorManada.tic(0, lotesActivos);
    for (let lote = 0; lote < lotesActivos; lote++) cuentas += cuentasLote[lote];
    if (cfg.prota) {
      if (versionEnElla !== versionSuelo) {
        versionEnElla = versionSuelo;
        alturasElla.set(alturas);
      }
      motorElla.tic(0, 1);
      cuentas += cuentasElla;
      pisadas();
    }
    const tarda = performance.now() - empieza;
    gasto = gasto ? gasto * 0.95 + tarda * 0.05 : tarda;
    envia();
  }

  // ---------- lo que se manda a la página ----------
  let arbolEnviado = -1; // qué versión del suyo tiene la página
  const resumen = () => {
    const { arbol, cuerpo } = ella;
    return {
      patas: arbol.np,
      centros: arbol.nc,
      reves: cuerpo.p.map((pata, i) => (pata.rev ? i : -1)).filter((i) => i >= 0),
      distintas: !!cuerpo.dist,
      colgadas: cuerpo.p.filter((pata) => pata.en != null).length,
      clase: cuerpo.clase || '',
    };
  };
  // Lo de ella, en ese cuadro. Devuelve la memoria que se traspasa con él.
  //   ella, mente      sus piezas y lo que piensan: POR_PIEZA y POR_MENTE números de cada una
  //   suelta           de cada pata, cuándo se soltó; -1, unida
  //   va, num, ve      su versión, su número y qué centro ve la luz; -1, todos
  //   arbol, resumen   cómo es, solo si se ha vuelto a montar
  //   tira             cuánto ha estirado el dedo; con 1, se arranca
  //   suelo, version   las alturas del suelo y cuáles son, solo si han cambiado
  function ponElla(cuadro) {
    const { n, np } = ella.arbol;
    cuadro.ella = piezasElla.slice(0, n * POR_PIEZA);
    cuadro.mente = menteElla.slice(0, n * POR_MENTE);
    const traspasa = [cuadro.ella.buffer, cuadro.mente.buffer];
    cuadro.suelta = Array.from(ella.sueltaDesde).slice(0, np);
    cuadro.va = ella.version;
    cuadro.num = ella.numero;
    cuadro.ve = mandaLaOtra() ? ella.ve : -1;
    if (ella.version !== arbolEnviado) {
      arbolEnviado = ella.version;
      cuadro.arbol = ella.arbol;
      cuadro.resumen = resumen();
    }
    cuadro.tira = ella.dedo ? ella.dedo.tira || 0 : 0;
    if (versionSuelo !== versionEnviada) {
      versionEnviada = versionSuelo;
      cuadro.suelo = alturas.slice();
      cuadro.version = versionSuelo;
      traspasa.push(cuadro.suelo.buffer);
    }
    return traspasa;
  }
  // El cuadro que se manda a la página tras cada decisión.
  //   n             qué obrero es
  //   b             las piezas de la manada: POR_CRIATURA números de cada una
  //   lotes         cuántos se mueven
  //   gasto         milisegundos por decisión, de media
  //   av            avisos: lo que ha pasado (brota, cae, gira, pie, rotura, union)
  //   ops, fis      multiplicaciones de las redes y de la física desde el cuadro anterior
  //   reloj, t      segundos de vida de este mundo; y la hora del aparato, en milisegundos
  //   salto         1 en las que han reaparecido en otro sitio, si hay alguna
  function envia() {
    const cuantos = lotesActivos * 4 * POR_CRIATURA;
    let manada = libres.pop();
    if (!manada || manada.length < cuantos) manada = new Float32Array(lotes * 4 * POR_CRIATURA);
    manada.set(piezasManada.subarray(0, cuantos));
    const cuadro = {
      q: 'cuadro',
      n: cfg.numero,
      b: manada,
      reloj,
      lotes: lotesActivos,
      gasto,
      av: avisos,
      ops: motorManada.cuenta() + (motorElla ? motorElla.cuenta() : 0),
      fis: cuentas,
      t: performance.timeOrigin + performance.now(),
    };
    cuentas = 0;
    const traspasa = [manada.buffer];
    if (cfg.prota) traspasa.push(...ponElla(cuadro));
    if (salto && salto.some((v) => v)) {
      cuadro.salto = salto.slice();
      salto.fill(0);
    }
    avisos = [];
    postMessage(cuadro, traspasa);
  }

  // ---------- el ritmo ----------
  // Una decisión cada DT segundos, dos si va con retraso. Si no da tiempo, se mueven menos lotes
  function bucle() {
    if (!enMarcha) return;
    const ahora = performance.now();
    if (ahora - previsto > 200) previsto = ahora - 34;
    let hechas = 0;
    while (previsto <= ahora && hechas < 2) {
      paso();
      previsto += 1000 * DT;
      hechas++;
    }
    if (hechas === 2 && performance.now() > previsto) retraso++;
    else retraso = Math.max(0, retraso - 0.05);
    if (retraso > 12 && lotesActivos > 2) {
      lotesActivos = Math.max(2, Math.floor(lotesActivos * 0.8));
      retraso = 0;
      previsto = performance.now();
    }
    temporizador = setTimeout(bucle, Math.max(0, previsto - performance.now()));
  }

  // ---------- las órdenes ----------
  async function abreMotor(wasm) {
    const { sin, cos, exp, log, atan2 } = Math;
    const env = { sinf: sin, cosf: cos, expf: exp, logf: log, atan2f: atan2 };
    return (await WebAssembly.instantiate(wasm, { env })).instance.exports;
  }
  const ponPesos = (motor, redes) =>
    redes.forEach((red, i) =>
      new Float32Array(motor.memory.buffer, motor.pesos(i), motor.npesos()).set(red),
    );
  // sin dedos: la pieza de los cuatro, a -1
  const sueltaDedos = (motor) => {
    for (let i = 0; i < 4; i++)
      new Int32Array(motor.memory.buffer, motor.manos() + i * 36, 1)[0] = -1;
  };
  const laDeAntes = (numero) => numero != null && numero !== ella.numero;

  // Cada una, con el mensaje que la pide. num: con qué cuerpo se tocó; si ya es otro, ese número
  // es de otra pieza
  const ordenes = {
    async crea(m) {
      motorManada = await abreMotor(m.wasm);
      const nAlturas = CASILLAS_SUELO * CASILLAS_SUELO;
      if (m.libre) {
        motorElla = await abreMotor(m.libre);
        const memoria = motorElla.memory.buffer;
        piezasElla = new Float32Array(memoria, motorElla.salida(), MAX_PIEZAS * POR_PIEZA);
        menteElla = new Float32Array(memoria, motorElla.memoria(), MAX_PIEZAS * POR_MENTE);
        dedos = new Float32Array(memoria, motorElla.manos(), 36);
        sueltaDedos(motorElla);
        alturasElla = new Float32Array(memoria, motorElla.suelo(), nAlturas);
        ponPesos(motorElla, m.edades);
      }
      const memoria = motorManada.memory.buffer;
      alturas = new Float32Array(memoria, motorManada.suelo(), nAlturas);
      guiadas = m.guiadas || [];
      ponPesos(motorManada, m.edades);
      piezasManada = new Float32Array(memoria, motorManada.salida());
      sueltaDedos(motorManada);
      edad = m.edad;
      ruido = m.ruido || 0;
      m.cfg.bulto = 0;
      prepara(m.cfg);
      salto = new Uint8Array(nManada);
      motorManada.tic(0, lotes);
      if (motorElla) motorElla.tic(0, 1);
      reloj = 0;
      postMessage({ q: 'listo', n: cfg.numero, manada: nManada, formas, primero: 0 });
      envia();
    },
    marcha() {
      if (enMarcha) return;
      enMarcha = true;
      previsto = performance.now();
      bucle();
    },
    para() {
      enMarcha = false;
      clearTimeout(temporizador);
    },
    pasos(m) {
      for (let i = 0; i < m.n; i++) paso();
    },
    edad(m) {
      edad = m.v;
      ruido = m.ruido || 0;
      ponMandos();
    },
    luz(m) {
      if (isFinite(m.p[0] + m.p[1])) luz = m.p;
      if (m.ojo && isFinite(m.ojo[0] + m.ojo[1])) {
        ojo = m.ojo;
        distanciaOjo = m.lejos;
      }
      ella.auto = !!m.auto;
    },
    quietas(m) {
      quietas = m.v;
      ella.quieta = m.v;
    },
    coge(m) {
      if (m.b >= ella.arbol.n || laDeAntes(m.num)) return;
      ella.dedo = m.b >= 0 ? { b: m.b, l: m.l, t: m.t, t0: m.t.slice(), tira: 0 } : null;
      ella.piezaCogida = m.b;
    },
    mueve(m) {
      if (ella.dedo) ella.dedo.t = m.t;
    },
    deja() {
      const pata = ella.piezaCogida > 0 ? pataDe(ella.piezaCogida) : -1;
      ella.dedo = null;
      ella.piezaCogida = -1;
      if (pata < 0 || ella.sueltaDesde[pata] < 0) return;
      // si se deja una pata suelta encima del cuerpo, se queda donde se ha puesto
      const cadera = ella.arbol.cad[pata];
      for (const punto of [extremo(cadera, -1), extremo(cadera + 2, 1)]) {
        const centro = centroCercano(punto[0], punto[1]);
        const [x, y, z] = posElla(centro);
        const distancia = Math.hypot(punto[0] - x, punto[1] - y, punto[2] - z);
        if (distancia < ella.arbol.radio[centro] + 0.2) {
          engancha(pata, punto, centro);
          break;
        }
      }
    },
    arranca(m) {
      if (!laDeAntes(m.num)) arranca(m.i, m.s || 0);
    },
    desmonta(m) {
      ella.tregua = 2.4;
      for (let i = 0; i < nPatasElla(); i++)
        if (ella.sueltaDesde[i] === -1) arranca(i, 0, (m.brio || 1.25) + 0.45 * azar());
    },
    suelo(m) {
      ponSuelo(m.v);
    },
    hielo(m) {
      hielo = m.v;
      for (let lote = 0; lote < lotes; lote++)
        for (let k = 0; k < 4; k++) motorManada.mundo(lote, k, hielo ? ROCE_HIELO : ROCE, gravedad);
      if (motorElla) ponMundoElla();
    },
    gravedad(m) {
      gravedad = m.v;
      ordenes.hielo({ v: hielo });
    },
    cables(m) {
      cables = m.v;
      motorManada.rodillas(m.v);
      if (motorElla) motorElla.rodillas(m.v);
      paciencia = m.v < 0 ? 1.8 : 2.8;
    },
    // solo para el control: una pata sin red
    apaga(m) {
      const cadera = ella.arbol.cad[m.i];
      for (let b = cadera; b < cadera + SEG; b++) motorElla.apaga(b, m.v);
    },
    nervio(m) {
      nervio = m.v;
      ponMandos();
    },
    ayuda(m) {
      ayuda = m.v;
      ultimos = null;
    },
    onda(m) {
      onda(m.p[0], m.p[1], m.f, m.R || 40);
    },
    cuerpo(m) {
      cambiaCuerpo(m);
    },
    // ahora la luz la ve ese centro
    ve(m) {
      const centro = ella.arbol.cen.indexOf(m.b);
      if (centro < 0 || m.num !== ella.numero) return;
      ella.ve = centro;
      ponMandos();
    },
    nace() {
      ella.cuerpo = cuerpos.ponAngulos(cuerpos.reparte(cuerpos.normal(5)));
      ella.ve = 0;
      cfg.bulto = 0;
      nace();
      if (!enMarcha) {
        motorElla.tic(0, 1);
        envia();
      }
    },
    // dónde está ella, para los obreros que no la llevan, y dónde están las de los demás
    centro(m) {
      if (m.p) {
        cfg.cx = m.p[0];
        cfg.cy = m.p[1];
        if (m.bulto != null) cfg.bulto = m.bulto;
      }
      if (m.otros) otros = m.otros;
    },
    devuelve(m) {
      if (libres.length < 4) libres.push(m.b);
    },
    lotes(m) {
      lotesActivos = Math.min(lotes, m.v);
    },
  };
  onmessage = async ({ data }) => {
    if (data.q === 'crea')
      try {
        await ordenes.crea(data);
      } catch (error) {
        postMessage({ q: 'fallo', m: String(error) });
      }
    else if (motorManada) return ordenes[data.q](data);
  };
}
