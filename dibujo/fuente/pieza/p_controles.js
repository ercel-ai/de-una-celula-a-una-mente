// ---------- controles ----------
const donde = (ev) => {
  const r = cv.getBoundingClientRect();
  return [ev.clientX - r.left, ev.clientY - r.top];
};
const enHoja = (p) => [p[0] + 128, 128 - p[1]];
const cual = (px, py) => {
  const c = camara();
  let m = null,
    md = 1e9;
  for (let i = 0; i < nE; i++) {
    const e = ents[i];
    if (e.c < 0 || e.fun < 0.3) continue;
    const q = aVentana(e.x, e.y, e.z, c),
      r = Math.max(lejos > 0.5 ? 16 : 22, e.s * 128 * q[2]),
      d = Math.max(Math.abs(q[0] - px), Math.abs(q[1] - py));
    if (d < r && d < md) {
      md = d;
      m = e;
    }
  }
  return m;
};
let tRueda = -9,
  toque = null,
  demo = true;
const dedos = new Map();
let pinza = null;
const tocaVisitante = () => {
  if (!mano) {
    mano = true;
    if (peli) trazando = false;
    peli = null;
    solo = false;
    sec.classList.add('dibujo-lista');
    if (demo) {
      demo = false;
      return true;
    }
  }
  demo = false;
  return false;
};
const dentroHoja = (px, py) => {
  const w = enHoja(aPlano(px, py)),
    m = vertical ? 2 : -4;
  return lejos < 0.35 && w[0] > -m - 6 && w[0] < 262 + m && w[1] > -8 && w[1] < 264;
};
const comienza = () => {
  if (tocaVisitante()) limpia();
  toque.va = true;
  otraN = 0;
  empiezaTrazo(toque.w);
};
const mueveRaton = (ev) => {
  const p = donde(ev);
  raton.hay = ev.pointerType === 'mouse';
  raton.px = p[0];
  raton.py = p[1];
  raton.x = (p[0] / AN) * 2 - 1;
  raton.y = (p[1] / AL) * 2 - 1;
};
// Acercarse a un punto cuando se ve todo; el punto bajo el cursor se queda quieto
const acerca = (k, px, py) => {
  const z = lim(zoom * k, 1, 5),
    q = z / zoom,
    m = aPlano(px, py);
  if (z <= 1.001) {
    paseo.x = paseo.y = 0;
    zoom = 1;
    return;
  }
  paseo.x = lim(m[0] - (m[0] - paseo.x) / q, -radioTodo, radioTodo);
  paseo.y = lim(m[1] - (m[1] - paseo.y) / q, -radioTodo, radioTodo);
  zoom = z;
};
const mide = () => {
  const [a, b] = [...dedos.values()];
  return [Math.hypot(a[0] - b[0], a[1] - b[1]), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
};
const baja = (ev) => {
  if (ev.button > 0) return;
  const p = donde(ev);
  dedos.set(ev.pointerId, p);
  mueveRaton(ev);
  try {
    cv.setPointerCapture(ev.pointerId);
  } catch {}
  if (dedos.size === 2) {
    if (toque && toque.va && trazando) {
      const t = trazos.pop();
      trazando = false;
      for (const c of cel) if (c.tipo === 0 && c.nac >= toque.t - 1e-3 && !c.muere) c.muere = 0.3;
      if (trazos.length) percibe(true);
      else {
        red = [];
        nTru = 0;
      }
    }
    toque = null;
    pinza = mide();
    pinza.lejos = lejosA;
    return;
  }
  if (dedos.size > 2) return;
  const dentro = dentroHoja(p[0], p[1]);
  pista(false);
  toque = {
    p,
    w: enHoja(aPlano(p[0], p[1])),
    e: dentro ? null : cual(p[0], p[1]),
    t: T,
    id: ev.pointerId,
    va: false,
    px: paseo.x,
    py: paseo.y,
  };
  if (dentro) comienza();
  else if (lejos > 0.35 && ev.pointerType !== 'mouse') encima = toque.e;
};
const mueve = (ev) => {
  mueveRaton(ev);
  if (dedos.has(ev.pointerId)) dedos.set(ev.pointerId, donde(ev));
  if (pinza && dedos.size === 2) {
    const m = mide(),
      k = m[0] / pinza[0];
    if (!pinza.lejos) {
      if (k < 0.8 && red.length) {
        tocaVisitante();
        boton(true);
        pinza.lejos = 1;
        pinza[0] = m[0];
      }
    } else {
      if (zoom <= 1.001 && k > 1.25 && pinza.nace) {
      }
      acerca(k, m[1], m[2]);
      pinza[0] = m[0];
    }
    return;
  }
  if (!toque) {
    const q =
      ev.pointerType === 'mouse' && !trazando && !dentroHoja(raton.px, raton.py)
        ? cual(raton.px, raton.py)
        : null;
    if (q !== encima) {
      encima = q;
      cv.classList.toggle('dibujo-elige', !!q);
    }
    return;
  }
  if (ev.pointerId !== toque.id) return;
  const dx = raton.px - toque.p[0],
    dy = raton.py - toque.p[1];
  // si arrastras en plena película es que quieres dibujar: hoja limpia y tu trazo, sin esperar
  if (peli && !toque.va && lejos > 0.02 && Math.hypot(dx, dy) > 9) {
    lejos = lejosA = 0;
    zoom = 1;
    paseo.x = paseo.y = 0;
    encuadra();
    cam.x = meta.x;
    cam.y = meta.y;
    cam.D = meta.D;
    toque.w = enHoja(aPlano(toque.p[0], toque.p[1]));
    toque.e = encima = null;
    comienza();
  }
  if (lejos > 0.35) {
    if (zoom > 1.01) {
      const e = aVentana(0, 0, 0)[2];
      paseo.x = lim(toque.px - dx / e, -radioTodo, radioTodo);
      paseo.y = lim(toque.py + dy / e, -radioTodo, radioTodo);
      if (Math.hypot(dx, dy) > 9) {
        toque.e = null;
        encima = null;
      }
    } else if (Math.hypot(dx, dy) > 6) toque.e = encima = cual(raton.px, raton.py);
    return;
  }
  if (!toque.va) {
    if (Math.hypot(dx, dy) > 9) comienza();
    else return;
  }
  const js = ev.getCoalescedEvents?.();
  for (const v of js?.length ? js : [ev]) {
    const p = donde(v);
    sigueTrazo(enHoja(aPlano(p[0], p[1])));
  }
};
const alza = (ev) => {
  dedos.delete(ev.pointerId);
  if (pinza) {
    if (!dedos.size) pinza = null;
    return;
  }
  if (!toque || ev.pointerId !== toque.id) return;
  const q = toque;
  toque = null;
  if (q.va) {
    acabaTrazo();
    return;
  }
  if (muro) {
    if (!q.e && zoom < 1.01 && !exa) boton(false);
  } else if (q.e) {
    tocaVisitante();
    elige(q.e);
  } else if (lejos > 0.35 && zoom < 1.01 && dentroCentro(q.p)) boton(false);
  encima = null;
};
const dentroCentro = (p) => {
  const w = aPlano(p[0], p[1]);
  return Math.abs(w[0]) < 150 && Math.abs(w[1]) < 150;
};
cv.addEventListener('pointerdown', baja);
cv.addEventListener('pointermove', mueve);
cv.addEventListener('pointerup', alza);
cv.addEventListener('pointercancel', alza);
cv.addEventListener('pointerleave', () => {
  if (!toque) encima = null;
});
cv.addEventListener(
  'wheel',
  (ev) => {
    ev.preventDefault();
    const q = donde(ev);
    if ((!red.length && !muro) || trazando) return;
    if (lejosA) {
      if (ev.deltaY > 0 && zoom <= 1.001) {
        if (T - tRueda < 1.8) ev.stopPropagation();
        return;
      }
      ev.stopPropagation();
      acerca(Math.exp(-lim(ev.deltaY, -120, 120) * 0.004), q[0], q[1]);
    } else if (ev.deltaY > 8) {
      tRueda = T;
      ev.stopPropagation();
      tocaVisitante();
      boton(true);
    }
  },
  { passive: false },
);
sec.querySelector('form').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const i = sec.querySelector('form input');
  if (!i.value.trim()) i.value = 'jirafa';
  const hab = tocaVisitante();
  if (!red.length && hab) limpia();
  if (!red.length) {
    di('Primero haz un trazo.<br>Vale cualquiera.');
    pista(true);
    return;
  }
  if (pide(i.value)) i.blur();
  else i.select();
});
const boton = (v) => {
  if (muro) {
    exa?.acaba();
    limpia();
    pista(true);
    di('Dibuja lo que quieras.<br>Con medio trazo ya empieza a imaginar.');
    return;
  }
  paseo.x = paseo.y = 0;
  encima = null;
  v ? verTodo() : cerca();
  if (!v && !ia && red.length) reposo = 0.3;
};
$('borra').addEventListener('click', () => {
  tocaVisitante();
  limpia();
  pista(true);
  di('Dibuja lo que quieras.<br>Con medio trazo ya empieza a imaginar.');
});
$('otra').addEventListener('click', () => {
  tocaVisitante();
  if (muro) boton(false);
  else otra();
});
$('todo').addEventListener('click', () => {
  tocaVisitante();
  boton(lejosA === 0);
});
const tTodo = () => {
  const t = lejosA ? 'Volver' : 'Verlo todo';
  if ($('todo').textContent !== t) {
    $('todo').textContent = t;
    sec.classList.toggle('dibujo-lejos', !!lejosA);
  }
};
// ---------- panel ----------
const INFO = RED_DIBUJO.info || {};
$('panel').innerHTML =
  `<button type="button" class="dibujo-cierra">Cerrar</button><h2>Lo que está pensando</h2><ol></ol>
<p>Lo que más se dibuja, como una casa o una cara, cuenta 2,5 veces más. Eso lo hemos puesto a mano: aprendió de tantos graneros como casas.</p>
<label for="dibujo-temp">Imaginación</label><input id="dibujo-temp" type="range" min="0.2" max="1.4" step="0.02" value="0.62"><div class="dibujo-extremos"><span>Va a lo seguro</span><span>Delira</span></div>
<div class="dibujo-prueba"><h3>Ponla a prueba</h3><p>Sin memoria relee todo para poner cada punto. En el examen ve medio dibujo de otra persona, que nunca ha visto, y tiene que decir qué es.</p><button type="button" data-q="sin">Quítale la memoria</button><button type="button" data-q="examen">Examínala aquí</button></div>
<h3>Qué está pasando</h3>
<p>La red dibuja como tú: decide dónde va la punta del lápiz, un punto detrás de otro. No busca dibujos ni los copia. No tiene ninguno guardado.</p>
<p>De sus ideas favoritas empieza varios dibujos. A medias ya nota cuáles van mal y los deja. A los que acaba les pone nota, vuelve a mirar los ocho mejores como si no supiera qué son, y te enseña el que mejor queda y se entiende.</p>
<p>La luz azul del centro es su duda: los sitios a los que cree que puede ir la línea. Cuando se decide, la luz se recoge. Las células tuyas que se encienden son las que está mirando en ese momento.</p>
<dl><div><dt>Dibujos empezados en tu aparato</dt><dd data-c="im">0</dd></div><div><dt>Puntos decididos, uno a uno</dt><dd data-c="pu">0</dd></div><div><dt>Puntos por segundo que decide tu aparato</dt><dd data-c="ve">0</dd></div><div><dt>Números que tiene la red</dt><dd>${miles(INFO.numeros || 0)}</dd></div></dl>
<h3>Cómo se ha hecho</h3>
<p>${INFO.historia || ''}</p>${INFO.nota || ''}
<p class="dibujo-cred">Aprendió de <a href="https://github.com/googlecreativelab/quickdraw-dataset">Quick, Draw!</a>, garabatos de gente de todo el mundo reunidos por Google (licencia CC BY 4.0). La idea de una red que continúa dibujos es de Ha y Eck, <a href="https://arxiv.org/abs/1704.03477">sketch-rnn</a> (2017), y el tipo de red, de Vaswani y otros (2017). Son nuevos la red, su entrenamiento, el motor que la mueve en tu navegador y esta escena.</p>`;
const ol = $('panel').querySelector('ol'),
  filas = [...Array(6)].map(() => {
    const l = document.createElement('li');
    l.innerHTML = '<span></span><i></i><em></em>';
    ol.appendChild(l);
    return l;
  });
const cuentaPanel = () => {
  if ($('panel').hidden) return;
  const o = orden();
  filas.forEach((l, i) => {
    const c = o[i],
      p = prob[c];
    l.children[0].textContent = ES[c];
    l.children[1].style.transform = `scaleX(${Math.max(0.01, p).toFixed(3)})`;
    l.children[2].textContent = (p * 100).toFixed(p < 0.1 ? 1 : 0).replace('.', ',') + ' %';
  });
};
const cifras = () => {
  for (const d of $('panel').querySelectorAll('[data-c]'))
    d.textContent = miles(
      d.dataset.c === 'im'
        ? imaginados
        : d.dataset.c === 've'
          ? Math.round(mente.ritmo() / 100) * 100
          : tomadas,
    );
};
// dentro de la obra, estos dos mandos los pone la obra
$('panel')
  .querySelector('.dibujo-prueba')
  .addEventListener('click', (e) => {
    const q = e.target.dataset.q;
    if (!q) return;
    abre(false);
    if (q === 'examen') examen();
    else {
      const si = !olvida;
      exa?.acaba();
      if (muro) limpia();
      tocaVisitante();
      quitaMemoria(si);
    }
  });
const abre = (v) => {
  if (v) {
    const d = $('panel').querySelector('.dibujo-prueba');
    d.hidden = !!window.OBRA;
    d.querySelector('button').textContent = olvida ? 'Devuélvele la memoria' : 'Quítale la memoria';
  }
  $('panel').hidden = !v;
  sec.classList.toggle('dibujo-con-panel', v);
  $('b-dentro').setAttribute('aria-expanded', v);
  if (v) {
    cuentaPanel();
    cifras();
    $('panel').querySelector('.dibujo-cierra').focus({ preventScroll: true });
  } else $('b-dentro').focus({ preventScroll: true });
};
$('b-dentro').addEventListener('click', () => abre($('panel').hidden));
$('panel')
  .querySelector('.dibujo-cierra')
  .addEventListener('click', () => abre(false));
const corta = new AbortController();
sec.addEventListener(
  'keydown',
  (e) => {
    if (e.key === 'Escape' && !$('panel').hidden) abre(false);
  },
  { signal: corta.signal },
);
let tRango = 0;
$('panel')
  .querySelector('input')
  .addEventListener('input', (e) => {
    temp = +e.target.value;
    clearTimeout(tRango);
    tRango = setTimeout(() => {
      if (red.length) {
        tocaVisitante();
        percibe(true);
      }
    }, 160);
  });
let tr = 0;
const alCambiarTam = () => {
  clearTimeout(tr);
  tr = setTimeout(() => {
    medidas();
    if (red.length && nE) reparte(lejosA ? NF : K, true);
    if (vivo) tTodo();
  }, 90);
};
addEventListener('resize', alCambiarTam, { signal: corta.signal });
cv.addEventListener('webglcontextlost', (e) => e.preventDefault());

let tInt = 0;
const cambiaIntentos = (v) => {
  mente.intentos = Math.round(lim(v, 1, mente.ramas));
  clearTimeout(tInt);
  tInt = setTimeout(() => {
    exa?.acaba();
    if (muro) limpia();
    tocaVisitante();
    if (!red.length) {
      const q = redonda(DEMOS[0][0]);
      trazos.push(q);
      celulasDe(q);
    }
    lejosA = 0;
    forzada = -1;
    conMando = true;
    percibe(true);
    reposo = 0;
    di(
      mente.intentos > 7
        ? `Empieza ${cuantos(mente.intentos)} dibujos de su idea favorita.<br>Deja a medias los que van mal.`
        : mente.intentos > 1
          ? `Hace ${cuantos(mente.intentos)} dibujos de su idea favorita.<br>Enseña el que mejor nota se pone.`
          : 'Un solo intento por idea.<br>Entre sus ideas, enseña la que mejor le sale.',
    );
  }, 160);
};
// ---------- bucle y contrato ----------
let vivo = 0,
  ta = 0,
  lentos = 0,
  muestras = 0;
const bucle = (t) => {
  if (!vivo) return;
  const d = (t - ta) / 1000;
  ta = t;
  cuadro(lim(d, 0.001, 0.05));
  tTodo();
  if (d < 0.4) {
    muestras++;
    if (d > 0.026) lentos++;
    if (muestras > 50) {
      if (lentos > 28 && esc > 0.5) {
        esc *= 0.78;
        medidas();
        tTodo();
      }
      muestras = lentos = 0;
    }
  }
  vivo = requestAnimationFrame(bucle);
};
medidas();
cam.D = altoVisto() / FOV;
encuadra();
cam.x = meta.x;
cam.y = meta.y;
cam.D = meta.D;
const deVentana = (x, y, z, r, b, c) => {
  const q = aVentana(x, y, z, c);
  return [q[0] + b.left, q[1] + b.top, Math.max(0.4, r * q[2])];
};
const listaCelulas = (cuales) => {
  const c = camara(),
    b = cv.getBoundingClientRect(),
    o = [],
    h = [];
  for (const q of cuales) {
    o.push(...deVentana(q[0], q[1], q[2], q[3], b, c));
    h.push(q[4]);
  }
  return { n: h.length, xyr: new Float32Array(o), tono: new Float32Array(h) };
};
let recibido = false;
// Deja la pieza como nada más abrirse, sin restos de la visita anterior
const deCero = () => {
  exa?.acaba();
  if (olvida) {
    olvida = false;
    mente.memoria(true);
  }
  midiendo = false;
  limpia();
  cel.length = 0;
  fundeAyer = 0;
  hoy.n = hoy.sub = ayer.n = ayer.sub = 0;
  for (const e of ents) {
    e.fun = 0;
    e.viejo = 0;
    e.c = -1;
    e.sit = null;
  }
  nE = 0;
  lejos = lejosA = 0;
  zoom = 1;
  paseo.x = paseo.y = 0;
  dedos.clear();
  pinza = null;
  onda = null;
  mano = false;
  demo = true;
  otraN = 0;
  peli = null;
  encima = null;
  toque = null;
  trazando = false;
  primeraVez = true;
  vHalo = 0;
  hechos = 0;
  sec.classList.remove('dibujo-lista');
  pista(false);
  encuadra();
  cam.x = meta.x;
  cam.y = meta.y;
  cam.D = meta.D;
  cam.yaw = cam.pit = 0;
};
const api = {
  recibe() {
    deCero();
    const q = redonda(DEMOS[0][0]);
    trazos.push(q);
    celulasDe(q);
    for (const c of cel) {
      c.r = c.tr;
      c.act = 0;
    }
    recibido = true;
    red = fichas();
    subeTrazo();
    velo = 1;
    mueveTodo(0.001);
    pinta();
    return listaCelulas(cel.map((c) => [c.x, c.y, 2 * c.sem, c.r, c.h]));
  },
  entrega() {
    const l = cel.filter((c) => !c.muere).map((c) => [c.x, c.y, c.z + 2 * c.sem, c.r, c.h]);
    const es = ents
      .slice(0, nE)
      .filter((e) => e.c >= 0 && e.fun > 0.3)
      .sort((a, b) => a.k - b.k);
    for (const e of es) {
      for (const p of [...red, ...e.pts]) {
        if (l.length >= 6000) break;
        l.push([e.x + (p[0] - 128) * e.s, e.y + (128 - p[1]) * e.s, e.z, 4.3 * e.s, e.h]);
      }
    }
    return listaCelulas(l);
  },
  pesos: () => pesosDibujo(),
  arranca(o = {}) {
    if (!o.sigue) {
      if (!recibido) deCero();
      recibido = false;
      solo = !!o.solo;
      alAcabar = o.alAcabar || null;
      avisado = false;
      velo = trazos.length ? 1 : 0;
      peli = pelicula();
      dormir = 0.01;
    }
    if (o.sigue && red.length && ents.some((e) => e.tf > 0 && !e.fin)) {
      percibe(true);
      if (!peli && !ia) reposo = 0;
    }
    if (!PRUEBA && !vivo) {
      ta = performance.now();
      vivo = requestAnimationFrame(bucle);
    }
  },
  sin(si) {
    exa?.acaba();
    if (si !== olvida) {
      if (muro) limpia();
      tocaVisitante();
    }
    quitaMemoria(si);
  },
  quitado: () => olvida,
  pulso: () => mente.pulso(),
  dentro(si) {
    if (si === $('panel').hidden) abre(si);
  },
  examen: (a) => examen(a),
  // trozos literales de lo que está corriendo, con un número que se puede tocar
  codigo: () => [
    {
      titulo: 'La red mira tu trazo',
      fichero: 'dibujo/fuente/motor/motor.c',
      texto: CODIGO_DIBUJO.motor,
      mando: {
        busca: 'memoria=1',
        min: 0,
        max: 1,
        paso: 1,
        valor: olvida ? 0 : 1,
        pon(v) {
          api.sin(!+v);
        },
      },
    },
    {
      titulo: 'Se pone nota antes de enseñarte nada',
      fichero: 'dibujo/fuente/pieza/p_mente_real.js y dibujo/fuente/motor/trabajador.js',
      texto: CODIGO_DIBUJO.juicio,
      mando: {
        busca: 'intentos=32',
        min: 1,
        max: mente.ramas,
        paso: 1,
        valor: mente.intentos,
        pon(v) {
          cambiaIntentos(+v);
        },
      },
    },
  ],
  para() {
    if (vivo) cancelAnimationFrame(vivo);
    vivo = 0;
    mente.para();
  },
  quita() {
    api.para();
    mente.mata();
    corta.abort();
    clearTimeout(tr);
    clearTimeout(tRango);
    clearTimeout(tInt);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    sec.innerHTML = '';
    sec.classList.remove('dibujo-raiz', 'dibujo-lista', 'dibujo-con-panel', 'dibujo-lejos');
  },
};
if (PRUEBA)
  window.PRUEBA_DIBUJO = {
    avanza(s, h = 1 / 30) {
      for (let t = 0; t < s; t += h) cuadro(h);
      tTodo();
    },
    ocupada: () => mente.ocupada(),
    pide,
    trazo(p) {
      if (tocaVisitante()) limpia();
      empiezaTrazo(p[0]);
      for (const q of redonda(p)) sigueTrazo(q);
      acabaTrazo();
    },
    verTodo: () => boton(true),
    cerca: () => boton(false),
    elige: (n) => elige(ents.find((e) => ES[e.c] === n && e.v === 0)),
    abre,
    otra,
    set esc(v) {
      esc = v;
      medidas();
    },
    get estado() {
      return {
        T,
        nE,
        hechos,
        red: red.length,
        cel: cel.length,
        hoy: hoy.n,
        ia: ia && ES[ia.c],
        top: orden()
          .slice(0, 5)
          .map((c) => ES[c] + ' ' + prob[c].toFixed(2))
          .join(', '),
        D: cam.D,
        lejos,
      };
    },
    api,
  };
