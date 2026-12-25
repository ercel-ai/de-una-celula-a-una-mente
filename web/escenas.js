// Las escenas del respaldo. Cada una dice adónde va cada luz y qué se lee. Las cifras salen de los
// ficheros datos-*.js, nunca escritas aquí.
{
  const R = window.RESPALDO,
    O = window.OBRA,
    V = window.VIDA,
    DT = window.DATOS || {};
  if (R) {
    const { pon, txt, raya, num, esc, lim, sale, ancha, escena, COLOR } = R,
      K = (c, t) => `<i class="k ${c}"></i>${t}`,
      media = (l) => l.reduce((a, b) => a + b, 0) / l.length;
    const tit = (id, t) => {
      const h = document.querySelector(`#r-${id} h2`);
      t = R.pega(t);
      if (h && h.textContent !== t) h.textContent = t;
    };
    const rejillaAzar = (n) => {
      const v = [...Array(n).keys()];
      let s = 1;
      for (let i = n - 1; i > 0; i--) {
        s = (s * 16807) % 2147483647;
        const j = s % (i + 1);
        [v[i], v[j]] = [v[j], v[i]];
      }
      return v;
    };
    const tabla = (cab, filas) =>
      `<table><thead><tr>${cab.map((c) => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${filas.map((f) => `<tr>${f.map((c, i) => (i ? `<td>${c}</td>` : `<th scope="row">${c}</th>`)).join('')}</tr>`).join('')}</tbody></table>`;
    const ficha = (d, extra = '') =>
      `<h3>${esc(d.frase)}</h3>${extra}${d.aprendio?.texto ? `<h4>Con qué aprendió</h4><p>${esc(d.aprendio.texto)}</p>` : ''}${
        d.decisiones?.length
          ? `<h4>Decisiones medidas</h4>${tabla(
              ['Decisión', 'Con', 'Sin'],
              d.decisiones.map((q) => [
                `${esc(q.decision)}${q.nota ? `<br><small>${esc(q.nota)}</small>` : ''}`,
                num(q.con, 2),
                num(q.sin, 2) + `<br><small>${esc(q.unidad)}</small>`,
              ]),
            )}`
          : ''
      }${d.dado ? `<h4>Lo que se le da hecho</h4><ul>${d.dado.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}<h4>Lo que falla</h4><ul>${d.falla.map((x) => `<li>${esc(x.t)}</li>`).join('')}${(d.limites || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul><h4>Lo que costó</h4><p>${coste(d.coste)} de entrenamiento con ${d.coste.minutosExtra || d.coste.numerosPorForma ? 'dos a cuatro' : d.coste.nucleos} núcleos de procesador y sin tarjeta gráfica. ${num(d.coste.numeros)} números, ${num(d.coste.kb)} kB. ${esc(d.coste.nota || '')}</p><h4>De quién es la idea de base</h4><ul>${d.fuentes.map((x) => `<li>${esc(x).replace(/https?:\/\/[^\s]+/g, (u) => `<a href="${u}" target="_blank" rel="noopener" style="color:inherit">${u.replace(/^https?:\/\//, '')}</a>`)}</li>`).join('')}</ul>`;

    // una escena con la pieza viva detrás: el interruptor que le quita la ingeniería y el código
    // que está corriendo, con un número que se arrastra
    const viva = (ia, t, p, cual = 0) => {
      escena({
        ia,
        id: 'vivo-' + ia,
        vivo: true,
        t,
        p,
        mandos:
          O.pieza(ia).sin && (ia !== 'crece' || window.SIN_AVERIAS)
            ? [{ quita: O.QUITA[ia], pon: (v) => O.quitale(ia, v) }]
            : [],
        // el código se pide cuando la pieza ya está puesta
        late(t, st) {
          if (st.ya) {
            st.mira?.();
            return;
          }
          let l = [];
          try {
            l = O.pieza(ia).codigo?.() || [];
          } catch (e) {}
          const c = l[cual] || l[0];
          if (!c) return;
          st.ya = 1;
          const a = this.el;
          const m = c.mando;
          let h = esc(c.texto).replace(/(^|\n)(\s*\/\/[^\n]*)/g, '$1<span class="c">$2</span>');
          const nu = m && (/\d*\.?\d+(?=\D*$)/.exec(m.busca) || [m.busca])[0];
          if (m)
            h = h.replace(esc(m.busca), (x) => {
              const i = x.lastIndexOf(nu);
              return (
                x.slice(0, i) +
                '<span class="n" role="slider" tabindex="0" aria-label="Arrastra para cambiarlo"></span>' +
                x.slice(i + nu.length)
              );
            });
          a.querySelector('.txt').insertAdjacentHTML(
            'beforeend',
            `<pre class="cod">${h}</pre><p class="fich">${esc(c.titulo)}${m ? '. Arrastra el número marcado' : ''}. Es el código que está corriendo: ${esc(c.fichero)}</p>`,
          );
          const n = a.querySelector('.n'),
            pre = a.querySelector('.cod');
          if (ancha())
            pre.style.maxHeight =
              Math.max(
                120,
                Math.min(innerHeight * 0.3, innerHeight - pre.getBoundingClientRect().top - 84),
              ) + 'px';
          pre.addEventListener('scroll', () =>
            pre.classList.toggle('fin', pre.scrollTop + pre.clientHeight > pre.scrollHeight - 6),
          );
          if (pre.scrollHeight <= pre.clientHeight + 6) pre.classList.add('fin');
          if (!n) return;
          const dec = (String(m.paso).split('.')[1] || '').length,
            w = (v) => {
              const s = (+v).toFixed(dec);
              return /^\./.test(nu) ? s.replace(/^0/, '') : s;
            };
          let v = m.valor,
            x0 = null,
            v0 = 0,
            tt = 0,
            tt0 = 0;
          const ini = v,
            pinta = () => {
              n.textContent = w(v);
              n.setAttribute('aria-valuenow', v);
              n.setAttribute('aria-valuemin', m.min);
              n.setAttribute('aria-valuemax', m.max);
            },
            pon = (q) => {
              q = lim(Math.round(q / m.paso) * m.paso, m.min, m.max);
              if (q === v) return;
              v = q;
              tt0 = performance.now();
              pinta();
              clearTimeout(tt);
              tt = setTimeout(
                () => {
                  m.pon(v);
                  m.siembra?.();
                },
                m.siembra ? 160 : 30,
              );
            };
          pinta();
          // si la película, el interruptor o la propia pieza cambian el número, aquí se ve
          st.mira = () => {
            if (x0 !== null || performance.now() - tt0 < 900) return;
            let q = v;
            try {
              q = O.pieza(ia).codigo()[cual]?.mando?.valor ?? v;
            } catch (e) {}
            if (q !== v) {
              v = q;
              pinta();
            }
          };
          st.vuelve = () => {
            if (v !== ini) {
              v = ini;
              pinta();
              m.pon(v);
            }
          };
          n.addEventListener('pointerdown', (e) => {
            x0 = e.clientX;
            v0 = v;
            n.setPointerCapture(e.pointerId);
            e.preventDefault();
          });
          n.addEventListener('pointermove', (e) => {
            if (x0 !== null) pon(v0 + ((e.clientX - x0) / 260) * (m.max - m.min));
          });
          for (const k of ['pointerup', 'pointercancel']) n.addEventListener(k, () => (x0 = null));
          n.addEventListener('keydown', (e) => {
            const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
            if (d) {
              e.preventDefault();
              e.stopPropagation();
              pon(v + d * m.paso);
            }
          });
        },
        sal(st) {
          st.vuelve?.();
          const b = this.mandos[0]?.b;
          if (b && (O.quitada(ia) || b.getAttribute('aria-checked') === 'true')) {
            O.quitale(ia, false);
            b.setAttribute('aria-checked', false);
            b.lastChild.textContent = O.QUITA[ia][0];
          }
        },
      });
    };

    // ================= cómo está hecha: la red entera, una luz por número, puesta en el orden en
    // que se calcula ================= col: columnas de bloques, de izquierda a derecha. Cada
    // bloque: rótulo, números, cuántos por fila
    const redes = {};
    const hecha = (ia, { t, p, filas, col, por = 1, porM = 1, quita, ola = 1.5 }) => {
      // de cada grupo de «po» números, la media de su fuerza, con el signo del mayor
      const grupo = (b, po) => {
          const n = Math.ceil(b.n / po),
            v = new Float32Array(n);
          let i = 0,
            m = 0;
          return {
            v,
            sigue(hasta) {
              for (const f = Math.min(n, hasta); i < f; i++) {
                let a = 0,
                  g = 0,
                  k = 0;
                for (let j = i * po; j < Math.min(b.n, (i + 1) * po); j++, k++) {
                  const x = b.v(j);
                  a += Math.abs(x);
                  if (Math.abs(x) > Math.abs(g)) g = x;
                }
                v[i] = (a / k) * Math.sign(g || 1);
                m += Math.abs(v[i]);
              }
              if (i < n) return true;
              m /= n;
              for (let q = 0; q < n; q++) v[q] /= m * 2.2 || 1;
              return false;
            },
            bloque: () => ({
              ...b,
              n,
              v,
              c: Math.max(1, Math.round(b.c / (b.junta ? Math.sqrt(po / b.junta) : 1))),
              lleno: !!b.v,
            }),
          };
        },
        // lo mismo, sin parar la página
        aRatos = async (q, gr, po) => {
          const l = [];
          for (const c of col(q, gr)) {
            const o = [];
            for (const b of c) {
              const g = grupo(b, po);
              if (b.v) for (let h = 128; g.sigue(h); h += 128) if (CALMA.harta) await CALMA.cede();
              o.push(g.bloque());
            }
            l.push(o);
          }
          return l;
        };
      escena({
        ia,
        id: 'hecha-' + ia,
        lado: 1,
        t,
        p,
        mandos: quita
          ? [
              {
                quita,
                pon: (v, st) => {
                  st.s = v;
                  st.t = v ? 1 : 0;
                  R.forma();
                },
              },
            ]
          : [],
        html: `<dl class="hec">${filas.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`,
        async entra(st) {
          if (st.pide) return;
          st.pide = 1;
          try {
            if (O.secs[ia] && !(await O.espera(O.monta(ia), 12000))) {
              st.pide = 0;
              return;
            }
            const P = O.pieza(ia),
              q = await (P.pesosAsi ? P.pesosAsi() : P.pesos()),
              gr = ancha(),
              po = gr ? por : porM,
              li = await aRatos(q, gr, po);
            redes[ia] = q;
            st.li = li;
            st.po = po;
            st.con = true;
            if (R.abierta && R.ESC[R.e] === this) R.forma(0.9);
          } catch (e) {
            st.pide = 0;
          }
        },
        forma(z, st) {
          const po = z.grande ? por : porM,
            q = redes[ia];
          if (!st.li || st.po !== po || st.con !== !!q) {
            st.po = po;
            st.con = !!q;
            st.li = col(q, z.grande).map((c) =>
              c.map((b) => {
                const g = grupo(b, po);
                if (b.v) g.sigue(1e9);
                return g.bloque();
              }),
            );
          }
          const L = z.grande
              ? [innerWidth * 0.47, 104, innerWidth - 84, innerHeight - 96]
              : [z.x0, z.y0 + 8, z.x1, z.y1],
            hu = z.grande ? 7 : 8,
            cw = (c) => Math.max(...c.map((b) => b.c)),
            ch = (c) => c.reduce((a, b) => a + Math.ceil(b.n / b.c) + (b.t === '' ? 2 : hu), 0),
            W = st.li.reduce((a, c) => a + cw(c), 0) + (st.li.length - 1) * hu * 0.8,
            H = Math.max(...st.li.map(ch)),
            s = Math.min((L[2] - L[0]) / W, (L[3] - L[1]) / H);
          let x = L[0] + (L[2] - L[0] - W * s) / 2,
            i = 0;
          st.r = [];
          st.fr = [];
          const y0 = L[1] + (L[3] - L[1] - H * s) / 2;
          for (const c of st.li) {
            let y = y0 + ((H - ch(c)) / 2) * s * 0;
            for (const b of c) {
              y += (b.t === '' ? 2 : hu) * s;
              st.r.push([x, y - Math.max(5, s * 1.4), b.t, b.c * s]);
              const off = st.s && b.quita;
              for (let k = 0; k < b.n; k++) {
                const f = Math.min(1, Math.abs(b.v[k])),
                  a = b.lleno ? 0.22 + 0.78 * f : 0.16;
                pon(
                  i++,
                  x + ((k % b.c) + 0.5) * s,
                  y + (Math.floor(k / b.c) + 0.5) * s,
                  s * (b.lleno ? 0.2 + 0.26 * f : 0.22),
                  off ? 'sin' : b.v[k] < 0 ? 'con' : 'hielo',
                  off ? 0.5 : a,
                  off ? 0 : 1,
                );
              }
              y += Math.ceil(b.n / b.c) * s;
            }
            x += (cw(c) + hu * 0.8) * s;
          }
          st.L = [L[0] + (L[2] - L[0] - W * s) / 2, W * s];
          st.n = i;
          st.s0 = s;
          st.m = null;
          return i;
        },
        // la cuenta pasa por la red, de la entrada a la salida
        vive(t, z, st) {
          if (!st.n || !st.con || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
          const M = R.M;
          if (!st.m) {
            st.m = M.r.slice(0, st.n);
          }
          if (t < 1.6) return;
          const f = st.L[0] + ((((t - 1.6) / ola) % 1.5) - 0.2) * st.L[1],
            an = st.L[1] * 0.11;
          for (let i = 0; i < st.n; i++) {
            const d = Math.abs(M.x[i] - f) / an;
            M.r[i] = d < 1 ? st.m[i] * (1 + 0.75 * (1 - d) * (1 - d)) : st.m[i];
          }
        },
        ejes(z, st) {
          const fin = [-99, -99];
          let cabe = true;
          const l = (st.r || [])
            .filter((q) => q[2])
            .map((q) => {
              if (z.grande) return txt(q[0], q[1], q[2]);
              const x = q[0] + q[3] / 2,
                m = q[2].length * 3.6;
              let f = 0;
              if (Math.abs(q[1] - st.r[0][1]) < 1) {
                f = x - m < fin[0] ? 1 : 0;
                if (x - m < fin[f]) cabe = false;
                fin[f] = x + m;
              }
              return txt(x, q[1] - 12 * f, q[2], { a: 'middle', c: 'p' });
            })
            .join('');
          return cabe ? l : '';
        },
      });
    };
    const de = (q, o) => (q ? (i) => q[o + i] : null),
      LAS = (q) => q && q[0].valores;
    const coste = (c) =>
      c.minutos < 120
        ? `${num(c.minutos)} minutos`
        : `${Math.floor(c.minutos / 60)} horas y ${c.minutos % 60} minutos`;

    // ================= la entrada: cuatro exámenes, con su ingeniería y sin ella =================
    const DEP = [],
      dato = (ia, f) => {
        try {
          const d = f(DT[ia]);
          if (d) DEP.push({ ia, ...d });
        } catch (e) {}
      };
    dato('crece', (D) => {
      const c = D.ensayoLee,
        nm = D.casos?.nombres,
        re = D.casos?.repeticiones || 64;
      return (
        c && {
          n: 'Escribe',
          a: c.valoresCon,
          b: c.valoresSin,
          falta: 'solo sabe crecer',
          fm: 'solo crecer',
          u: 'heridas y aún se reconocen',
          um: 'aguantan',
          caso: (k) =>
            `${/^.$/.test(nm[(k / re) | 0]) ? 'Letra ' + nm[(k / re) | 0] : nm[(k / re) | 0][0].toUpperCase() + nm[(k / re) | 0].slice(1)}, herida ${(k % re) + 1}<br>1.900 pasos después <b>${c.valoresCon[k] ? 'se reconoce' : 'no se reconoce'}</b><br>Si solo practicó crecer y no se duerme, <b>${c.valoresSin[k] ? 'se reconoce' : 'no se reconoce'}</b>`,
        }
      );
    });
    dato('cuerpo', (D) => {
      const d = D.volcada,
        v = d.umbral;
      return {
        n: 'Anda',
        a: d.con.map((x, k) => x >= v && d.conPie[k] >= d.pie),
        b: d.sin.map((x, k) => x >= v && d.sinPie[k] >= d.pie),
        falta: 'con el cable cortado',
        fm: 'sin cable',
        u: 'se levantan y andan',
        um: 'se levantan',
        caso: (k) =>
          `Cuerpo ${k + 1}, empieza volcado<br><b>${num(Math.max(0, d.con[k]), 2)} m/s</b>, de pie el ${num(d.conPie[k] * 100)} % del rato<br>Con el cable cortado, <b>${num(Math.max(0, d.sin[k]), 2)} m/s</b> y el ${num(d.sinPie[k] * 100)} %`,
      };
    });
    dato('dibujo', (D) => {
      const d = D.decisiones.find((q) => /memoria/i.test(q.decision));
      return (
        d && {
          n: 'Dibuja',
          a: Array(Math.round(d.con)).fill(1),
          b: Array.from({ length: Math.round(d.con) }, (_, i) => i < Math.round(d.sin)),
          falta: 'sin memoria',
          u: 'dibujos por segundo',
          solo: 1,
        }
      );
    });
    dato('decide', (D) => {
      const p = D.examen.pagina || D.examen.partidas;
      return {
        n: 'Caza',
        a: p.imaginando.map((x) => x != null),
        b: p.red_sola.map((x) => x != null),
        falta: 'sin imaginar',
        u: 'partidas ganadas',
        um: 'ganadas',
        caso: (k) => {
          const q = (x) => (x == null ? 'se le escapó' : `la cazó en ${num(x, 1)} s`);
          return `Partida ${k + 1}<br>Imaginando, <b>${q(p.imaginando[k])}</b><br>Sin imaginar, <b>${q(p.red_sola[k])}</b>`;
        },
      };
    });
    for (const d of DEP) {
      d.total = d.a.length;
      d.con = d.a.filter(Boolean).length;
      d.sin = d.b.filter(Boolean).length;
    }
    const depositos = (L, z, st, cual) => {
      const q = L.length,
        co = L.co || (z.grande || q === 3 ? q : 2),
        fi = Math.ceil(q / co),
        W = (z.x1 - z.x0) / co,
        H = (z.y1 - z.y0 - (z.grande ? 64 : 0)) / fi,
        al = H - (z.grande ? 12 : 62);
      let i = 0;
      st.d = [];
      L.forEach((d, k) => {
        const an = Math.min(W * (z.grande ? 0.78 : 0.86), z.grande ? 300 : 170),
          x0 = z.x0 + W * (k % co) + (z.grande ? 0 : 4),
          y0 = z.y0 + H * Math.floor(k / co) + al,
          c = Math.max(6, Math.round(Math.sqrt((d.total * an) / (al * 0.94)))),
          s = an / c,
          [l, color] = cual(d, k);
        st.d.push([x0, y0, W, d, l.filter(Boolean).length, i]);
        for (let j = 0; j < d.total; j++) {
          const cx = x0 + ((j % c) + 0.5) * s,
            cy = y0 - (Math.floor(j / c) + 0.5) * s;
          if (l[j]) pon(i, cx, cy, s * 0.4, color, 1, 1);
          else
            pon(
              i,
              cx,
              cy,
              s * 0.33,
              color === 'con' ? 'sin' : 'suave',
              color === 'con' ? 1 : 0.42,
              0,
            );
          i++;
        }
      });
      return i;
    };
    const casoDe = (i, st) => {
      for (const [, , , d, , i0] of st.d || [])
        if (i >= i0 && i < i0 + d.total) return d.caso?.(i - i0) || '';
    };
    escena({
      id: 'inicio',
      t: 'Quítales su ingeniería. Mira qué queda.',
      p: 'Son cuatro IA nuestras y sus exámenes. Cada luz es una prueba superada; en la que dibuja, un dibujo hecho en un segundo.'.replace(
        'Son cuatro',
        DEP.length < 4 ? 'Son tres' : 'Son cuatro',
      ),
      mandos: [
        {
          quita: ['Con su ingeniería', 'Sin ella'],
          pon: (v, st) => {
            st.s = v;
            R.forma();
          },
        },
        { boton: 'Examínalas tú', pon: () => R.ve('cierre') },
      ],
      forma(z, st) {
        return depositos(DEP, z, st, (d) => [st.s ? d.b : d.a, st.s ? 'sin' : 'con']);
      },
      dice: (i, st) => casoDe(i, st),
      pie:
        DEP[0]?.ia === 'crece' && DT.crece.cuatro
          ? (() =>
              `La que escribe: cada prueba le arranca un trozo a una forma. Aguanta si, 1.900 pasos después, se parece más a la suya que a las otras 35.${ancha() ? ' Recién heridas ya se reconocían 2.091. Lo que vuelve es la forma: el parecido sube de 0,60 a 0,80.' : ' Recién heridas, ya se reconocían 2.091: lo que sube es el parecido, de 0,60 a 0,80.'}`)(
              DT.crece.cuatro,
            )
          : '',
      ejes(z, st) {
        let s = '';
        for (const [x, y, w, d, v] of st.d || [])
          s +=
            txt(
              x,
              y + (z.grande ? 34 : 22),
              `${d.n}${st.s ? ', ' + ((!z.grande && d.fm) || d.falta) : ''}`,
              { c: 'g' },
            ) +
            txt(
              x,
              y + (z.grande ? 60 : 41),
              `${num(v)}${d.solo ? '' : ' de ' + num(d.total)}${z.grande && w < 200 ? '' : ' ' + (z.grande && w > 330 ? d.u : d.um || d.u)}`,
            ) +
            (z.grande && w < 200 ? txt(x, y + 80, d.solo ? 'por segundo' : d.um || d.u) : '');
        return s;
      },
      html: '<p class="baja" aria-hidden="true">Baja<i></i></p>',
    });

    // ================= el freno: un solo número, movido con el dedo, y la letra que nace con él
    // =================
    {
      const Q = DT.crece?.freno;
      if (Q && window.FRENO && typeof RED !== 'undefined') {
        const GR = Q.u.map((_, k) => media(Q.celulas[k].map((c, j) => c / Q.formas[j]))),
          BA = Q.u.reduce((a, u) => (Math.abs(u + 0.889) < Math.abs(a + 0.889) ? u : a)),
          v2 = (x) =>
            x
              .toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
              .replace('-', '−'),
          fijo = matchMedia('(prefers-reduced-motion:reduce)').matches,
          F0 = 2,
          F1 = 38,
          C0 = 4,
          C1 = 36,
          NC = 1600,
          mal = (k) => Q.blanco[k].reduce((a, b) => a + b, 0);
        const red = (l) => {
          const P = LAS(V.pesos()),
            i = [...RED.letras].indexOf(l),
            k = (RED.usadas || [...Array(46).keys()]).indexOf(i),
            NG = 49 * 128 + 16 * 128;
          return FRENO(P.slice(0, NG), {
            g: P.slice(NG + k * 128, NG + k * 128 + 128),
            sem: RED.sem[i],
          });
        };
        const BLF = [0.93, 0.97, 1],
          pon0 = (st, v) => {
            st.u = v;
            st.quieto = 0;
            st.pide = true;
          },
          GUION = [
            [4.5, -2.6],
            [9.5, -0.5],
            [14.5, -0.2],
            [19.5, -0.89],
          ];
        escena({
          ia: 'crece',
          id: 'freno',
          t: 'Un solo número engorda o adelgaza su letra.',
          p: ancha()
            ? 'El 6.204 es el umbral de un freno: una neurona que le pone tope a la luz de su propia célula. Arrástralo. Más suelto, la letra engorda. Más apretado, adelgaza y se apaga. De sus 128 umbrales, subidos un punto, solo este la apaga entera.'
            : 'El 6.204 le pone tope a la luz de cada célula. Más suelto, la letra engorda. Más apretado, adelgaza y se apaga.',
          mandos: [
            {
              rango: 'El 6.204',
              min: -3,
              max: 0,
              paso: 0.01,
              valor: -0.89,
              lee: (v) => `vale ${v2(v)}`,
              pon: (v, st) => {
                st.mano = true;
                pon0(st, v);
              },
            },
          ],
          entra(st) {
            st.L ??= 0;
            st.E ??= red(Q.letras[st.L]);
            st.mano = false;
            st.ta = 0;
            st.sem = (st.sem || 0) + 1;
            st.u = -0.89;
            st.E.pon(st.E.base);
            st.E.siembra(st.sem);
            st.ac = 0;
            st.n = -1;
            st.pide = false;
            const r = this.mandos[0].b;
            r.onpointerdown = r.onkeydown = () => {
              st.mano = true;
            };
            r.value = -0.89;
            r.parentNode.querySelector('output').textContent = `vale ${v2(-0.89)}`;
          },
          forma(z, st) {
            const g = z.grande,
              b = g && this.mandos[0].b?.getBoundingClientRect(),
              al = b && b.width > 200 && b.right < innerWidth * 0.6,
              Z = g
                ? [
                    Math.max(innerWidth * 0.5, al ? b.right + 36 : 0),
                    104,
                    innerWidth - 104,
                    innerHeight - 132,
                  ]
                : [z.x0, z.y0, z.x0 + (z.x1 - z.x0) * 0.5, z.y1 - 22],
              s = Math.min((Z[2] - Z[0]) / (C1 - C0), (Z[3] - Z[1]) / (F1 - F0)),
              x0 = (Z[0] + Z[2] - s * (C1 - C0)) / 2,
              y0 = g ? (Z[1] + Z[3] - s * (F1 - F0)) / 2 : Z[1];
            st.s = s;
            st.o = [x0, y0];
            let i = 0;
            for (let f = 0; f < 40; f++)
              for (let c = 0; c < 40; c++)
                pon(i++, x0 + (c - C0 + 0.5) * s, y0 + (f - F0 + 0.5) * s, 0.01, 'con', 0, 1);
            const K = g
              ? [
                  z.x0 + 4,
                  Math.max(z.y0 + 34, z.y1 - Math.min(210, z.y1 - z.y0 - 34)),
                  innerWidth * 0.43,
                  z.y1 - 26,
                ]
              : [z.x0 + (z.x1 - z.x0) * 0.56, z.y0 + 20, z.x1, z.y1 - 40];
            if (al) {
              K[0] = b.left + 14;
              K[2] = b.right - 14;
            }
            st.K = K;
            st.X = (u) => K[0] + ((u + 3) / 3) * (K[2] - K[0]);
            st.Y = (v) => K[3] - (v / 1.6) * (K[3] - K[1]);
            Q.u.forEach((u, k) =>
              pon(i++, st.X(u), st.Y(GR[k]), g ? 5 : 3.4, 'hielo', 0.9, mal(k) > Q.n * 2 ? 0 : 1),
            );
            st.m = i;
            pon(i++, st.X(st.u), st.Y(Math.min(1.6, st.gr ?? 1)), g ? 8 : 5.5, BLF);
            return i;
          },
          vive(t, z, st, dt) {
            const E = st.E,
              M = R.M;
            if (!E || !st.o) return;
            if (!st.mano && !fijo) {
              const a = st.ta;
              st.ta += dt;
              for (const [q, v] of GUION) if (a < q && st.ta >= q) st.va = [st.u, v, 0];
              if (st.va) {
                const w = st.va;
                w[2] = Math.min(1, w[2] + dt / 0.9);
                const e = w[2] * w[2] * (3 - 2 * w[2]),
                  v = w[0] + (w[1] - w[0]) * e,
                  r = this.mandos[0].b;
                pon0(st, v);
                r.value = v;
                r.parentNode.querySelector('output').textContent = `vale ${v2(v)}`;
                if (w[2] >= 1) st.va = null;
              }
            } else st.va = null;
            st.quieto += dt;
            if (st.pide && st.quieto > 0.14 && !st.va) {
              st.pide = false;
              E.pon(Math.abs(st.u + 0.89) < 0.006 ? E.base : st.u);
              E.siembra(++st.sem);
              st.ac = 0;
            }
            st.ac = Math.min(4, (st.ac || 0) + dt * (E.t < 90 ? 34 : 16));
            const t0 = performance.now();
            let hizo = false;
            if (!fijo)
              while (st.ac >= 1 && performance.now() - t0 < 9) {
                st.ac--;
                if (E.t < 700) {
                  E.paso();
                  hizo = true;
                }
              }
            else {
              while (E.t < 100 && performance.now() - t0 < 14) E.paso();
              if (E.t < 100) {
                st.n = -1;
                return;
              }
              hizo = true;
            }
            let i = 0,
              n = 0;
            const s = st.s,
              A = R.COLOR.con,
              B = R.COLOR.hielo,
              N = R.COLOR.brasa,
              S = R.COLOR.sin;
            const H1 = (st.H1 ??= new Float32Array(1600));
            for (let f = 0; f < 40; f++)
              for (let c = 0; c < 40; c++, i++) {
                const q = (f + 1) * E.R + c + 1,
                  l = E.x[q * 16],
                  a = l < 0 ? 0 : l > 1 ? 1 : l,
                  w = (H1[i] +=
                    ((E.re[q] ? Math.min(1, E.h[q] / 0.15) : 0) - H1[i]) * (fijo ? 1 : 0.2)),
                  k = Math.min(1, 0.25 + 0.6 * a);
                if (l > 0.5) n++;
                M.r[i] = s * (0.08 + 0.38 * a);
                M.a[i] = a < 0.04 ? 0 : 0.2 + 0.8 * a;
                M.R[i] = A[0] + (B[0] - A[0]) * k * 0.5;
                M.G[i] = A[1] + (B[1] - A[1]) * k * 0.5;
                M.B[i] = A[2] + (B[2] - A[2]) * k * 0.5;
                if (w > 0.02) {
                  M.R[i] += (S[0] - M.R[i]) * w;
                  M.G[i] += (S[1] - M.G[i]) * w;
                  M.B[i] += (S[2] - M.B[i]) * w;
                }
              }
            if (E.t <= 100) st.gr = n / Q.formas[st.L];
            M.x[st.m] = st.X(st.u);
            M.y[st.m] = st.Y(Math.min(1.6, st.gr ?? 0));
            if (n !== st.n && (hizo || st.n < 0)) {
              st.n = n;
              return true;
            }
          },
          ejes(z, st) {
            if (!st.K) return '';
            const g = z.grande,
              K = st.K,
              x = st.X(BA),
              yb = K[3] + (g ? 20 : 14),
              cx = st.o[0] + (st.s * (C1 - C0)) / 2,
              ab = st.o[1] + st.s * (40 - F0) - (g ? 8 : 2);
            let o =
              raya(K[0], K[3], K[2], K[3]) +
              `<line class="b" x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${(K[1] - 2).toFixed(1)}" y2="${K[3]}" stroke-dasharray="3 6"/>` +
              txt(
                x + (g ? 8 : -5),
                K[1] + (g ? 10 : 6),
                g ? 'donde lo dejó el entrenamiento' : 'así quedó',
                { c: 'p', a: g ? 'start' : 'end' },
              ) +
              (g ? txt(K[0] - 9, st.Y(1) + 4, '1', { c: 'p', a: 'end' }) : '') +
              txt(K[0], yb, g ? 'freno suelto' : 'suelto', { c: 'p' }) +
              txt(K[2], yb, g ? 'freno apretado' : 'apretado', { c: 'p', a: 'end' }) +
              txt(
                K[0],
                K[1] - (g ? 14 : 12),
                g ? 'Lo gruesas que salen «e», «r», «c» y «l»' : 'Grosor',
                { c: g ? '' : 'p' },
              );
            const E = st.E;
            return (
              o +
              txt(
                cx,
                Math.min(ab + (g ? 26 : 12), z.y1 + (g ? 40 : 6)),
                st.n > 0 || E.t < 30
                  ? `${num(Math.max(0, st.n))} ${st.n === 1 ? 'célula encendida' : 'células encendidas'}`
                  : 'Ninguna pasa de media luz',
                { a: 'middle', c: g ? '' : 'p' },
              )
            );
          },
          dice(i, st) {
            const E = st.E;
            if (i < NC) {
              const f = Math.floor(i / 40),
                c = i % 40,
                q = (f + 1) * E.R + c + 1,
                l = E.x[q * 16];
              return l > 0.1
                ? `Su luz, <b>${v2(l)}</b>${!E.re[q] ? '<br>Dormida: ya no cambia' : E.h[q] > 0.005 ? `<br>Cuando le toca, el freno le quita ${v2(E.h[q] * -E.peso)}` : '<br>El freno, callado'}`
                : '';
            }
            const k = i - NC;
            if (k >= Q.u.length) return 'La tuya, ahora';
            return `Si vale <b>${v2(Q.u[k])}</b><br>${mal(k) === Q.n * 4 ? 'ninguna pasa de media luz' : `sale con ${num(100 * GR[k])} de cada 100 células de su forma`}`;
          },
          puntero(x, y, st, tipo, z) {
            if (tipo !== 'click' || !st.o) return;
            const s = st.s;
            if (
              x > st.o[0] &&
              x < st.o[0] + s * (C1 - C0) &&
              y > st.o[1] &&
              y < st.o[1] + s * (F1 - F0)
            ) {
              st.L = (st.L + 1) % Q.letras.length;
              st.E = red(Q.letras[st.L]);
              st.mano = true;
              st.E.pon(Math.abs(st.u + 0.89) < 0.006 ? st.E.base : st.u);
              st.E.siembra(++st.sem);
              st.ac = 0;
              st.n = -1;
            }
          },
          pie: ancha()
            ? `En naranja, las que están frenando, hasta que se duermen. Encendida es la que pasa de media luz. La letra crece ahora, en tu aparato; tócala y sale otra. Cada luz de la curva es la media de ${Q.n * 4} letras: donde más se parecen a su forma es donde lo dejó el entrenamiento.`
            : 'En naranja, las que están frenando, hasta que se duermen. Crece ahora, en tu aparato. Tócala y sale otra.',
          tabla: () =>
            `<h3>Un número, el grosor y el parecido</h3><p>Solo se cambia el número 6.204. Cada letra nace de una célula, ${Q.n} veces por valor, y se mide a los 100 pasos. Encendida es la célula que pasa de media luz, 0,5. El grosor son sus células encendidas entre las de su forma. La luz es la media dentro de la forma, con ocho siembras más de cada letra.</p>${tabla(
              ['El 6.204 vale', 'Grosor', 'Luz', 'Parecido', `Ninguna encendida, de ${Q.n * 4}`],
              Q.u.map((u, k) => [
                v2(u) + (u === BA ? '<br><small>el suyo</small>' : ''),
                v2(GR[k]),
                v2(Q.luz[k]),
                v2(media(Q.parecido[k])),
                mal(k),
              ]),
            )}<h4>Con las 36 formas</h4><p>${Q.treinta.n} veces cada una. En las 36 pasa lo mismo: al subir el número, la forma adelgaza.</p>${tabla(
              ['El 6.204 vale', 'Grosor', `Sin encenderse, de ${36 * Q.treinta.n}`],
              Q.treinta.u.map((u, k) => [v2(u), v2(Q.treinta.grosor[k]), Q.treinta.blanco[k]]),
            )}<h4>Por qué</h4><p>El freno es una neurona que escucha, sobre todo, la luz de su propia célula. Cuando salta, se la resta, ${v2(0.8755)} por cada unidad que aprieta, y le cambia además los otros quince números. Su umbral hace de tope de luz: cuanto más negativo, más luz deja pasar antes de saltar, y el trazo engorda. Entre −0,40 y −0,30 el tope baja de la mitad: la silueta sigue ahí, tenue, pero casi ninguna célula pasa de media luz. La luz baja poco a poco; lo que cae deprisa es la cuenta de encendidas.</p><h4>¿Y los otros?</h4><p>Movimos los 128 umbrales, uno a uno. Otros 40 también engordan la letra un 25 % o más sin que deje de parecerse, y el 6.205 y el 6.244 también la adelgazan. Subiéndolos un punto, solo el 6.204 la apaga entera.</p>`,
        });
      }
    }

    // ================= el marcador: contra quién se midió cada una, quién gana y dónde pierde
    // =================
    {
      const c = DT.crece?.cuatro,
        g = DT.google?.nombres,
        q = DT.decide?.grande,
        cien = (a, b) => Math.round((100 * a) / b),
        de = (l) => cien(l[0], l[1]),
        // «Anda» sale de la misma casilla con la que se abre su pantalla: bloques, en tres patas
        t = ((T) => {
          const v = T?.clases.find((k) => k.id === 'bloques')?.u[
              T.durezas.indexOf(T.principal)
            ]?.[3],
            n = (s) => s.match(/../g).filter((x) => parseInt(x, 36) - 648 >= T.meta / 0.05).length;
          return v && { ella: n(v.red), otra: n(v.regla), n: T.casos, k: T.casillas };
        })(DT.cuerpo?.terreno);
      if (c && t && g && q?.filas) {
        const F = [
          {
            n: 'Escribe',
            que: 'Se la reconoce tras una herida',
            a: cien(c[0].seLee, c[0].casos),
            b: cien(c[2].seLee, c[2].casos),
            c: [c[0].seLee, c[2].seLee, c[0].casos],
            r: 'otra nuestra: solo creció',
            rm: 'la que solo creció',
            p: [
              'Recién herida ya son 91: luego',
              'se parece más. Y tras doce',
              'heridas seguidas, son 32.',
            ],
            m: 'Se la reconoce tras una herida. Contra otra que solo creció',
            pm: 'Recién herida ya son 91. Y tras doce seguidas, 32.',
            va: 'rota',
          },
          {
            n: 'Anda',
            que: 'Cruza bloques en tres patas',
            a: cien(t.ella, t.n),
            b: cien(t.otra, t.n),
            c: [t.ella, t.otra, t.n],
            r: 'una fórmula con reflejos',
            rm: 'una fórmula',
            p: [
              'En llano corre más una fórmula.',
              `De ${t.k.red + t.k.regla + t.k.empate} casos en suelo roto, ella`,
              `gana ${t.k.red}, pierde ${t.k.regla} y empatan ${t.k.empate}.`,
            ],
            m: 'Cruza bloques en tres patas. Contra una fórmula',
            pm: `En llano corre más la otra. En roto, ${t.k.red} a ${t.k.regla} y ${t.k.empate} empates.`,
            va: 'roto',
          },
          {
            n: 'Dibuja',
            que: 'Se entiende, eligiendo entre 48',
            a: de(g.entre48.nuestra),
            b: de(g.entre48.suya),
            c: [g.entre48.nuestra[0], g.entre48.suya[0], g.entre48.suya[1]],
            r: 'sketch-rnn, de Google, 2017',
            rm: 'Google, 2017',
            p: [
              `Con un solo intento, empatan:`,
              `${de(g.uno.nuestra)} a ${de(g.uno.suya)}. Gana porque elige`,
              'mejor, no porque dibuje mejor.',
            ],
            m: 'Dibuja y elige entre 48. Contra la de Google de 2017',
            pm: `Según revisores de IA. Con un intento, empatan: ${de(g.uno.nuestra)} a ${de(g.uno.suya)}.`,
            va: 'google',
          },
          {
            n: 'Caza',
            que: 'Atrapa en el mundo grande',
            a: cien(q.filas[0].gana, q.de),
            b: cien(q.filas[1].gana, q.de),
            c: [q.filas[0].gana, q.filas[1].gana, q.de],
            r: 'nuestra mejor regla a mano',
            rm: 'nuestra mejor regla',
            p: [
              'En el pequeño, una regla casi',
              'la iguala. En uno aún mayor gana',
              'la regla: 9 a 1, de 32 partidas.',
            ],
            m: 'Caza en el mundo grande. Contra nuestra mejor regla',
            pm: 'En uno todavía mayor gana la regla: 9 a 1, de 32 partidas.',
            va: 'grande',
          },
        ];
        escena({
          id: 'marcador',
          techo: 0.2,
          t: 'Contra quién se han medido. Y dónde pierden.',
          p: ancha()
            ? 'Cada una hace la prueba con un rival al lado. Cada luz es una de cada cien veces que lo consigue.'
            : '',
          ley: [
            ['', 'la nuestra, de cada 100 veces'],
            ['s', 'el rival'],
          ],
          // tres columnas si caben; si no (móvil, tableta de pie), la frase encima, las dos barras
          // a lo ancho y el «pero» debajo
          forma(z, st) {
            const g = (st.g = z.grande && innerWidth >= 1000),
              me = (st.me = z.grande && !g),
              la = innerWidth < 1180 ? 168 : 250,
              H = Math.min(
                g ? (innerWidth >= 1600 ? 150 : 110) : me ? 168 : 100,
                (z.y1 - z.y0 + (g ? 34 : me ? 20 : -4)) / F.length,
              ),
              x0 = z.x0 + (g ? Math.min(290, (z.x1 - z.x0) * 0.26) : 0),
              an = g
                ? Math.min(Math.max(430, innerWidth * 0.33), innerWidth - 90 - 236 - la - 26 - x0)
                : z.x1 - z.x0 - (me ? 64 : 34),
              hu = g ? Math.min(20, H * 0.2) : me ? 8 : H < 67 ? 3 : 6,
              s = Math.min(an / 50, me ? (H - 66) / 4 : 99);
            let i = 0;
            st.f = [];
            F.forEach((f, k) => {
              const y = z.y0 + H * k + (g ? 14 : me ? 26 : 18);
              st.f.push([y, H, x0, s * 50, s, hu, la]);
              [f.a, f.b].forEach((v, j) => {
                for (let q = 0; q < 100; q++) {
                  const si = q < v;
                  pon(
                    i++,
                    x0 + (Math.floor(q / 2) + 0.5) * s,
                    y + j * (2 * s + hu) + ((q % 2) + 0.5) * s,
                    s * (si ? 0.4 : 0.27),
                    si ? (j ? 'sin' : 'con') : 'suave',
                    si ? 1 : 0.34,
                    si ? 1 : 0,
                  );
                }
              });
            });
            return i;
          },
          ejes(z, st) {
            const g = st.g,
              me = st.me;
            let o = '';
            (st.f || []).forEach(([y, H, x0, an, s, hu, la], k) => {
              const f = F[k],
                y1 = y + s * 1.5,
                y2 = y + 2 * s + hu + s * 1.5;
              if (g) {
                o +=
                  txt(z.x0, y + 9, f.n, { c: 'g' }) +
                  txt(z.x0, y + 32, f.que) +
                  txt(x0 + an + 14, y1 + 7, f.a, { c: 'nu' }) +
                  txt(x0 + an + 56, y1 + 4, 'la nuestra') +
                  txt(x0 + an + 14, y2 + 4, f.b, { c: 'nr' }) +
                  txt(x0 + an + (la < 200 ? 46 : 56), y2 + 2, la < 200 ? f.rm : f.r);
                const xp = x0 + an + 26 + la;
                if (!k) o += txt(xp, y - 20, 'Dónde pierde o empata', { c: 'g' });
                f.p.forEach((l, q) => (o += txt(xp, y + 9 + q * 20, l)));
              } else {
                const c = me ? '' : 'p';
                o +=
                  txt(z.x0, y - (me ? 9 : 6), me && !f.m.startsWith(f.n) ? `${f.n}. ${f.m}` : f.m, {
                    c,
                  }) +
                  txt(x0 + an + 10, y1 + (me ? 6 : 1), f.a, { c: me ? 'nu' : 'pu' }) +
                  txt(x0 + an + 10, y2 + (me ? 4 : 1), f.b, { c: me ? 'nr' : 'pr' }) +
                  txt(z.x0, y + 4 * s + hu + (me ? 21 : 12), f.pm, { c });
              }
            });
            return o;
          },
          dice(i) {
            const f = F[Math.floor(i / 200)],
              j = Math.floor(i / 100) % 2;
            return f
              ? `${f.n}, ${j ? f.r : 'la nuestra'}: <b>${j ? f.b : f.a}</b> de cada 100`
              : '';
          },
          puntero(x, y, st, tipo) {
            if (tipo !== 'click') return;
            const k = (st.f || []).findIndex((q) => y >= q[0] - 22 && y < q[0] - 22 + q[1]);
            if (k >= 0) R.ve(F[k].va);
          },
          pie: ancha()
            ? 'Toca una y verás su prueba. Son cuatro pruebas distintas: los números no se comparan entre filas. En «Escribe» no hay rival de fuera, es otra red nuestra. Los de «Dibuja» los dan revisores de IA que ponen nombre a ciegas.'
            : 'Toca una y verás su prueba. En la que dibuja puntúan revisores de IA, a ciegas. En la que escribe no hay rival de fuera: es otra red nuestra.',
          tabla: () =>
            `<h3>Contra quién se han medido</h3>${tabla(
              ['De cada 100 veces', 'La nuestra', 'El rival'],
              F.map((f) => [
                `${f.n}. ${f.que}<br><small>${f.p.join(' ')}</small>`,
                `${f.a}<br><small>${num(f.c[0])} de ${num(f.c[2])}</small>`,
                `${f.b}<br><small>${num(f.c[1])} de ${num(f.c[2])}, ${f.r}</small>`,
              ]),
            )}<p>«Escribe»: las dos llevan la regla de dormirse; la única diferencia es que la rival no practicó durar ni curarse. «Anda»: los bloques de su pantalla, de hasta 25 cm. En la carrera de la película, que es otra prueba y el suelo donde más gana, ella llega ${DT.cuerpo.terreno.cien?.[0]} y la fórmula, ${DT.cuerpo.terreno.cien?.[1]}. De los ${t.k.empate} casos en que empatan, en 21 no cruza nadie. «Dibuja»: elegir entre 48 mejora a la nuestra y no a la de Google. Contra un solo intento de la de Google, que es su mejor forma, la nuestra gana 85 a 74. «Caza»: en el mundo pequeño, la mejor regla gana 476 partidas de 480 y la red, 479.</p>`,
        });
      }
    }
    // ================= el cuaderno: todos los entrenamientos, también los que no salieron
    // =================
    const CD = DT.cuaderno;
    if (CD?.entrenamientos?.length) {
      const E = CD.entrenamientos,
        IA = ['crece', 'cuerpo', 'dibujo', 'decide'],
        NI = { crece: 'Escribe', cuerpo: 'Anda', dibujo: 'Dibuja', decide: 'Caza' },
        PA = {
          obra: ['con', 'Llegó a la obra'],
          control: ['hielo', 'Para comparar'],
          tirado: ['sin', 'A la basura'],
        },
        hora = (m) => {
          const t = 16 * 60 + Math.round(m);
          return `${((t / 60) | 0) % 24}:${String(t % 60).padStart(2, '0')}`;
        };
      const abreE = (e) =>
        R.panel({
          tabla: () =>
            `<h3>${esc(e.frase).replace(/ %/g, '\u00a0%')}</h3><p>${NI[e.ia]}. ${PA[e.papel][1]}. ${e.ini != null ? `Empezó a las ${hora(e.ini)}. ` : ''}Duró ${num(e.dura, 1)} minutos.</p>${
              e.y.length > 1
                ? tabla(
                    ['Minuto', esc(e.mide)],
                    e.x.map((x, i) => [num(x, 1), num(e.y[i], e.mejor === 'bajo' ? 4 : 1)]),
                  )
                : ''
            }<h4>Su registro, tal cual</h4><pre class="cod" style="white-space:pre-wrap;font-size:13px">${esc((e.extracto || []).join('\n'))}</pre>`,
        });
      escena({
        id: 'cuaderno',
        t: `${CD.totales.total} intentos en 40 horas. ${CD.totales.porPapel.tirado.total} acabaron en la basura.`,
        p: 'Este es el cuaderno: cada curva es una red aprendiendo de verdad, o un tramo de ella. Toca una y verás qué probamos y su registro.',
        ley: [
          ['', 'llegó a la obra'],
          ['h', 'para comparar'],
          ['s', 'a la basura'],
        ],
        forma(z, st) {
          const iz = z.grande ? 150 : 0,
            co = z.grande ? 17 : 9,
            G = IA.map((n) => E.filter((e) => e.ia === n)),
            filas = G.map((g) => Math.max(z.grande ? 1.5 : 1, Math.ceil(g.length / co))),
            hu = z.grande ? 10 : 19,
            W = (z.x1 - z.x0 - iz) / co,
            H = (z.y1 - z.y0 + (z.grande ? 40 : 10) - hu * 4) / filas.reduce((a, b) => a + b, 0);
          let y = z.y0 - (z.grande ? 6 : 0),
            i = 0;
          st.c = [];
          st.g = [];
          st.l = [];
          G.forEach((g, k) => {
            y += hu;
            st.g.push([z.x0, y + (z.grande ? Math.min(H, 60) * 0.5 : -7), IA[k], g.length]);
            g.forEach((e, j) => {
              const x0 = z.x0 + iz + W * (j % co),
                y0 = y + H * Math.floor(j / co),
                an = W - (z.grande ? 18 : 9),
                al = H - (z.grande ? 20 : 1);
              let a = Math.min(...e.y),
                b = Math.max(...e.y);
              if (e.mejor === 'bajo') {
                a = Math.log(a);
                b = Math.log(b);
              } else if (/%|cada 100/.test(e.mide)) {
                a = 0;
                b = 100;
              }
              const T = e.x.at(-1) || 1;
              st.c.push([x0, y0, W, H, e]);
              const li = [];
              e.y.forEach((v, q) => {
                const w = e.mejor === 'bajo' ? Math.log(v) : v,
                  X =
                    x0 +
                    (e.y.length > 1 ? (an * (e.x[q] - e.x[0])) / (T - e.x[0] || 1) : an / 2) +
                    3,
                  Y = y0 + al - (al - (z.grande ? 4 : 1)) * (b > a ? (w - a) / (b - a) : 0.5);
                li.push(X.toFixed(1) + ' ' + Y.toFixed(1));
                pon(i++, X, Y, z.grande ? 1.7 : 1.2, PA[e.papel][0]);
              });
              st.l.push([li.join('L'), e.papel[0]]);
            });
            y += H * filas[k];
          });
          return i;
        },
        ejes(z, st) {
          return (
            st.l.map(([d, c]) => `<path d="M${d}" class="l${c}"/>`).join('') +
            st.g
              .map(([x, y, n, c]) =>
                z.grande
                  ? txt(x, y, NI[n], { c: 'g' }) + txt(x, y + 22, `${c} intentos`)
                  : txt(x, y, `${NI[n]}, ${c} intentos`),
              )
              .join('') +
            (st.sel
              ? `<rect x="${st.sel[0] - 6}" y="${st.sel[1] - 6}" width="${st.sel[2] - 4}" height="${st.sel[3] - 2}" fill="none" stroke="#4d62a8"/>`
              : '')
          );
        },
        puntero(x, y, st, tipo) {
          let c,
            cd = innerWidth <= 700 ? 24 : 0.5;
          for (const q of st.c || []) {
            const l = Math.hypot(
              Math.max(q[0] - 6 - x, 0, x - q[0] - q[2] + 6),
              Math.max(q[1] - 6 - y, 0, y - q[1] - q[3] + 6),
            );
            if (l < cd) {
              cd = l;
              c = q;
            }
          }
          if (c !== st.sel) {
            st.sel = c;
            R.ejes();
          }
          R.rotulo(
            c
              ? `<b>${esc(c[4].frase)}</b><br>${num(c[4].dura, 1)} minutos. ${PA[c[4].papel][1]}.`
              : '',
            c ? c[0] + c[2] / 2 : 0,
            c ? c[1] - 4 : 0,
            c ? c[1] + c[3] : 0,
          );
          if (tipo === 'click' && c) abreE(c[4]);
        },
        pie: `Sumando lo que duró cada una, ${num(CD.totales.minutos / 60, 1)} horas. Algunas corrieron a la vez. Sin tarjeta gráfica.`,
      });
    }

    // ================= la que escribe =================
    const L = DT.crece;
    hecha('crece', {
      t: `${num(V.NP || 8320)} números comunes y 128 por letra.`,
      p: `Esta es la red entera, ${num((V.NP || 8320) + 128 * ((RED?.usadas?.length || 36) + (window.PLACAS ? 9 : 0)))} números: cada luz es uno. Todas las células llevan la misma receta y ninguna sabe qué parte le toca.`,
      filas: [
        ['Recibe', 'lo que llevan ella y sus ocho vecinas'],
        ['Decide', 'cuánto cambia en el siguiente paso'],
        [
          'Aprendió',
          'creciendo miles de veces desde una célula y comparándose con la letra. El programa que la entrena es nuestro',
        ],
        [
          'Le dimos hecho',
          'qué letra toca, dónde empieza y hasta dónde llega cada placa del logotipo. En el final, el sitio de cada luz: ella decide cuáles se encienden',
        ],
      ],
      col: (q, g) => {
        const w = LAS(q),
          n = w ? (w.length - 8320) / 128 : 46;
        return [
          [
            {
              t: 'lo que nota',
              n: 6272,
              c: 49,
              v: w && ((i) => w[(i % 49) * 128 + ((i / 49) | 0)]),
            },
          ],
          [
            {
              t: 'cambia',
              n: 2048,
              c: 16,
              v: w && ((i) => w[6272 + ((i / 16) | 0) * 16 + (i % 16)]),
            },
          ],
          [
            {
              t: g ? 'una columna por letra' : 'su letra',
              n: n * 128,
              c: n,
              v: w && ((i) => w[8320 + (i % n) * 128 + ((i / n) | 0)]),
            },
          ],
        ];
      },
    });
    if (L?.hitos?.length) {
      const des = (g) => {
          const b = atob(g),
            l = [];
          for (let i = 0; i < b.length; i++) {
            const v = b.charCodeAt(i);
            if (v >> 4) l.push([i % 40, (i / 40) | 0, (v >> 4) / 15, (v & 15) / 15]);
          }
          return l;
        },
        HI = L.hitos.map((h) => ({ v: h.v, l: des(h.g) })),
        RG = L.registro,
        NOM = { nada: 'Solo crecer', memoria: 'Crecer y durar', todo: 'Crecer, durar y rehacerse' },
        VI = L.vidas
          .filter((v, _, t) => v.vueltas >= 0.99 * Math.max(...t.map((q) => q.vueltas)))
          .map((v) => ({ ...v, pasos: v.pasos.map((q) => ({ ...q, l: des(q.g) })) }));
      const T3 = L.tercera?.filas;
      const tabL = () =>
        `<h3>La que escribe</h3>${
          L.examen
            ? `<p>${esc(L.examen.condiciones)}</p>${tabla(
                ['Caso', 'Parecido medio', 'Llegan a 0,90', 'Se reconocen'],
                L.examen.filas.map((f) => [
                  esc(f.que),
                  num(f.valor, 2),
                  `${num(f.bien)}\u00a0de\u00a0${num(f.casos)}`,
                  f.seLee ? num(f.seLee) : /^Recién herida/.test(f.que) ? '2.091' : '',
                ]),
              )}${ficha({ ...L, frase: '' }).replace('<h3></h3>', '')}`
            : ''
        }${
          L.cuatro
            ? `<h4>Curarse y dormirse, por separado</h4>${tabla(
                [
                  'Red',
                  'Repone de lo arrancado',
                  'Parecido 100 pasos después',
                  'Parecido 1.900 después',
                  'Casi idénticas al final',
                  'Aún se reconoce',
                  'Parecido sin tocarla',
                ],
                L.cuatro.map((f) => [
                  f.que,
                  num(f.repuesto * 100) + ' %',
                  num(f.parecido200, 2),
                  num(f.parecido2000, 2),
                  `${num(f.bien2000)}\u00a0de\u00a0${num(f.casos)}`,
                  num(f.seLee),
                  num(f.sinTocar, 2),
                ]),
              )}<p>Dormirse no lo ha aprendido la red: es una regla de pocas líneas, la misma para todas las células, y está escrita en su código. Nadie les avisa de la herida: la célula cuya luz da un salto se despierta sola y despierta a sus vecinas. Los 90 pasos, el salto de 0,3 y el uno por célula se eligieron con otras heridas. Antes las avisábamos, y aguantaban 2.161.</p>`
            : ''
        }${
          T3
            ? `<h4>${esc(L.tercera.que)}</h4>${tabla(
                [
                  'Red',
                  'Parecido 100 pasos después',
                  'Parecido 1.900 después',
                  'Aún se reconoce',
                  'Repone de lo arrancado',
                  'Parecido sin tocarla',
                ],
                T3.map((f) => [
                  f.que,
                  num(f.parecido100, 2),
                  num(f.parecido2000, 2),
                  num(f.seReconoce) + ' %',
                  num(f.repuesto * 100) +
                    ' %' +
                    (f.red === 'nada' ? ', pero crece también fuera' : ''),
                  num(f.sinTocar2000, 2),
                ]),
              )}<p>La tercera, repetida entera otras dos veces desde cero, con otras semillas y las mismas 2.304 heridas: 0,77 y 0,77 de parecido 100 pasos después; 0,70 y 0,71 a los 1.900. Al final se reconocían 2.038 y 2.028; en la primera, 1.870. La de la página sale de esa primera.</p>`
            : ''
        }<h4>Parecido del logotipo con el de verdad, según los pasos vividos</h4><p>Un ejemplo por red, con el logotipo en una pieza. En el paso 100 se le hace una herida.</p>${tabla(
          ['Red', ...VI[0].pasos.filter((q) => q.iou != null).map((q) => num(q.p))],
          VI.map((v) => [
            NOM[v.red],
            ...v.pasos.filter((q) => q.iou != null).map((q) => num(q.iou * 100) + ' %'),
          ]),
        )}`;
      const celulas = (l, x, y, s, i, c) => {
        for (const [a, b, o, t] of l)
          pon(
            i++,
            x + (a + 0.5) * s,
            y + (b + 0.5) * s,
            Math.max(0.7, s * 0.46 * (0.35 + 0.65 * o)),
            c || [0.02 + 0.3 * t, 0.16 + 0.62 * t, 0.62 + 0.35 * t],
            o < 0.5 ? 0.5 * o + 0.06 : 1,
          );
        return i;
      };
      const quien = (z) =>
        z.grande ? HI : HI.filter((_, k) => k % 2 || k === HI.length - 1).slice(-6);
      escena({
        ia: 'crece',
        id: 'aprende-letra',
        t: 'Así fue aprendiendo, vuelta a vuelta.',
        p: 'El mismo dibujo, el logotipo en una pieza, hecho desde una sola célula con los números que tenía en cada momento de su entrenamiento. Nunca le salió del todo.',
        forma(z, st) {
          const q = quien(z),
            W = z.x1 - z.x0,
            co = q.length,
            s = Math.min(W / co / 42, ((z.y1 - z.y0) * 0.52) / 42),
            al = s * 40;
          let i = 0;
          st.p = [];
          q.forEach((h, k) => {
            const x = z.x0 + (W * ((k % co) + 0.5)) / co - s * 20,
              y = z.y0 + Math.floor(k / co) * (al + 26);
            st.p.push([x + s * 20, y + al, h.v]);
            i = celulas(h.l, x, y, s, i);
          });
          const y0 = z.y1 - 24,
            y1 = z.y0 + al + (z.grande ? 70 : 62),
            m = RG.x.at(-1),
            X = (v) => z.x0 + 44 + (W - 50) * Math.sqrt(v / m),
            Y = (e) => y1 + (y0 - y1) * lim(-Math.log10(e / 0.13) / Math.log10(0.13 / 0.008), 0, 1);
          st.X = X;
          st.Y = Y;
          st.b = i;
          st.m = m;
          RG.x.forEach((v, k) => pon(i++, X(v), Y(RG.c[k]), z.grande ? 2.6 : 1.9, 'con'));
          return i;
        },
        ejes(z, st) {
          let s = '';
          for (const [x, y, v] of st.p)
            s += txt(x, y + 18, num(v), { a: 'middle', c: z.grande ? 'g' : '' });
          for (const e of z.grande ? [0.1, 0.03, 0.01] : [0.1, 0.01])
            s +=
              txt(st.X(0) - 8, st.Y(e) + 5, num(e, 2), { a: 'end' }) +
              raya(st.X(0), st.Y(e), z.x1, st.Y(e));
          for (const v of z.grande ? [1000, 5000, 10000, 20000, 30000] : [5000, 30000])
            if (v <= st.m)
              s += txt(z.grande ? st.X(v) : Math.min(z.x1, st.X(v) + 20), z.y1 - 4, num(v), {
                a: z.grande ? 'middle' : 'end',
              });
          return (
            s +
            txt(st.X(0), z.y1 - 4, 'vueltas') +
            txt(z.x1, st.Y(0.1) - 9, 'error por célula, según avanza el entrenamiento', {
              a: 'end',
            })
          );
        },
        dice(i, st) {
          const k = i - st.b;
          return k >= 0 && k < RG.x.length
            ? `Vuelta ${num(RG.x[k])}<br>Error <b>${num(RG.c[k], 4)}</b>`
            : '';
        },
        tabla: tabL,
      });
      // qué pasa al apagar cada número, y cuántos puede perder a la vez. Una columna por neurona;
      // la palabra, tres veces
      if (L.uno) {
        const Q = L.uno,
          US = Q.sobran - Q.deOtras,
          O1 = Q.oficial,
          by = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)),
          da = by(Q.dano),
          so = by(Q.sobra),
          puede = (i) => (so[i >> 3] >> (7 - (i % 8))) & 1,
          LE = Q.dibujos.map((f) => f.map((g) => des(g).filter((c) => c[2] > 0.45))),
          BO = LE[0].map((l) => [Math.min(...l.map((c) => c[0])), Math.max(...l.map((c) => c[0]))]),
          OR5 = [0, 1, 2, 0, 3],
          AN = OR5.reduce((a, k) => a + BO[k][1] - BO[k][0] + 4, -3),
          FB = [
            [48, 'lo que nota'],
            [1, 'umbral'],
            [16, 'cambia'],
            [4, 'sus cuatro letras'],
          ],
          nu = (i) => 1 + (i < 8320 ? i : i + 32 * 128),
          v2 = (x) =>
            x.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
          fra = ['Con todos', `Sin ${num(US)}`, `Sin el ${num(Q.uno + 1)}`],
          palabra = (f, x, y, s, i, fantasma) => {
            let X = x;
            for (const k of OR5) {
              i = celulas(LE[f][k], X - BO[k][0] * s, y - 2 * s, s, i, fantasma);
              X += (BO[k][1] - BO[k][0] + 4) * s;
            }
            return i;
          };
        escena({
          ia: 'crece',
          id: 'uno',
          lado: 1,
          t: `Sin ${num(US)} de los que usa, aún sale «ercel». Sin uno solo, no.`,
          p: `Apagamos, uno a uno, los ${num(Q.cuantos)} que usa para «ercel». Casi todos dan igual; ${Q.duelen} la estropean. El ${num(Q.uno + 1)} es el que le mantiene suelto el freno de la luz, y ese freno lo inventó ella.${ancha() ? ' Otras dos redes, entrenadas desde cero, inventaron el suyo.' : ''}`,
          mandos: [
            {
              quita: ['Lo que duele cada uno', 'Sin los que puede perder'],
              pon: (v, st) => {
                st.s = v;
                R.forma();
              },
            },
          ],
          forma(z, st) {
            const g = z.grande,
              Z = g
                ? [innerWidth * 0.47, 112, innerWidth - 96, innerHeight - 96]
                : [z.x0, z.y0, z.x1, z.y1],
              hu = g ? [30, 24, 20, 20] : [0, 17, 6, 6],
              sh = hu.reduce((a, b) => a + b, 0),
              se = g ? 40 : 24,
              sw = (Z[2] - Z[0] - 2 * se) / 3 / AN,
              alW = 33 * sw + (g ? 52 : 34),
              s = Math.min((Z[2] - Z[0]) / 128, (Z[3] - Z[1] - alW - sh) / 69),
              x0 = (Z[0] + Z[2]) / 2 - 64 * s;
            let i = 0,
              y = Z[1] + alW,
              k = 0;
            st.b = [];
            FB.forEach(([n, t], j) => {
              y += hu[j];
              st.b.push([x0, y, t]);
              for (let a = 0; a < n * 128; a++, k++) {
                const d = da[k] / 255,
                  u = k === Q.uno,
                  X = x0 + ((k % 128) + 0.5) * s,
                  Y = y + (((a / 128) | 0) + 0.5) * s;
                if (u) st.u = [X, Y];
                if (st.s)
                  u
                    ? pon(i++, X, Y, s * 0.8, 'sin')
                    : puede(k)
                      ? pon(i++, X, Y, s * 0.15, 'suave', 0.25, 0)
                      : pon(i++, X, Y, s * 0.34, 'hielo', 0.9);
                else
                  u
                    ? pon(i++, X, Y, s * 1.1, 'sin')
                    : pon(
                        i++,
                        X,
                        Y,
                        s * (0.19 + 0.85 * Math.sqrt(d)),
                        d * Q.base > Q.base - 0.74 ? 'hielo' : 'con',
                        0.36 + 0.64 * Math.min(1, d * 4),
                      );
              }
              y += n * s;
            });
            st.n = i;
            st.w = [];
            for (let f = 0; f < 3; f++) {
              const X = Z[0] + f * (AN * sw + se);
              st.w.push([X, Z[1] + 33 * sw, AN * sw]);
              if (f < 2) i = palabra(f, X, Z[1], sw, i);
            }
            return i;
          },
          ejes(z, st) {
            const g = z.grande;
            if (!st.w) return '';
            const V3 = [O1.entera_ercl.parecido, O1.sin_sobrantes_ercl.parecido, 0];
            return (
              (g ? st.b.map(([x, y, t]) => txt(x, y - 6, t, { c: 'p' })).join('') : '') +
              `<circle cx="${st.u[0].toFixed(1)}" cy="${st.u[1].toFixed(1)}" r="${g ? 10 : 7}" fill="none" stroke="#e0703a" stroke-width="1.6"/>` +
              txt(st.u[0] + (g ? 16 : 12), st.u[1] - (g ? 8 : 6), num(Q.uno + 1), {
                c: g ? '' : 'p',
              }) +
              st.w
                .map(
                  ([x, y, w], f) =>
                    txt(x + w / 2, y + (g ? 24 : 14), fra[f], { a: 'middle', c: g ? 'g' : 'p' }) +
                    txt(
                      x + w / 2,
                      y + (g ? 45 : 28),
                      f < 2 ? (g ? 'parecido ' : '') + v2(V3[f]) : 'nada',
                      { a: 'middle', c: g ? '' : 'p' },
                    ),
                )
                .join('')
            );
          },
          dice(i, st) {
            if (!(i < st.n)) return '';
            let v;
            try {
              v = LAS(V.pesos())[nu(i) - 1];
            } catch (e) {}
            const q = Q.base * (1 - da[i] / 255);
            return `Número ${num(nu(i))}${v != null ? `. Vale <b>${num(v, 3)}</b>` : ''}<br>${i === Q.uno ? 'Sin él no sale <b>ninguna</b> de las cuatro letras' : da[i] < 4 ? 'Sin él escribe <b>igual</b>' : `Sin él, el parecido baja de ${v2(Q.base)} a <b>${v2(q)}</b>`}`;
          },
          pie: ancha()
            ? `Sin esos ${num(US)}, sus cuatro letras se reconocen ${O1.sin_sobrantes_ercl.se_leen} de ${O1.sin_sobrantes_ercl.de} veces. Apagando ${num(US)} al azar de los que usa, no escribe en ninguna de ${O1.al_azar.sorteos} pruebas.`
            : `Apagando ${num(US)} al azar de los que usa, no escribe en ninguna de ${O1.al_azar.sorteos} pruebas.`,
          tabla: () =>
            `<h3>Lo que puede perder y lo que no</h3><p>Apagar un número es ponerlo a cero. Cada letra nace de una célula y se mide a los 100 pasos, ${O1.entera_ercl.de / 4} veces, con sorteos distintos de los que sirvieron para elegir.</p>${tabla(
              [
                '«e», «r», «c» y «l»',
                'Parecido medio',
                'La peor letra',
                `Se reconocen, de ${O1.entera_ercl.de}`,
                'En blanco',
              ],
              [
                ['Con todos', O1.entera_ercl],
                [`Sin ${num(US)}`, O1.sin_sobrantes_ercl],
                [`Sin el ${num(Q.uno + 1)}`, O1.sin_uno_ercl],
              ].map(([n, f]) => [n, v2(f.parecido), v2(f.peor), num(f.se_leen), num(f.en_blanco)]),
            )}<p>Para «ercel» usa ${num(Q.cuantos)} de sus ${num(Q.cuantos + Q.deOtras)} números; los otros ${num(Q.deOtras)} son de otras letras, de signos y del símbolo. Los ${num(US)} los buscamos quitándolos por tandas y quedándonos con la tanda si las cuatro letras seguían saliendo. «Estropear» es dejar el parecido por debajo de 0,74; ahí se apagaron uno a uno, con cuatro sorteos por letra. Dos de esos ${Q.duelen}, el 2.024 y el 6.248, están también entre los ${num(US)}. Son de una misma neurona: quitar uno solo la estropea; con los dos fuera a la vez, y los demás, sigue escribiendo. Apagando la misma cantidad al azar, ${O1.al_azar.sorteos} sorteos, el parecido se queda en ${v2(O1.al_azar.parecido)}: ninguno escribe.</p><h4>Ya se había visto</h4><p>Que un solo número tumbe una red entera se había contado en modelos de lenguaje: «The Super Weight in Large Language Models» (Apple, 2024, arXiv 2411.07191). Lo que añadimos es el porqué en este caso: qué neurona es, qué frena, en qué momento del entrenamiento apareció y que otras dos redes, desde cero, inventaron la suya.</p><h4>Con las 36 formas</h4><p>Con todos, se reconocen ${num(O1.entera_36.se_leen)} de ${num(O1.entera_36.de)}.  Sin el ${num(Q.uno + 1)}, ${num(O1.sin_uno_36.en_blanco)} se quedan en blanco y en las otras ${O1.sin_uno_36.de - O1.sin_uno_36.en_blanco} queda alguna célula suelta. Antes de medir escribimos que solo diríamos «sin este número no escribe nada» si pasaba en 99 de cada 100. Pasó en 97, así que no lo decimos. Decimos que sin él no sale «ercel», que son ${O1.sin_uno_ercl.en_blanco} de ${O1.sin_uno_ercl.de}; eso lo acotamos después de ver el resultado.</p><h4>El freno</h4><p>Ese número es el umbral de una de sus 128 neuronas. Lo que más escucha es la luz de su propia célula. Cuando se enciende le resta luz y le cambia los otros quince números. El umbral la calla hasta que la célula está casi encendida del todo. Sin él frena en cuanto la célula tiene un poco de luz, y lo que nace se apaga. Se fue haciendo poco a poco: en la vuelta 3.000, cuando aún escribía mal (0,64), quitarlo casi no cambiaba nada (0,62); en la 8.000 ya salían en blanco 22 de 32. Esto y las otras dos redes se midieron con E, R, C y L mayúsculas.</p><p>Quitando la neurona entera, con su freno, ninguna se queda en blanco, pero escribe mal: el parecido es 0,63 y se reconocen 206 de 256. Las otras dos redes, sin la suya, siguen escribiendo: 0,80 y 0,77.</p>${tabla(
              [
                'Red',
                'Neurona',
                'Cuánto escucha la luz',
                'Cuánto le cambia la luz',
                'Umbral',
                'Sin el umbral, en blanco',
              ],
              Q.otras.map((q) => [
                q.que,
                q.neurona,
                v2(q.luz),
                v2(q.quita),
                v2(q.umbral),
                `${q.blanco}\u00a0de\u00a0${q.de}`,
              ]),
            )}`,
        });
      }
      // el símbolo de una pieza contra el de nueve: tres momentos de cada uno, y las 64 veces que
      // se repitió
      if (L.placas && L.casos) {
        const P9 = L.placas,
          i1 = L.casos.nombres.indexOf('logotipo') * L.casos.repeticiones,
          uno = L.casos.con.final.slice(i1, i1 + 64),
          nueve = P9.con.p2000,
          UN = VI.find((v) => v.red === 'todo')?.pasos,
          FI = [
            [
              'En una pieza',
              UN
                ? [100, 'herida', 2000].map((p) => UN.find((q) => q.p === p)?.l || [])
                : [[], [], []],
              [...uno].sort((a, b) => b - a),
            ],
            ['En nueve placas', P9.con.g.map(des), [...nueve].sort((a, b) => b - a)],
          ],
          bien = (l) => l.filter((x) => x >= 90).length;
        escena({
          ia: 'crece',
          id: 'placas',
          t: 'El símbolo no le salía. Lo partimos en nueve.',
          p: `De una pieza se le fundían las placas: ninguna de 64 veces quedó casi idéntico. Ahora cada placa nace de su propia célula y aprendió sus 128 números en ${num(Math.round(P9.minutos))} minutos. Con una herida por medio, ${bien(nueve)} de 64. También le marcamos un borde que no puede pasar: sin él, no le sale.`,
          ley: [
            ['', 'casi idéntico al final'],
            ['s', 'no'],
          ],
          forma(z, st) {
            if (!z.grande) {
              const W = (z.x1 - z.x0) / 2,
                d = (W - 16) / 16,
                s = Math.min((W - 20) / 40, (z.y1 - z.y0 - 26 - d * 4) / 40);
              let i = 0;
              st.f = [];
              st.c = [];
              st.n = [];
              FI.forEach(([, g, v], j) => {
                const x0 = z.x0 + W * j + 8,
                  y = z.y0 + 16,
                  yd = y + s * 40 + 8;
                st.f.push([y, s, x0]);
                i = celulas(g[2], x0 + (W - 16) / 2 - s * 20, y, s, i);
                st.n.push([i, x0, yd]);
                v.forEach((q, k) =>
                  pon(
                    i++,
                    x0 + ((k % 16) + 0.5) * d,
                    yd + (Math.floor(k / 16) + 0.5) * d,
                    d * 0.38,
                    q >= 90 ? 'con' : 'sin',
                    1,
                    q >= 90 ? 1 : 0,
                  ),
                );
              });
              return i;
            }
            const iz = z.grande ? 170 : 0,
              pu = z.grande ? 150 : 0,
              W = (z.x1 - z.x0 - iz - pu - (z.grande ? 30 : 0)) / 3,
              H = (z.y1 - z.y0 - (z.grande ? 10 : 0)) / 2,
              s = Math.min(W / 42, (H - (z.grande ? 18 : 60)) / 40);
            st.f = [];
            st.c = [];
            st.n = [];
            let i = 0;
            FI.forEach(([, g, v], j) => {
              const y = z.y0 + H * j + (z.grande ? 4 : 20);
              st.f.push([y, s]);
              g.forEach((l, k) => {
                const x = z.x0 + iz + W * (k + 0.5) - s * 20;
                if (!j) st.c.push(x + s * 20);
                i = celulas(l, x, y, s, i);
              });
              const co = z.grande ? 8 : 32,
                d = z.grande ? Math.min(17, (s * 40) / 8) : (z.x1 - z.x0) / 32,
                x0 = z.grande ? z.x1 - d * 8 : z.x0,
                y0 = z.grande ? y + s * 20 - d * 4 : y + s * 40 + 8;
              st.n.push([i, x0, y0 + d * (64 / co)]);
              v.forEach((q, k) =>
                pon(
                  i++,
                  x0 + ((k % co) + 0.5) * d,
                  y0 + (Math.floor(k / co) + 0.5) * d,
                  d * 0.38,
                  q >= 90 ? 'con' : 'sin',
                  1,
                  q >= 90 ? 1 : 0,
                ),
              );
            });
            return i;
          },
          ejes(z, st) {
            if (!z.grande)
              return (
                FI.map(([n, , v], j) =>
                  txt(st.f[j][2], st.f[j][0] - 4, `${n}: ${bien(v)} de 64`),
                ).join('') +
                txt((z.x0 + z.x1) / 2, z.y1 + 18, '1.900 pasos después de la herida', {
                  a: 'middle',
                })
              );
            const T = z.grande
              ? ['paso 100', 'la herida', '1.900 pasos después']
              : ['paso 100', 'herida', 'paso 2.000'];
            return (
              st.c
                .map((x, k) => txt(x, z.y1 + (z.grande ? 20 : 18), T[k], { a: 'middle' }))
                .join('') +
              FI.map(([n, , v], j) => {
                const [y, s] = st.f[j];
                return z.grande
                  ? txt(z.x0, y + s * 18, n, { c: 'g' }) +
                      txt(z.x0, y + s * 18 + 23, `${bien(v)} de 64`)
                  : txt(z.x0, y - 6, `${n}: ${bien(v)} de 64`);
              }).join('')
            );
          },
          dice(i, st) {
            for (let j = 0; j < 2; j++) {
              const k = i - (st.n?.[j]?.[0] ?? 1e9);
              if (k >= 0 && k < 64)
                return `${FI[j][0]}, 1.900 pasos después de la herida<br>Parecido <b>${num(FI[j][2][k])} %</b>`;
            }
            return '';
          },
          pie: `Casi idéntico: de lo que ocupan entre las dos formas, coincide el 90 %. Recién crecidas, las nueve placas lo consiguen 64 de 64 veces. Si solo practican crecer, también; pero 1.900 pasos después de la herida, ${P9.sin.bien.p2000 || 'ninguna'}.`,
          tabla: () =>
            `<h3>El logotipo, en una pieza y en nueve</h3><p>${esc(P9.que)}</p>${tabla(
              [
                'Símbolo',
                'Parecido a los 100 pasos',
                'Recién herido',
                '100 pasos después',
                '1.900 pasos después',
                'Llegan a 0,90 al final',
                'Células arrancadas que vuelven',
              ],
              [
                [
                  'En una pieza',
                  num(L.porForma.find((f) => f.nombre === 'logotipo').crece, 2),
                  num(L.porForma.find((f) => f.nombre === 'logotipo').herida, 2),
                  num(L.porForma.find((f) => f.nombre === 'logotipo').curada, 2),
                  num(L.porForma.find((f) => f.nombre === 'logotipo').final, 2),
                  '0 de 64',
                  '',
                ],
                ...[
                  ['En nueve placas', 'con'],
                  ['En nueve, si solo practican crecer', 'sin'],
                ].map(([n, k]) => [
                  n,
                  num(P9[k].media.p100, 2),
                  num(P9[k].media.herida, 2),
                  num(P9[k].media.p200, 2),
                  num(P9[k].media.p2000, 2),
                  `${P9[k].bien.p2000} de 64`,
                  `${P9[k].repuesto} de cada 100`,
                ]),
              ],
            )}`,
        });
      }
      const VE = (L.letra?.vidas || L.vidas).map((v) => ({
        ...v,
        pasos: v.pasos.map((q) => ({ ...q, l: des(q.g) })),
      }));
      const Q4 = L.cuatro,
        V3 = VE.filter((v) => v.red !== 'nada-duerme'),
        dd = (x) =>
          x.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
        NO4 = {
          nada: ['Solo crecer,', 'sin dormirse'],
          cura: ['Crecer y curarse,', 'sin dormirse'],
          todo: ['Crecer, curarse', 'y dormirse'],
        },
        qu = (k) => Q4[{ todo: 0, cura: 1, 'nada-duerme': 2, nada: 3 }[k]];
      escena({
        ia: 'crece',
        id: 'rota',
        t: 'Romperla le enseñó a curarse. Dormirse la hace durar.',
        p: !ancha()
          ? `La rompimos mientras aprendía, y al acabar cada célula se duerme. Así se la reconoce ${num((100 * qu('todo').seLee) / qu('todo').casos)} de cada 100 veces tras una herida. A la que solo practicó crecer, aunque se duerma, ${num((100 * qu('nada-duerme').seLee) / qu('nada-duerme').casos)}.`
          : `La rompimos mientras aprendía: de cada 100 células arrancadas repone ${num(qu('todo').repuesto * 100)}. Pero con el tiempo se ensuciaba. Ahora, al acabar, cada célula se duerme. Las arrancadas lo notan solas y despiertan a sus vecinas. Así se la reconoce ${num((100 * qu('todo').seLee) / qu('todo').casos)} de cada 100 veces; a la que solo practicó crecer, aunque también se duerma, ${num((100 * qu('nada-duerme').seLee) / qu('nada-duerme').casos)}.`,
        forma(z, st) {
          const f = V3.length,
            co = V3[0].pasos.length,
            iz = z.grande ? 210 : 0,
            W = z.x1 - z.x0 - iz,
            H = (z.y1 - z.y0) / f,
            s = Math.min(W / co / 41, (H - (z.grande ? 10 : 20)) / 40);
          st.q = [];
          let i = 0;
          V3.forEach((v, j) =>
            v.pasos.forEach((q, k) => {
              const x = z.x0 + iz + (W * (k + 0.5)) / co - s * 20,
                y = z.y0 + H * j + (z.grande ? 0 : 16);
              if (!j) st.q.push([x + s * 20, q.p]);
              i = celulas(q.l, x, y, s, i, /^nada/.test(v.red) ? 'sin' : null);
            }),
          );
          st.H = H;
          st.s = s;
          return i;
        },
        ejes(z, st) {
          let s = '';
          for (const [x, p] of st.q)
            s += txt(
              x,
              z.y1 + 20,
              p === 'herida'
                ? z.x1 - z.x0 > 900
                  ? 'la herida'
                  : 'herida'
                : (z.x1 - z.x0 > 900 || (st.q[0][0] === x && p < 100) ? 'paso ' : '') + num(p),
              { a: 'middle', c: p === 'herida' && z.grande ? 'g' : '' },
            );
          V3.forEach((v, j) => {
            const y = z.y0 + st.H * j,
              q = qu(v.red),
              [a, b] = NO4[v.red];
            s += z.grande
              ? txt(z.x0, y + st.s * 20 - 22, a, { c: 'g' }) +
                txt(z.x0, y + st.s * 20 + 1, b, { c: 'g' }) +
                txt(z.x0, y + st.s * 20 + 25, `al final, ${dd(q.parecido2000)}`) +
                (st.H > 124
                  ? txt(
                      z.x0,
                      y + st.s * 20 + 46,
                      `se la reconoce ${num((100 * q.seLee) / q.casos)} de cada 100`,
                    )
                  : '')
              : txt(z.x0, y + 9, `${a} ${b}: al final, ${dd(q.parecido2000)}`, { c: 'n' });
          });
          return s;
        },
        pie: `Un ejemplo elegido: la «e» de ercel, con la misma herida en las tres. «Al final» es el parecido medio de ${num(Q4[0].casos)} heridas en 36 formas, 1.900 pasos después; 1 sería idéntica, y recién heridas están en ${dd(Q4[0].recienHerida)}.${ancha() ? ' La regla la escribimos nosotros; curarse lo aprendió ella.' : ''}`,
        tabla: tabL,
      });
    }
    viva(
      'crece',
      'Esto es todo lo que hace cada célula.',
      'Miles de copias lo ejecutan a la vez en tu pantalla. Ninguna sabe dónde está. Arráncales un trozo.',
    );

    // ================= la que anda =================
    const C = DT.cuerpo;
    if (C?.decisiones) {
      const d = C.decisiones[0],
        n = d.valoresCon.length,
        ord = [...Array(n).keys()].sort((a, b) => d.valoresCon[a] - d.valoresCon[b]),
        S = 10;
      const X = (z, m) =>
        z.grande ? z.x0 + ((z.x1 - z.x0) * m) / 12.4 : z.x0 + ((z.x1 - z.x0) * m) / 12.4;
      const tabC = () =>
        ficha(
          C,
          `<p>${esc(C.examen.condiciones)}</p>${tabla(
            ['Caso', 'Media, m/s', 'De 10 a 90 %', 'Casi parados'],
            C.examen.filas.map((f) => [
              esc(f.que),
              num(f.valor, 2),
              f.p10 != null ? `${num(f.p10, 2)} a ${num(f.p90, 2)}` : '',
              f.parados != null ? `${f.parados} de ${f.casos}` : '',
            ]),
          )}${
            C.sinUnaPata?.mano
              ? ((m) =>
                  `<h4>Dos fórmulas de 18 números que se turnan</h4><p>${esc(m.que)} Los ${m.numeros.length} números: ${m.numeros.map((x) => num(x, 2)).join('; ')}.</p>${
                    m.medias
                      ? tabla(
                          [
                            'Caso',
                            'Las fórmulas, m/s',
                            'Casi parados',
                            'La red, m/s',
                            'Casi parados',
                          ],
                          [
                            ['En llano', 'llano'],
                            ['Recién perdida una pata', 'una'],
                            ['Recién perdidas dos', 'dos'],
                            ['En colinas', 'colinas'],
                            ['En escalones', 'escalones'],
                            ['Empieza volcada', 'volcada'],
                          ].map(([t, k]) => [
                            t,
                            num(m.medias[k].marcha, 2),
                            `${m.medias[k].marchaParados} de 192`,
                            num(m.medias[k].red, 2),
                            `${m.medias[k].redParados} de 192`,
                          ]),
                        )
                      : ''
                  }`)(C.sinUnaPata.mano)
              : ''
          }`,
        );
      hecha('cuerpo', {
        t: `${num(C.coste.numeros)} números, los mismos en cada pieza.`,
        p: 'Esta es la red entera: cada luz es un número suyo. No hay un cerebro central.',
        quita: ['Sus piezas se hablan', 'Cable cortado'],
        filas: [
          ['Recibe', 'lo que nota su pieza y lo que recuerdan las que toca'],
          ['Decide', 'hacia dónde doblarse y qué recordar'],
          [
            'Aprendió',
            ancha()
              ? `probando, ${esc(C.cifras[0].v)} cuerpos a la vez. Sin ejemplos de nadie: con premios por avanzar, ir derecha y levantar los pies, y al final imitándose a sí misma. La del suelo roto, por el camino, copió además a una fórmula, y siguió sola hasta pasarla en bloques y piedras`
              : `probando, sin ejemplos: ${esc(C.cifras[0].v)} cuerpos a la vez. La del suelo roto, por el camino, copió a una fórmula`,
          ],
          [
            'Costó',
            `${coste(C.coste)} con dos a cuatro núcleos, sin tarjeta gráfica; la de varios centros, 28 más, y la del suelo roto, otras 3 horas. Pesa ${num(C.coste.kb)} kB`,
          ],
          [
            'Le dimos hecho',
            ancha()
              ? 'hacia dónde está la luz, que solo lo sabe el centro, una postura de reposo, un imán que engancha las patas y que sus piezas no choquen entre ellas'
              : 'dónde está la luz, solo al centro; una postura de reposo, un imán para las patas y no chocar',
          ],
        ],
        col: (q, g) => {
          const w = LAS(q);
          if (!g)
            return [
              [{ t: 'siente', n: 32 * 48, c: 24, v: de(w, 0) }],
              [{ t: 'recuerda', n: 24 * 48, c: 24, v: de(w, 1536) }],
              [{ t: 'oye', n: 24 * 48, c: 24, v: de(w, 2688), quita: 1 }],
              [{ t: 'y oye', n: 24 * 48, c: 24, v: de(w, 3840), quita: 1 }],
              [{ t: 'piensa', n: 48 * 50, c: 24, v: de(w, 4992) }],
              [{ t: 'hace', n: 26 * 49 + 24, c: 24, v: w && ((i) => w[7392 + i]) }],
            ];
          return [
            [
              { t: 'lo que siente', n: 32 * 48, c: 48, v: de(w, 0) },
              { t: 'lo que recuerda', n: 24 * 48, c: 48, v: de(w, 1536) },
              { t: 'lo que oye de un lado', n: 24 * 48, c: 48, v: de(w, 2688), quita: 1 },
              { t: 'y del otro', n: 24 * 48, c: 48, v: de(w, 3840), quita: 1 },
            ],
            [
              { t: 'lo que piensa', n: 48 * 50, c: 48, v: de(w, 4992) },
              { t: 'lo que hace', n: 26 * 49 + 24, c: 48, v: w && ((i) => w[7392 + i]) },
            ],
          ];
        },
      });
      const dc = d.desdeCero,
        PV = d.primeraVersion;
      // cuatro grupos de cuerpos que salen a la vez, cada uno a su velocidad medida
      const carrera = (id, t, p, B3, pie) => {
        const S = 10,
          NB = B3.length,
          me = B3.map((b) => Math.max(0, media(b[2]) * 10));
        escena({
          ia: 'cuerpo',
          id,
          t,
          p,
          mandos: [
            {
              boton: 'Repetir la carrera',
              pon: () => {
                R.tE = 0.4;
              },
            },
          ],
          forma(z, st) {
            const iz = z.grande ? (NB > 4 ? 330 : 230) : 0,
              hu = z.grande ? 12 : 26,
              al = (z.y1 - z.y0 - hu * NB) / NB;
            st.X = (m) => z.x0 + iz + 20 + ((z.x1 - z.x0 - iz - 20) * m) / 12.6;
            st.al = al;
            st.hu = hu;
            st.y = B3.map((_, b) => z.y0 + hu * (b + 1) + al * b);
            let i = 0;
            B3.forEach(([, , v, c], b) =>
              v.forEach((x, k) =>
                pon(i++, st.X(0), st.y[b] + ((k + 0.5) / v.length) * al, z.grande ? 3.1 : 2.1, c),
              ),
            );
            st.n = i;
            this.vive(R.tE, z, st);
            return i;
          },
          vive(t, z, st) {
            if (!st.X) return;
            const s = lim(t - 1.9, 0, S);
            let i = 0;
            for (const [, , v] of B3) for (const x of v) R.M.x[i++] = st.X(lim(x * s, -0.15, 12.4));
          },
          ejes(z, st) {
            let s = '';
            for (let m = 0; m <= 12; m += z.grande ? (z.x1 - z.x0 > 860 ? 1 : 3) : 2)
              s +=
                raya(st.X(m), z.y0 + 6, st.X(m), z.y1 + 4) +
                txt(st.X(m), z.y1 + 24, m ? `${m} m` : '0', { a: 'middle' });
            B3.forEach((b, k) => {
              const y = st.y[k],
                q = b[4] || `${num(me[k], 1)} m`;
              s +=
                z.grande && NB > 4
                  ? (k % 2 ? '' : txt(z.x0, y + st.al + st.hu * 0.5 + 6, b[0], { c: 'g' })) +
                    txt(z.x0 + 152, y + st.al * 0.5 + 5, `${b[1]}, ${q}`)
                  : z.grande
                    ? txt(z.x0, y + st.al * 0.5 - 4, b[0], { c: 'g' }) +
                      txt(z.x0, y + st.al * 0.5 + 15, `${b[1]}, ${q}`)
                    : txt(z.x0, y - 7, `${b[0]}, ${b[1]}: ${q}`);
            });
            return s;
          },
          dice(i, st) {
            let b = 0;
            while (b < NB && i >= B3[b][2].length) i -= B3[b++][2].length;
            return b < NB
              ? `Cuerpo ${i + 1}<br><b>${num(Math.max(0, B3[b][2][i] * 10), 1)} m</b> en diez segundos`
              : '';
          },
          pie,
          tabla: tabC,
        });
      };
      const MA = C.sinUnaPata?.mano,
        pa = (l) => l.filter((x) => x < 0.2).length,
        sep = (k) => (k > 1 ? `${k} se paran` : k ? 'uno se para' : 'ninguno se para');
      if (MA)
        carrera(
          'marcha',
          'Andando y levantándose, gana una fórmula.',
          'Son dos marchas que se turnan, de 18 números cada una: una de pie y otra mientras está volcada. Van más deprisa que la red y se levantan 189 de 192 veces; la red, 184. Se les da un reloj común, el rumbo en cada pata y cuáles faltan; a la red, solo el rumbo, en el centro.',
          [
            ['En llano', 'fórmula', MA.llano, [0.13, 0.2, 0.46]],
            ['En llano', 'la red', d.valoresCon, 'con'],
            ['Sin una pata', 'fórmula', MA.una, [0.13, 0.2, 0.46], sep(pa(MA.una))],
            ['Sin una pata', 'la red', C.sinUnaPata.con, 'con', sep(pa(C.sinUnaPata.con))],
            ['Volcada', 'fórmula', MA.volcada, [0.13, 0.2, 0.46], sep(pa(MA.volcada))],
            [
              'Volcada',
              'la red',
              C.sinUnaPata.volcada || [],
              'con',
              sep(pa(C.sinUnaPata.volcada || [])),
            ],
          ].filter((b) => b[2].length && (ancha() || b[0] !== 'Sin una pata')),
          `Los 36 números salen de doce minutos de búsqueda en la misma física. La fórmula va sin azar en los gestos, que le estorba; con el de la red va a 0,95 metros por segundo y se levanta 187 veces. Lo de la red no es correr más: es que ninguna pieza manda ni hay reloj común, y que desmontada se vuelve a montar antes que otra fórmula: 6,7 segundos de mediana contra 9,6. Cada luz es un cuerpo, ${n} por grupo.`,
        );
      if (dc?.valoresSin && PV?.valoresSin) {
        const B3 = [
          ['Primera versión', 'con mensajes', PV.valoresCon, 'con'],
          ['Primera versión', 'entrenada muda', PV.valoresSin, 'sin'],
          ['La de ahora', 'con mensajes', d.valoresCon, 'con'],
          ['La de ahora', 'entrenada muda', dc.valoresSin, 'sin'],
        ];
        carrera(
          'carrera',
          'Hablarse no servía de nada. La rehicimos.',
          'En la primera versión cada pata sabía adónde ir, y una red entrenada muda andaba igual. Ahora solo lo sabe el centro: sin mensajes no dan un paso.',
          B3,
          `Cada luz es un cuerpo del examen, ${n} por grupo, y acaba donde acabó. Por el camino va a su velocidad media.`,
        );
      }
      // aprender: cinco posturas reales de su entrenamiento sobre la curva
      const mo = C.aprendio.muestra.momentos,
        cu = C.curva[0],
        pat = 5,
        seg = [
          [0, 1],
          [1, 2],
          [2, 3],
          [3, 4],
        ],
        PT = 7,
        porCuerpo = 16 + pat * 3 * PT;
      const cuadro = (m, t) => {
        const q = m.cuadros,
          f = (t * C.aprendio.muestra.fps) % q.length,
          a = Math.floor(f),
          b = (a + 1) % q.length,
          k = b ? f - a : 0,
          A = q[a],
          B = q[b];
        return A.map((v, i) => v + (B[i] - v) * k);
      };
      const MO = (z) => (z.grande ? mo : [mo[0], mo[Math.floor(mo.length / 2)], mo.at(-1)]);
      const avanza = (m) => {
        const a = m.cuadros[0],
          b = m.cuadros.at(-1),
          l = Math.hypot(b[0] - a[0], b[1] - a[1]) / 100;
        return `${num(l, 1)} m en ${num(m.cuadros.length / C.aprendio.muestra.fps)} s`;
      };
      const cx = (z, x) => z.x0 + 44 + ((z.x1 - z.x0 - 60) * x) / cu.x.at(-1),
        cy = (z, y) => z.y1 - 26 - ((z.y1 - z.y0) * (z.grande ? 0.38 : 0.34) * y) / 100;
      escena({
        ia: 'cuerpo',
        id: 'aprende-andar',
        t: `${esc(C.cifras[1].v).replace(' ', '\u00a0')} de práctica en ${num(C.coste.minutos)}\u00a0minutos.`,
        p: `Es la suma de ${esc(C.cifras[0].v)} cuerpos que practicaban a la vez. Nadie les enseñó a andar. En el minuto 35 dejamos de decirles a las patas adónde ir: se paran, y aprenden a contárselo.`,
        forma(z, st) {
          st.b = MO(z).length * porCuerpo;
          this.vive(R.tE, z, st);
          cu.x.forEach((x, i) =>
            pon(st.b + i, cx(z, x), cy(z, cu.y[i]), z.grande ? 3.2 : 2.4, 'con'),
          );
          return st.b + cu.x.length;
        },
        vive(t, z, st) {
          const mo = MO(z),
            W = z.x1 - z.x0,
            al = (z.y1 - z.y0) * (z.grande ? 0.4 : 0.36),
            e = z.grande ? Math.min(W / mo.length / 235, al / 118) : W / 3 / 150;
          mo.forEach((m, j) => {
            const c = cuadro(m, t),
              ox = z.x0 + (W * (j + 0.5)) / mo.length,
              oy = z.y0 + al * (z.grande ? 0.92 : 0.8),
              bx = c[0],
              by = c[1],
              P = (x, y, zz) => {
                const a = 0.75,
                  u = (x - bx) * Math.cos(a) + (y - by) * Math.sin(a),
                  w = -(x - bx) * Math.sin(a) + (y - by) * Math.cos(a);
                return [
                  ox + u * e * (z.grande ? 1 : 0.5 * 1.5),
                  oy - (zz + w * 0.28) * e * (z.grande ? 1 : 0.75),
                ];
              };
            let i = j * porCuerpo;
            const cen = P(c[0], c[1], c[2]);
            for (let q = 0; q < 16; q++) {
              const f = q * 2.4,
                r = Math.sqrt(q / 16) * 13 * e;
              pon(
                i++,
                cen[0] + Math.cos(f) * r,
                cen[1] + Math.sin(f) * r * 0.8,
                Math.max(1.4, 3.6 * e),
                j === mo.length - 1 ? 'hielo' : 'con',
              );
            }
            for (let l = 0; l < pat; l++) {
              const p = [0, 1, 2, 3].map((q) =>
                P(...c.slice(3 + l * 12 + q * 3, 6 + l * 12 + q * 3)),
              );
              for (let s = 0; s < 3; s++)
                for (let q = 0; q < PT; q++) {
                  const k = q / PT;
                  pon(
                    i++,
                    p[s][0] + (p[s + 1][0] - p[s][0]) * k,
                    p[s][1] + (p[s + 1][1] - p[s][1]) * k,
                    Math.max(1.1, (3.1 - 0.4 * s) * e),
                    j === mo.length - 1 ? 'hielo' : 'con',
                  );
                }
            }
          });
        },
        ejes(z) {
          const mo = MO(z),
            W = z.x1 - z.x0,
            al = (z.y1 - z.y0) * (z.grande ? 0.4 : 0.36);
          let s = raya(cx(z, 0), cy(z, 0), z.x1, cy(z, 0));
          for (const y of [0, 50, 100])
            s +=
              txt(cx(z, 0) - 10, cy(z, y) + 5, y, { a: 'end' }) +
              (y ? raya(cx(z, 0), cy(z, y), z.x1, cy(z, y)) : '');
          s += txt(
            cx(z, z.grande ? 11 : 9),
            cy(z, 0) - 10,
            z.grande ? '% de la velocidad que se le pide' : '% de la velocidad pedida',
          );
          mo.forEach((m, j) => {
            const ox = z.x0 + (W * (j + 0.5)) / mo.length,
              oy = z.y0 + al;
            s +=
              txt(
                ox,
                oy + 14,
                m.min < 1
                  ? `${Math.round(m.min * 60)} segundo${Math.round(m.min * 60) > 1 ? 's' : ''}`
                  : `minuto ${Math.round(m.min)}`,
                { a: 'middle', c: z.grande ? 'g' : '' },
              ) +
              (z.grande || oy + 30 < cy(z, 100) - 4
                ? txt(ox, oy + (z.grande ? 36 : 30), avanza(m), { a: 'middle' })
                : '');
          });
          {
            const m = cu.marcas[0];
            if (m)
              s +=
                raya(cx(z, m.x), cy(z, 100), cx(z, m.x), cy(z, 0), 'b') +
                (z.grande ? txt(cx(z, m.x) - 8, cy(z, 0) - 10, esc(m.t), { a: 'end' }) : '');
          }
          for (const x of [0, 10, 20, 30, 40])
            if (x <= cu.x.at(-1))
              s += txt(cx(z, x), cy(z, 0) + 20, x ? `${x} min` : '0', {
                a: x ? 'middle' : 'start',
              });
          return s;
        },
        dice(i, st) {
          const k = i - st.b;
          return k >= 0 && k < cu.x.length
            ? `Minuto ${num(cu.x[k], 1)}<br><b>${num(cu.y[k])} %</b> de lo que se le pide`
            : '';
        },
        pie: 'Arriba, momentos guardados de su práctica. Esta red es la que mejor salió: va a 0,90 metros por segundo; repetida tres veces desde cero, a 0,68, 0,75 y 0,69. Pero las cuatro aprenden a levantarse y seguir a medio metro por segundo o más: 184 de 192 esta; 177, 160 y 159 las otras.',
        tabla: tabC,
      });
      // el examen entero, con lo que hace mal
      const filas = ['5 patas']
        .map((q) => C.examen.filas.find((f) => f.que === q))
        .concat(C.examen.filas.filter((f) => f.que !== '5 patas' && f.valores?.length))
        .filter(Boolean);
      const eleg = (g) => {
        const pal = g
            ? [/^5 patas$/, /cruzad/i, /cruzad/i, /perdida una/i, /escal/i, /perdidas tres/i]
            : [/^5 patas$/, /cruzad/i, /cruzad/i, /perdidas tres/i],
          s = [];
        for (const p of pal) {
          const f = filas.find((x) => p.test(x.que) && !s.includes(x));
          if (f) s.push(f);
        }
        return s;
      };
      const PE = C.examen.filas.find((f) => /perdidas tres/i.test(f.que));
      escena({
        ia: 'cuerpo',
        id: 'falla-andar',
        t: `Le cruzamos las rodillas. Practicó ${num(C.coste.minutosExtra)}\u00a0minutos y dejó de pararse.`,
        p: `Y aquí falla: si pierde tres patas de golpe, ${PE?.parados} de ${PE?.casos} casi se paran. Son ${ancha() ? 'seis' : 'cuatro'} de sus ${C.examen.filas.length} pruebas; el resto está en «Todos los números». Se le pide un metro por segundo.`,
        forma(z, st) {
          const f = (st.f = eleg(z.grande)),
            H = (z.y1 - z.y0) / f.length,
            izq = z.grande ? z.x0 + 330 : z.x0 + 6,
            x = (v) => izq + ((z.x1 - izq) * (v + 0.15)) / 1.6;
          st.x = x;
          st.izq = izq;
          st.H = H;
          let i = 0;
          for (let j = 0; j < f.length; j++) {
            const v = f[j].valores,
              y0 = z.y0 + H * (j + (z.grande ? 0.5 : 0.66)),
              r = z.grande ? 2.9 : Math.min(2.1, H * 0.038),
              o = [...v.keys()].sort((a, b) => v[a] - v[b]),
              pila = [];
            for (const k of o) {
              const X0 = x(lim(v[k], -0.12, 1.42));
              const alto = Math.max(5, Math.floor((H * (z.grande ? 0.86 : 0.6)) / (r * 1.9)));
              for (let q = 0; q < alto * 99; q++) {
                const dy = (q % 2 ? 1 : -1) * Math.ceil((q % alto) / 2) * r * 1.9,
                  col = Math.floor(q / alto),
                  X1 = X0 + (col % 2 ? 1 : -1) * Math.ceil(col / 2) * r * 2;
                if (
                  !pila.some((p) => Math.abs(p[0] - X1) < r * 1.9 && Math.abs(p[1] - dy) < r * 1.5)
                ) {
                  pila.push([X1, dy]);
                  pon(
                    i,
                    X1,
                    y0 + dy,
                    r,
                    (/cruzad/i.test(f[j].que) && f[j].valor < 0.3) || /sin mensajes/.test(f[j].que)
                      ? 'sin'
                      : 'con',
                    1,
                    v[k] >= 0.2 ? 1 : 0,
                  );
                  break;
                }
              }
              (st.q ??= [])[i++] = [j, k];
            }
          }
          return i;
        },
        ejes(z, st) {
          let s = '';
          for (const m of [0, 0.5, 1])
            s +=
              raya(st.x(m), z.y0, st.x(m), z.y1) +
              txt(st.x(m), z.y1 + 22, m ? num(m, 1) + ' m/s' : 'parado', { a: 'middle' });
          st.f.forEach((f, j) => {
            const y = z.y0 + st.H * (j + 0.5),
              q =
                { '5 patas': 'Sus cinco patas' }[f.que] ||
                (f.que[0].toUpperCase() + f.que.slice(1))
                  .replace(/ y \d+ min.*/, ', tras practicar')
                  .replace(/^Recién perdida una$/, 'Recién perdida una pata');
            s += z.grande
              ? txt(z.x0, y - 2, esc(q), { c: 'g' }) +
                txt(
                  z.x0,
                  y + 19,
                  `${num(f.valor, 2)} de media. ${f.parados} de ${f.casos} casi parados`,
                )
              : txt(z.x0, z.y0 + st.H * j + 14, `${esc(q)}: ${num(f.valor, 2)}`, { c: 'g' });
          });
          return s;
        },
        dice(i, st) {
          const q = st.q?.[i];
          return q
            ? `${esc(st.f[q[0]].que)}<br><b>${num(st.f[q[0]].valores[q[1]], 2)} m/s</b>`
            : '';
        },
        pie: 'Cada luz es un cuerpo. Sin rellenar: casi parado. Todo se mide con algo de azar en los gestos, como en la página. Sin él, tras practicar casi se paran 79 de 192.',
        tabla: tabC,
      });
      // cuerpos sorteados, en los que solo un centro ve la luz: cada uno, dibujado con luces desde
      // arriba. Los del examen y, si se pide, otros sorteados en el aparato de quien mira
      const RA = C.raros;
      if (RA?.azar?.formas) {
        const lee = (RA.memo ??= (f) => {
            const c = +f[0],
              n = (f.length - 1) / 4,
              x = [],
              y = [],
              de = [];
            for (let i = 0; i < n; i++) {
              x.push((parseInt(f.substr(1 + i * 4, 2), 36) - 648) / 100);
              y.push((parseInt(f.substr(3 + i * 4, 2), 36) - 648) / 100);
            }
            // cada pata gira alrededor del centro que tiene más cerca
            for (let i = c; i < n; i += 3) {
              let m = 0,
                d = 1e9;
              for (let q = 0; q < c; q++) {
                const e = Math.hypot(x[i] - x[q], y[i] - y[q]);
                if (e < d - 1e-6) {
                  d = e;
                  m = q;
                }
              }
              de.push(m);
            }
            return {
              c,
              n,
              x,
              y,
              de,
              p: (n - c) / 3,
              ve: -1,
              w: Math.max(...x) - Math.min(...x) + 0.2,
              h: Math.max(...y) - Math.min(...y) + 0.2,
            };
          }),
          Z = RA.azar,
          bienZ = Z.con.filter((v, k) => v >= RA.umbral && Z.conPie[k] >= RA.pie).length,
          // a cuántos centros está cada uno del que ve la luz: por ahí le llega el aviso
          manoZ = Z.mano.filter((v, k) => v >= RA.umbral && Z.manoPie[k] >= RA.pie).length,
          BLA = [0.66, 0.8, 0.92],
          avisos = (f, v) => {
            f = { ...f, ve: v ?? -1, sa: [] };
            if (f.ve < 0) return f;
            const h = (f.sa = Array(f.c).fill(-1));
            h[v] = 0;
            for (let r = 1; r < f.c; r++) {
              let b = 1e9,
                m = 0,
                s = 0;
              for (let i = 0; i < f.c; i++)
                if (h[i] >= 0)
                  for (let j = 0; j < f.c; j++)
                    if (h[j] < 0) {
                      const d = Math.hypot(f.x[i] - f.x[j], f.y[i] - f.y[j]);
                      if (d < b) {
                        b = d;
                        m = j;
                        s = h[i];
                      }
                    }
              h[m] = s + 1;
            }
            return f;
          },
          nuestros = {
            t: Z.con.length,
            f: Z.formas.map((q, k) => avisos(lee(q), Z.ve?.[k])),
            con: [Z.con, Z.conPie],
            sin: [Z.sin, Z.sinPie],
            fi: Z.ficha,
          },
          peor = RA.clases.find((q) => q.id === 'lado'),
          anda = (q, k) => q[0][k] >= RA.umbral && q[1][k] >= RA.pie,
          AN = ancha(),
          UN1 = nuestros.f.filter((f) => f.c === 1).length,
          SO = AN ? 'Sortear otros ahora' : 'Sortear otros',
          T1 = `En cada cuerpo, solo un centro ve la luz. Andan ${bienZ} de ${Z.con.length}.`,
          fijo = matchMedia('(prefers-reduced-motion:reduce)').matches;
        const P1 = AN
            ? `El que la ve se lo dice a los que toca, y ellos a los siguientes. Los cuerpos los sorteó el azar: hasta cuatro centros y doce patas, a veces desiguales, del revés o colgadas de otra. ${RA.practicados.casos} se parecen a los que practicó. De los otros ${Z.con.length - RA.practicados.casos}, que nunca practicó, andan ${bienZ - RA.practicados.bien}.`
            : `Se lo dice a los que toca, y ellos a los siguientes. De los ${Z.con.length - RA.practicados.casos} que no se parecen a los que practicó, andan ${bienZ - RA.practicados.bien}.`,
          parrafo = (st) =>
            st.s
              ? 'El centro que ve la luz no puede contárselo a nadie: ni a los demás ni a sus patas.'
              : st.D === nuestros
                ? P1
                : 'El que ve la luz se lo dice a los que toca, y ellos a los siguientes.' +
                  (AN
                    ? ' Los sortea ahora mismo tu aparato, con la misma regla que los del examen.'
                    : '');
        const rotulo = (st) => {
          {
            const p = document.querySelector('#r-cuerpos .txt>p'),
              t = parrafo(st);
            if (p && p.textContent !== t) p.textContent = t;
          }
          const D = st.D,
            k = D.f.length,
            v = st.s ? D.sin : D.con,
            b = D.f.filter((_, i) => anda(v, i)).length;
          tit(
            'cuerpos',
            D === nuestros
              ? st.s
                ? `Con el cable cortado, ${b ? `solo andan ${b}` : 'no anda ninguno'} de estos ${k}.`
                : T1
              : k
                ? `${st.s ? 'Recién sorteados. Con el cable cortado, ' : 'Recién sorteados en tu aparato. '}${st.s ? (b ? `andan ${b}` : 'ninguno') : `Andan ${b}`} de ${k}.`
                : 'Sorteando cuerpos en tu aparato.',
          );
        };
        escena({
          ia: 'cuerpo',
          id: 'cuerpos',
          lado: 1,
          t: T1,
          p: P1,
          ley: AN
            ? [
                ['', 'anda'],
                ['s', 'no anda'],
                ['t', 've la luz'],
              ]
            : undefined,
          mandos: [
            {
              quita: [AN ? 'Sus piezas se hablan' : 'Se hablan', 'Cable cortado'],
              pon: (v, st) => {
                st.s = v;
                rotulo(st);
                R.forma();
              },
            },
            {
              boton: SO,
              pon: async (st, b) => {
                if (st.va) {
                  st.va.corta?.();
                  st.va = null;
                  st.D = nuestros;
                  b.textContent = SO;
                  rotulo(st);
                  return R.forma(0.8);
                }
                const yo = (st.yo = (st.yo || 0) + 1),
                  mio = () => yo === st.yo && st.va,
                  acaba = (t) => {
                    st.va = null;
                    b.textContent = t;
                  };
                st.va = {};
                b.textContent = 'Parar';
                st.D = { t: 48, f: [], con: [[], []], sin: [[], []] };
                rotulo(st);
                try {
                  if (O.secs.cuerpo && !(await O.espera(O.monta('cuerpo'), 12000))) throw 0;
                  if (!mio()) return;
                  const pinta = (r) => {
                    if (!mio() || !r?.con) return;
                    st.D = {
                      t: r.con.total,
                      f: r.formas.map((q, k) => avisos(lee(q), r.ve?.[k])),
                      con: [r.con.valores, r.con.pie],
                      sin: [r.sin.valores, r.sin.pie],
                    };
                    rotulo(st);
                    R.forma();
                  };
                  R.forma(0.8);
                  const x = O.pieza('cuerpo').examenCuerpos(pinta);
                  st.va = x;
                  const r = await x.fin;
                  if (!mio()) return;
                  pinta(r);
                  if (!r?.con?.hechos) throw 0;
                  acaba(SO);
                } catch (e) {
                  if (yo !== st.yo) return;
                  acaba(SO);
                  st.D = nuestros;
                  rotulo(st);
                  R.forma(0.8);
                }
              },
            },
          ],
          sal(st) {
            if (st.va) {
              st.va.corta?.();
              st.va = null;
              this.mandos[1].b.textContent = SO;
            }
            st.yo = (st.yo || 0) + 1;
            st.D = nuestros;
            st.s = false;
            const b = this.mandos[0].b;
            b.setAttribute('aria-checked', false);
            b.lastChild.textContent = this.mandos[0].quita[0];
            rotulo(st);
          },
          forma(z, st) {
            const D = (st.D ??= nuestros);
            st.bl = z.grande || fijo || D.t < 60;
            const L = z.grande
                ? [
                    innerWidth * 0.47,
                    100,
                    innerWidth - 88,
                    innerWidth <= 1000 ? Math.min(innerHeight - 100, z.y1 + 16) : innerHeight - 100,
                  ]
                : [z.x0, z.y0, z.x1, z.y1],
              W = L[2] - L[0],
              H = L[3] - L[1],
              n = D.t;
            let co = 1,
              la = 0;
            for (let c = 1; c <= n; c++) {
              const l = Math.min(W / c, H / Math.ceil(n / c));
              if (l > la) {
                la = l;
                co = c;
              }
            }
            const fi = Math.ceil(n / co),
              ax = Math.min(W / co, la * 1.5),
              ay = Math.min(H / fi, la * 1.35),
              ox = (L[0] + L[2] - ax * (co - 1)) / 2,
              oy = (L[1] + L[3] - ay * (fi - 1)) / 2;
            st.q = [];
            st.e = D.f.map((f) => Math.min(la / 2, (ax * 0.97) / f.w, (ay * 0.97) / f.h));
            st.o = D.f.map((_, k) => [ox + ax * (k % co), oy + ay * Math.floor(k / co)]);
            let i = 0;
            const v = st.s ? D.sin : D.con;
            D.f.forEach((f, k) => {
              const e = st.e[k],
                si = anda(v, k),
                col = si ? 'con' : 'sin';
              for (let j = 0; j < f.n; j++) {
                st.q.push(k);
                const s = j < f.c ? -1 : (j - f.c) % 3;
                pon(
                  i++,
                  st.o[k][0] + f.x[j] * e,
                  st.o[k][1] + f.y[j] * e,
                  e * (s < 0 ? (j === f.ve ? 0.24 : 0.21) : 0.115 - 0.02 * s),
                  j === f.ve && st.bl ? BLA : col,
                  s < 0 ? 1 : si ? 0.95 - 0.12 * s : 0.62,
                  1,
                );
              }
            });
            st.n = i;
            return i;
          },
          // cada cuerpo mueve las patas a la velocidad que midió; el que no anduvo, casi nada. Y el
          // aviso va de centro en centro, más despacio que de verdad para que se vea
          vive(t, z, st) {
            if (!st.o || fijo) return;
            const D = st.D,
              v = (st.s ? D.sin : D.con)[0],
              M = R.M;
            let i = 0;
            for (let k = 0; k < D.f.length && k < st.o.length; k++) {
              const f = D.f[k],
                a = Math.min(1, Math.max(0, v[k])) * 0.34,
                [ox, oy] = st.o[k],
                e = st.e[k];
              if (f.ve >= 0)
                for (let q = 0; q < f.c; q++) {
                  const w = (((t + k * 0.61) % 3.2) - 0.3 - f.sa[q] * 0.3) / 0.17,
                    g = st.s && f.sa[q] ? 0 : Math.exp(-w * w);
                  M.r[i + q] = e * ((q === f.ve ? 0.24 : 0.21) + 0.1 * g);
                  if (q !== f.ve || !st.bl) {
                    const c = anda(st.s ? D.sin : D.con, k) ? R.COLOR.con : R.COLOR.sin;
                    M.R[i + q] = c[0] + (BLA[0] - c[0]) * g;
                    M.G[i + q] = c[1] + (BLA[1] - c[1]) * g;
                    M.B[i + q] = c[2] + (BLA[2] - c[2]) * g;
                  }
                }
              i += f.c;
              for (let p = 0; p < f.p; p++) {
                const g =
                    a *
                    Math.sin(t * 9 + p * Math.PI + k * 1.7) *
                    (f.y[f.c + p * 3] > f.y[f.de[p]] ? -1 : 1),
                  c = Math.cos(g),
                  s = Math.sin(g),
                  px = f.x[f.de[p]],
                  py = f.y[f.de[p]];
                for (let j = 0; j < 3; j++, i++) {
                  const x = f.x[f.c + p * 3 + j] - px,
                    y = f.y[f.c + p * 3 + j] - py;
                  M.x[i] = ox + (px + x * c - y * s) * e;
                  M.y[i] = oy + (py + x * s + y * c) * e;
                }
              }
            }
          },
          dice(i, st) {
            const k = st.q?.[i],
              D = st.D,
              f = D?.f[k];
            if (!f) return '';
            const v = st.s ? D.sin : D.con,
              a = D.fi?.[k],
              x = a
                ? [
                    a[2] && 'cada pata de un tamaño',
                    a[3] && 'una del revés',
                    a[4] && 'una colgada de otra',
                  ].filter(Boolean)
                : [];
            return `${f.c > 1 ? `${f.c} centros` : 'Un centro'}, ${f.p} patas${x.length ? `<br>${x.join(', ')}` : ''}<br><b>${num(Math.max(0, v[0][k]), 2)} m/s</b>, de pie el ${num(v[1][k] * 100)} % del rato`;
          },
          pie: AN
            ? `Los ${UN1} de un centro los mueve la red de siempre; los otros ${Z.con.length - UN1}, otra igual con 28 minutos más de práctica. Una fórmula a mano, con más pistas y una regla que repite el aviso, anda en ${manoZ} y va más deprisa. De otros ${peor.casos} con las patas a un solo lado, la red anda en ${peor.con.bien}; con tres patas, en 52.`
            : `Los de varios centros los mueve otra red igual, con 28 minutos más de práctica. Una fórmula a mano, con más pistas, anda en ${manoZ} de los ${Z.con.length} del examen. Con las patas a un solo lado, la red anda en ${peor.con.bien} de otros ${peor.casos}.`,
          tabla: () =>
            ficha(
              { ...C },
              `<h4>${esc(RA.pregunta)}</h4><p>${esc(RA.condiciones)}</p>${tabla(
                ['Andan, de 192', 'La red', 'Cable cortado', 'La fórmula'],
                RA.clases.map((q) => [
                  esc(q.que),
                  ...[q.con, q.sin, q.mano].map(
                    (x) =>
                      `${x.bien || 'ninguno'}${x.bien ? `<br><small>${num(x.media, 2)}&nbsp;m/s</small>` : ''}`,
                  ),
                ]),
              )}${
                RA.uno
                  ? `<h4>${esc(RA.uno.que)}</h4><p>${esc(RA.uno.nota)}</p>${tabla(
                      ['Andan, de 192', ...RA.uno.cols],
                      RA.uno.filas.map((q) => [esc(q[0]), ...q[1].map((x) => x || 'ninguno')]),
                    )}`
                  : ''
              }${
                RA.controles
                  ? `<h4>${esc(RA.controles.que)}</h4><p>${esc(RA.controles.nota)}</p>${tabla(
                      ['Andan, de 192', ...RA.controles.cols],
                      RA.controles.filas.map((q) => [esc(q[0]), ...q[1].map((x) => x ?? 'igual')]),
                    )}`
                  : ''
              }${RA.montaje ? `<h4>${esc(RA.montaje.que)}</h4><p>Las doce se enganchan ${RA.montaje.bien} de ${RA.montaje.total} veces, en ${num(RA.montaje.mediana, 1)} segundos de mediana. ${esc(RA.montaje.nota)}</p>` : ''}`,
            ),
        });
      }
      // desmontarla y mirar cuánto tarda en volver a estar entera
      const mj = C.examen.montaje;
      if (mj?.[2]?.valores) {
        const F = mj.slice(0, 3),
          R3 = ['Con todo', 'Con los mensajes cortados', 'Con las patas apagadas'],
          col = ['con', 'sin', 'sin'],
          tm = 30;
        escena({
          ia: 'cuerpo',
          id: 'rearma',
          t:
            F[0].bien === F[0].total
              ? `La desmontamos ${F[0].total} veces. Se rehízo sola las ${F[0].total}.`
              : `Desmontada, ${F[0].bien} de cada ${F[0].total} se rehacen solas.`,
          p:
            F[1].bien || F[2].bien
              ? `La que anda, sin que el programa la ayude y en menos de medio minuto. Con los mensajes cortados, ${F[1].bien}. Con las patas apagadas, ${F[2].bien}. Cada luz es un intento.`
              : 'La que anda, sin que el programa la ayude y en menos de medio minuto. Con los mensajes cortados o las patas apagadas, ninguna vez. Cada luz es un intento.',
          forma(z, st) {
            const iz = z.grande ? 250 : 0,
              pr = z.grande ? 0.25 : 0.5,
              X = (v) => z.x0 + iz + ((z.x1 - z.x0 - iz - (z.grande ? 150 : 64)) * v) / tm,
              hu = z.grande ? 22 : 30;
            // cada banda ocupa lo que pide su pila más alta, y todas las luces son del mismo tamaño
            const pil = F.map((f) => {
                const c = {};
                for (const v of f.valores) c[Math.floor(v / pr)] = (c[Math.floor(v / pr)] || 0) + 1;
                return Math.max(
                  12,
                  Math.ceil((f.total - f.valores.length) / (z.grande ? 8 : 6)),
                  ...Object.values(c),
                );
              }),
              r = Math.min(
                z.grande ? 6 : 4.6,
                (X(pr) - X(0)) * 0.52,
                (z.y1 - z.y0 - hu * 3) / pil.reduce((a, b) => a + b, 0) / 1.9,
              );
            st.X = X;
            st.y = [];
            let i = 0,
              y = z.y0;
            F.forEach((f, k) => {
              y += hu + pil[k] * r * 1.9;
              st.y.push([y, pil[k] * r * 1.9]);
              const caja = {},
                l = [...f.valores].sort((a, b) => a - b),
                q = z.grande ? 8 : 6;
              for (const v of l) {
                const b = Math.floor(v / pr),
                  h = (caja[b] = (caja[b] || 0) + 1);
                pon(i++, X((b + 0.5) * pr), y - (h - 0.5) * r * 1.9 - 1, r * 0.9, col[k]);
              }
              for (let j = 0; j < f.total - l.length; j++)
                pon(
                  i++,
                  X(tm) + (z.grande ? 34 : 16) + ((j % q) + 0.5) * r * 1.9,
                  y - (Math.floor(j / q) + 0.5) * r * 1.9 - 1,
                  r * 0.9,
                  'sin',
                  1,
                  0,
                );
            });
            return i;
          },
          ejes(z, st) {
            let s = '';
            const X = st.X,
              x9 = X(F[0].antes.hasta),
              yf = st.y[2][0];
            if (F[0].ayudas !== false)
              s +=
                `<line class="b" x1="${x9}" x2="${x9}" y1="${z.y0}" y2="${yf}" stroke-dasharray="3 6"/>` +
                txt(
                  x9 + 8,
                  z.y0 + (z.grande ? 16 : 26),
                  z.grande ? 'desde aquí el imán ayuda cada vez más' : 'desde aquí ayuda el imán',
                  { c: 'p' },
                );
            F.forEach((f, k) => {
              const [y, h] = st.y[k];
              s += raya(X(0), y, z.x1, y);
              if (z.grande)
                s +=
                  txt(z.x0, y - 24, R3[k], { c: 'g' }) +
                  txt(z.x0, y - 2, `${f.bien} de ${f.total} en ${f.limite} segundos`);
              else s += txt(z.x0, y - h - 12, `${R3[k]}: ${f.bien} de ${f.total}`);
            });
            for (const v of [0, 10, 20, 30])
              s += txt(X(v), yf + 20, v + (v === 30 ? ' s' : ''), { a: 'middle' });
            return (
              s +
              (z.grande
                ? txt((X(30) + z.x1) / 2 - 14, yf + 20, 'no llegó', { a: 'middle' })
                : txt(z.x1, yf - st.y[2][1] - 10, 'no llegó', { a: 'end' }))
            );
          },
          dice(i) {
            let k = 0,
              b = 0;
            while (k < 3 && i >= b + F[k].total) b += F[k++].total;
            if (k > 2) return '';
            const l = [...F[k].valores].sort((a, b) => a - b),
              v = l[i - b];
            return `${R3[k]}<br>${v == null ? '<b>No llegó</b> en 30 segundos' : `Entera en <b>${num(v, 1)} s</b>`}`;
          },
          pie: 'Una fórmula también la monta las 100 veces, pero tarda más: 9,6 segundos de mediana contra 6,7. Se le da hecho hacia dónde está el cuerpo y un imán que engancha a medio metro. En la obra, además, el programa empuja a la que se atasca.',
          tabla: () =>
            ficha(
              { ...C },
              tabla(
                ['Prueba', 'Lo logran', 'En 9 s', 'Mediana'],
                mj
                  .map((f) => [
                    esc(f.que),
                    `${f.bien} de ${f.total}`,
                    f.antes ? f.antes.bien : '',
                    f.mediana == null ? '' : num(f.mediana, 1) + ' s',
                  ])
                  .concat([
                    ['Una fórmula de 50 números, sin red y sin ayudas', '100 de 100', 42, '9,6 s'],
                  ]),
              ) +
                `<p>${esc(C.condicionesMontaje || '')} La distancia se mide desde el punto más cercano de la pata, sea la cadera o el pie.</p>`,
            ),
        });
      }
      // la red y la fórmula, por el mismo suelo roto
      const TE = C.terreno;
      if (TE) {
        const lee = (TE.memo ??= (s) => {
            const l = [];
            for (let i = 0; i < s.length; i += 2) {
              const v = parseInt(s.substr(i, 2), 36);
              l.push([(v >= 648 ? v - 648 : v) * 0.05, v >= 648]);
            }
            return l;
          }),
          TQ = [
            ['regla', 'La fórmula', 'sin'],
            ['red', 'La red', 'con'],
            ['ayer', 'La red de antes', 'suave'],
          ],
          cruza = (q) => q[1] && q[0] >= TE.meta,
          cuantos = (l) => l.filter(cruza).length,
          signos = (x, y) => {
            let p = 0,
              q = 0;
            x.forEach((v, i) => {
              const a = cruza(v),
                b = cruza(y[i]);
              if (a && !b) p++;
              if (b && !a) q++;
            });
            const n = p + q;
            let t = 1,
              s = 1;
            for (let i = 0; i < Math.min(p, q); i++) {
              t *= (n - i) / (i + 1);
              s += t;
            }
            return Math.abs(p - q) >= 20 && s * Math.pow(0.5, n - 1) < 0.05;
          },
          cel = (c, u, q, f) => lee(TE.clases[c].u[u][f ?? R.st?.f ?? 3][q]),
          PA = ['Sin perder patas', 'Pierde una pata', 'Pierde dos patas', 'Se queda en tres'],
          CON = ['', 'Con una pata menos, ', 'Con dos patas menos, ', 'En tres patas, '],
          cm = (x) => num(Math.round(x * 100)),
          QUE = [
            (u) => `escalones de hasta ${cm(0.42 * u)} cm`,
            (u) => `grietas de ${cm(0.12 + 0.42 * u)} cm`,
            (u) =>
              `piedras de hasta ${cm(0.44 * u)} cm${ancha() ? ', a veces unas sobre otras' : ', apiladas'}`,
            (u) =>
              `grietas de hasta ${cm(0.1 + 0.28 * u)} cm${ancha() ? `, y bloques y piedras de hasta ${cm(0.32 * u)}` : ' y bloques'}`,
          ],
          dur = (st) => TE.durezas[st.u],
          // las dos preguntas que se escribieron antes de medir, con su regla
          DUE = () => {
            const quien = (d) =>
                d.quien === 'red'
                  ? 'Gana la red'
                  : d.quien === 'regla'
                    ? 'Gana la fórmula'
                    : 'Sin ganador, por la regla de abajo',
              fila = (t, d, q) => [`${t} (${num(d.de)} cuerpos)`, num(d.red), num(d.regla), q];
            return `<h4>Las dos preguntas, escritas antes de medir</h4>${tabla(['Cuántos cruzan', 'La red', 'La fórmula', 'Resultado'], [fila('Todo a la vez, dureza 0,6, con todas las patas', TE.uno, quien(TE.uno)), fila('Bloques y piedras, dureza 0,6, en tres patas', TE.dos, quien(TE.dos)), fila('De esos, con las tres rodeando el cuerpo', TE.rodean, ''), fila('De esos, con las tres a un lado', TE.lado, '')])}<p>En tres patas, ${num(TE.dos.sola)} cuerpos los cruza solo la red, y ${num(TE.dos.solaOtra)}, solo la fórmula. Llegan a los 6 metros, aunque sea a rastras, ${num(TE.dos.llegaRed)} y ${num(TE.dos.llegaRegla)}.</p><p>${esc(TE.preguntas)}</p><h4>La carrera de la película</h4><p>${esc(TE.pelicula)}</p><h4>En llano</h4>${tabla(
              ['Cruzan, de ' + TE.casos, 'La red', 'La fórmula', 'La red de antes'],
              PA.map((p, f) => [p, ...TE.llano[f].map((v) => num(v))]),
            )}`;
          },
          pone = (st) => {
            const la = cel(st.c, st.u, 'regla', st.f),
              lb = cel(st.c, st.u, 'red', st.f),
              a = cuantos(la),
              b = cuantos(lb),
              n = TE.casos,
              d = signos(la, lb) ? b - a : 0;
            const con = CON[st.f],
              may = (x) => (con ? con + x[0].toLowerCase() + x.slice(1) : x);
            tit(
              'roto',
              !d
                ? may(`Sin ganador claro: la fórmula cruza ${num(a)} de ${n}; la red, ${num(b)}.`)
                : d > 0
                  ? may(`La red cruza ${num(b)} de ${n}. La fórmula, ${a ? num(a) : 'ninguno'}.`)
                  : may(`Aquí gana la fórmula: ${num(a)} de ${n}. La red, ${num(b)}.`),
            );
            const o = document.querySelector('#r-roto output');
            if (o) o.textContent = QUE[st.c](dur(st));
            const s = document.querySelector('#r-roto .rango span');
            if (s) s.textContent = '';
          };
        const c0 = TE.clases.findIndex((q) => q.id === 'bloques'),
          u0 = TE.durezas.indexOf(TE.principal);
        escena({
          ia: 'cuerpo',
          id: 'roto',
          t: 'Por suelo roto',
          p: ancha() ? TE.texto : TE.texto_m,
          mandos: [
            {
              boton: TE.clases[c0].nombre,
              pon: (st, b) => {
                st.c = (st.c + 1) % TE.clases.length;
                b.textContent = TE.clases[st.c].nombre;
                pone(st);
                R.tE = 0.6;
                R.forma(0.8);
              },
            },
            {
              boton: PA[3],
              pon: (st, b) => {
                st.f = ((st.f ?? 3) + 1) % 4;
                b.textContent = PA[st.f];
                pone(st);
                R.tE = 0.6;
                R.forma(0.8);
              },
            },
            {
              rango: 'Dureza',
              min: 0,
              max: TE.durezas.length - 1,
              paso: 1,
              valor: u0,
              lee: (v) => QUE[R.st?.c ?? c0](TE.durezas[v]),
              pon: (v, st) => {
                st.u = v;
                st.c ??= c0;
                st.f ??= 3;
                pone(st);
                R.tE = 0.6;
                R.forma(0.6);
              },
            },
          ],
          entra(st) {
            st.c ??= c0;
            st.f ??= 3;
            st.u ??= u0;
            pone(st);
          },
          forma(z, st) {
            st.c ??= c0;
            st.f ??= 3;
            st.u ??= u0;
            const NQ = (st.q = z.grande ? TQ : TQ.slice(0, 2)),
              iz = z.grande ? 230 : 0,
              hu = z.grande ? 14 : 24,
              H = (z.y1 - z.y0) / NQ.length,
              M = (st.M = 24);
            st.X = (m) => z.x0 + iz + ((z.x1 - z.x0 - iz - 6) * m) / M;
            st.e = (z.x1 - z.x0 - iz) / M;
            st.H = H;
            st.l = NQ.map((q) => cel(st.c, st.u, q[0], st.f));
            st.y = NQ.map((_, b) => z.y0 + H * (b + 1) - Math.min(26, H * 0.24));
            st.al = H - Math.min(26, H * 0.24) - hu - 6;
            let i = 0;
            NQ.forEach((q, b) =>
              st.l[b].forEach((v, k) =>
                pon(
                  i++,
                  st.X(0),
                  st.y[b] - 5 - ((((k * 61) % TE.casos) + 0.5) / TE.casos) * st.al,
                  z.grande ? 3 : 2.1,
                  q[2],
                  1,
                  cruza(v) ? 1 : 0,
                ),
              ),
            );
            this.vive(R.tE, z, st);
            return i;
          },
          vive(t, z, st) {
            if (!st.l) return;
            const s = lim((t - 1.5) / 6, 0, 1);
            let i = 0;
            for (const l of st.l) for (const v of l) R.M.x[i++] = st.X(lim(v[0] * s, 0, st.M));
          },
          ejes(z, st) {
            if (!st.X) return '';
            let s = '';
            const NQ = st.q,
              P = TE.clases[st.c].perfil[st.u],
              n = P.length / 2,
              al = st.e;
            s +=
              `<line class="b" x1="${st.X(TE.meta)}" x2="${st.X(TE.meta)}" y1="${z.y0 + (z.grande ? 16 : 2)}" y2="${z.y1}" stroke-dasharray="3 6"/>` +
              (z.grande ? txt(st.X(TE.meta) + 7, z.y0 + 24, 'cruzado', { c: 'p' }) : '');
            NQ.forEach((q, b) => {
              const y = st.y[b];
              let d = '';
              for (let i = 0; i < n; i++)
                d +=
                  (i ? 'L' : 'M') +
                  st.X((i / (n - 1)) * st.M).toFixed(1) +
                  ' ' +
                  (y - (parseInt(P.substr(i * 2, 2), 36) - 648) * 0.01 * al).toFixed(1);
              s += `<path d="${d}" fill="none" stroke="rgba(129,214,243,.5)" stroke-width="1"/>`;
              const k = cuantos(st.l[b]);
              s += z.grande
                ? txt(z.x0, y - st.al * 0.5 - 2, q[1], { c: 'g' }) +
                  txt(z.x0, y - st.al * 0.5 + 20, `cruza ${num(k)} de ${TE.casos}`)
                : txt(z.x0, y - st.al - 12, `${q[1]}: ${num(k)} de ${TE.casos}`);
            });
            for (let m = 0; m <= st.M; m += z.grande && z.x1 - z.x0 > 860 ? 2 : 6)
              s += txt(
                st.X(m),
                z.y1 + 20,
                m ? `${m} m${m === TE.meta && !z.grande ? ', cruza' : ''}` : '0',
                { a: m === st.M ? 'end' : 'middle' },
              );
            return s;
          },
          dice(i, st) {
            const b = Math.floor(i / TE.casos),
              v = st.l?.[b]?.[i % TE.casos];
            return v
              ? `${TQ[b][1]}, cuerpo ${(i % TE.casos) + 1}<br><b>${num(v[0], 1)} m</b> en quince segundos${(st.f ?? 3) ? ' desde que pierde la última pata' : ''}${v[1] ? '' : ', y no siempre de pie'}`
              : '';
          },
          pie: ancha() ? TE.pie : TE.pie_m,
          tabla: () =>
            ficha(
              { ...C, aprendio: { ...C.aprendio, texto: TE.aprendio }, coste: TE.coste },
              `<h4>${esc(TE.pregunta)}</h4><p>${esc(TE.condiciones)}</p>${DUE()}${TE.clases
                .map((q, c) =>
                  [0, 1, 2, 3]
                    .map(
                      (f) =>
                        `<h4>${q.nombre}. ${PA[f]}</h4>${tabla(
                          [
                            'Cruzan, de ' + TE.casos,
                            'La red',
                            'La fórmula',
                            'La red de antes',
                            'La fórmula de antes',
                            'La red, muda',
                          ],
                          TE.durezas.map((u, k) => {
                            const v = q.u[k][f];
                            return [
                              QUE[c](u),
                              ...['red', 'regla'].map((w) => num(cuantos(cel(c, k, w, f)))),
                              num(cuantos(cel(c, k, 'ayer', f))),
                              num(v.n.vieja),
                              num(v.n.muda),
                            ];
                          }),
                        )}`,
                    )
                    .join(''),
                )
                .join('')}${TE.notas.map((x) => `<p>${esc(x)}</p>`).join('')}`,
            ),
        });
      }
      viva(
        'cuerpo',
        'Solo el centro sabe adónde ir. Se lo va contando a las patas.',
        'Córtales el cable y mira. Es la misma red, con los mismos números.',
      );
    }

    // ================= la que imagina =================
    const I = DT.dibujo;
    if (I?.examen?.pared) {
      const pa = I.examen.pared,
        B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',
        bits = Uint8Array.from(pa, (c) => B64.indexOf(c)),
        nc = I.nombres.length,
        por = pa.length / nc,
        cortes = [15, 25, 50, 75, 100],
        cur = I.curva[1],
        ordC = [...Array(nc).keys()].sort((a, b) => I.examen.clases[b][2] - I.examen.clases[a][2]),
        total = (j) => {
          let s = 0;
          for (let i = 0; i < bits.length; i++) s += (bits[i] >> j) & 1;
          return s;
        },
        tot = cortes.map((_, j) => total(j));
      // ¿el bit 0 es el 15 %?
      const bitDe = (j) => (Math.abs((tot[j] / bits.length) * 100 - cur.y[j]) < 0.4 ? j : 4 - j);
      const tabI = () =>
        ficha(
          I,
          `<p>${esc(I.examen.condiciones)}</p>${tabla(
            ['Ha visto', 'A la primera', 'Entre tres'],
            cur.x.map((x, j) => [
              x + ' % del dibujo',
              num(cur.y[j], 1) + ' %',
              num(cur.y3[j], 1) + ' %',
            ]),
          )}<h4>Las que peor reconoce</h4>${tabla(
            ['Cosa', 'Entero', 'La confunde con'],
            [...I.examen.clases]
              .sort((a, b) => a[2] - b[2])
              .slice(0, 14)
              .map((c) => [
                esc(c[0]),
                c[2] + ' %',
                c[4].map((q) => `${esc(I.nombres[q[0]])} (${q[1]})`).join(', '),
              ]),
          )}`,
        );
      const gru = (q, f) => {
        const l = (q || []).filter((x) => f.test(x.nombre)).map((x) => x.valores),
          n = l.reduce((a, b) => a + b.length, 0);
        let k = 0,
          o = 0;
        return {
          n,
          v:
            q &&
            ((i) => {
              if (i < o) {
                k = 0;
                o = 0;
              }
              while (i - o >= l[k].length) o += l[k++].length;
              return l[k][i - o];
            }),
        };
      };
      hecha('dibujo', {
        t: `${num(I.coste.numeros)} números para acabar tu dibujo.`,
        p: ancha()
          ? 'Esta es la red entera: cada punto son 170 números suyos. Es la misma clase de red que mueve a ChatGPT, en pequeño y con dibujos en vez de palabras.'
          : 'Esta es la red entera: cada punto son mil números suyos.',
        por: 170,
        porM: 1000,
        ola: 2.6,
        filas: [
          ['Recibe', 'los puntos que llevas dibujados'],
          ['Decide', 'dónde va el siguiente punto, y cuándo levantar el lápiz'],
          [
            'Aprendió',
            `de ${esc(I.cifras[1].v)} de dibujos hechos por personas y, al final, de practicar ${num(I.coste.suyos / 1e6, 1)} millones de veces con los suyos. El programa que la entrena es nuestro`,
          ],
          [
            'Costó',
            `${coste(I.coste)} en cuatro núcleos, sin tarjeta gráfica, más unas dos horas y media de las redes que le ponen nota y de preparar la práctica. Pesa ${num(I.coste.kb / 1000, 1)} MB`,
          ],
          [
            'Le dimos hecho',
            'el nombre de cada dibujo, que se dibujan más casas y gatos que graneros, y las notas que revisores de IA pusieron a 45.248 dibujos',
          ],
        ],
        col: (q) => {
          const G = (f, n, t, c) => {
            const g = q ? gru(q, f) : { n, v: null };
            return { t, n: g.n, v: g.v, c, junta: 170 };
          };
          return [
            [G(/^(ent|ec|ex|ep)\./, 95488, 've', 8)],
            ...[0, 1, 2, 3, 4, 5].map((k) => [
              G(
                new RegExp('^bl\\.' + k + '\\.'),
                655873,
                ancha() ? 'capa ' + (k + 1) : String(k + 1),
                20,
              ),
            ]),
            [G(/^(nf|hp|hc|hq|ax|ay|rx|ry|mx)\./, 396294, 'dibuja', 16)],
          ];
        },
      });
      const TP = (j) =>
          `Con ${['el 15 % del', 'un cuarto del', 'medio', 'tres cuartos del', 'todo el'][j]} dibujo, acierta ${num(cur.y[j], 0)} de cada 100.`,
        CL = I.examen.clases,
        mej = ordC
          .slice(0, 3)
          .map((c) => CL[c][0])
          .join(', '),
        peo = ordC
          .slice(-3)
          .reverse()
          .map((c) => CL[c][0])
          .join(', ');
      escena({
        ia: 'dibujo',
        id: 'pared',
        t: TP(2),
        p: `Entre ${nc} cosas posibles. Cada punto es un dibujo que nunca había visto; relleno, lo acertó. A ciegas se rellenarían ${num(bits.length / nc)}.`,
        mandos: [
          {
            rango: 'Cuánto dibujo le enseñas',
            min: 0,
            max: 4,
            paso: 1,
            valor: 2,
            lee: (v) => cortes[v] + ' %',
            pon: (v, st) => {
              st.j = v;
              tit('pared', TP(v));
              const q = document.querySelector('#r-pared .rival');
              if (q) q.textContent = num(I.examen.rival.filas[v].rival);
              R.forma();
            },
          },
        ],
        cifra: (st) => [num(st.b), `de ${num(bits.length)}`],
        forma(z, st) {
          const j = bitDe((st.j ??= 2)),
            tr = !z.grande,
            co = tr ? por : nc,
            fi = tr ? nc : por,
            W = z.x1 - z.x0,
            H = z.y1 - z.y0,
            sx = W / co,
            sy = H / fi,
            r = Math.max(0.75, Math.min(sx, sy) * 0.44);
          let i = 0,
            b = 0;
          for (let c = 0; c < nc; c++) {
            const q = ordC[c] * por,
              l = [];
            for (let k = 0; k < por; k++) l.push(q + k);
            l.sort(
              (a, b) =>
                (bits[b] ? 31 - Math.clz32(bits[b] & -bits[b]) : 9) -
                (bits[a] ? 31 - Math.clz32(bits[a] & -bits[a]) : 9),
            );
            for (let k = 0; k < por; k++) {
              const s = (bits[l[k]] >> j) & 1;
              b += s;
              const u = tr ? k : c,
                v = tr ? c : por - 1 - k;
              pon(
                i,
                z.x0 + (u + 0.5) * sx,
                z.y0 + (v + 0.5) * sy,
                s ? r : r * 0.8,
                s ? 'con' : 'fondo',
                s ? 1 : 0.55,
              );
              (st.q ??= new Int32Array(bits.length))[i++] = l[k];
            }
          }
          st.b = b;
          return i;
        },
        ejes(z, st) {
          return z.grande
            ? txt(z.x0, z.y1 + 24, `las que mejor reconoce: ${esc(mej)}`) +
                txt(z.x1, z.y1 + 24, `las que peor: ${esc(peo)}`, { a: 'end' })
            : '';
        },
        dice(i, st) {
          if (i >= bits.length) return '';
          const q = st.q[i],
            c = Math.floor(q / por),
            cl = I.examen.clases[c],
            si = (bits[q] >> bitDe(st.j)) & 1;
          return `Era ${esc(cl[0])}. ${si ? '<b>Lo acertó.</b>' : '<b>Falló.</b>'}<br>Con el dibujo entero acierta ${cl[2]} de 100${cl[4][0] ? `; lo confunde con ${esc(I.nombres[cl[4][0][0]])}` : ''}.`;
        },
        pie: `Son dibujos que el juego de Google dio por buenos.${I.examen.rival ? ` Viendo lo mismo, buscar los más parecidos entre ${num(I.examen.rival.guardados)} acierta <span class="rival">${num(I.examen.rival.filas[2].rival)}</span> de cada 100. Con el dibujo entero, otra red que solo ve la foto acierta ${num(I.decisiones.find((q) => q.juez).juez.acierta)}; ella, ${num(cur.y[4])}.` : ''}`,
        tabla: tabI,
      });
      // juega tú: un dibujo del examen, al azar, contra ella
      const mu = I.examen.muestra,
        baraja = (l) =>
          l
            .map((x) => [Math.random(), x])
            .sort((a, b) => a[0] - b[0])
            .map((x) => x[1]);
      const reparteA = (st) => {
        st.k = (Math.random() * mu.length) | 0;
        st.j = 1;
        st.r = null;
        st.ya = {};
        const m = mu[st.k],
          o = [m.c];
        for (const c of [
          m.r[1][0],
          m.r[1][2],
          m.r[1][4],
          ...CL[m.c][4].map((q) => q[0]),
          ...CL[m.c][3].map((q) => q[0]),
          ...baraja([...Array(nc).keys()]),
        ])
          if (o.length < 4 && !o.includes(c)) o.push(c);
        st.o = baraja(o);
      };
      escena({
        ia: 'dibujo',
        id: 'adivina',
        lado: 1,
        t: '¿Qué es esto?',
        p: 'Un dibujo del examen, a medias y al azar. Contesta tú. La que dibuja contesta a la vez, viendo lo mismo.',
        html: '<div class="ops"></div><p class="res" aria-live="polite"></p><div class="mandos jue"></div>',
        monta(a, st) {
          st.t = [];
          st.e = [];
          reparteA(st);
          const ops = a.querySelector('.ops'),
            res = a.querySelector('.res'),
            ju = a.querySelector('.jue'),
            bot = (t, f, c = '') => {
              const b = document.createElement('button');
              b.type = 'button';
              b.className = 'bot ' + c;
              b.textContent = t;
              b.addEventListener('click', f);
              ju.append(b);
              return b;
            };
          const mas = bot(
              'Enséñame más',
              () => {
                if (st.j < 3) st.j++;
                pinta();
                R.forma();
              },
              'leve',
            ),
            otro = bot('Otro dibujo', () => {
              reparteA(st);
              pinta();
              R.forma(0.9);
            }),
            N = (c) => esc(I.nombres[c]);
          const piensa = () => {
            const k = st.k,
              j = st.j,
              m = mu[k],
              f = window.PIEZAS?.dibujo?.mira;
            if (st.ya[j] || !f) return;
            let t;
            st.ya[j] = {};
            Promise.resolve(st.tibio || f(mu[(k + 1) % mu.length].t, mu[(k + 1) % mu.length].n[1]))
              .then(() => {
                st.tibio = 1;
                t = performance.now();
                return f(m.t, m.n[j]);
              })
              .then((l) => {
                if (st.k !== k) return;
                st.ya[j] = {
                  c: l[0].clase,
                  p: l[0].p,
                  ms: Math.max(1, Math.round(performance.now() - t)),
                };
                if (st.r == null && st.j === j) pinta();
              })
              .catch(() => {});
          };
          const pinta = () => {
            const m = mu[st.k];
            if (st.r == null && document.body) piensa();
            ops.innerHTML = st.o
              .map((c) => `<button type="button" class="bot" data-c="${c}">${N(c)}</button>`)
              .join('');
            for (const b of ops.children) {
              const c = +b.dataset.c;
              b.disabled = st.r != null;
              if (st.r != null) b.classList.add(c === m.c ? 'si' : c === st.r ? 'no' : 'ya');
              b.addEventListener('click', () => {
                const el = st.ya[st.j]?.ms ? st.ya[st.j].c : m.r[st.j][0];
                st.r = c;
                st.v = st.j;
                st.t.push(c === m.c);
                st.e.push(el === m.c);
                if (st.t.length > 10) {
                  st.t.shift();
                  st.e.shift();
                }
                st.j = 4;
                pinta();
                R.forma();
              });
            }
            mas.hidden = st.r != null || st.j >= 3;
            otro.hidden = st.r == null;
            const y = st.ya[st.r == null ? st.j : st.v],
              q = st.r != null && (y?.ms ? [y.c, Math.round(y.p * 100)] : m.r[st.v]);
            res.innerHTML =
              st.r == null
                ? y?.ms
                  ? `Ella ya ha contestado, en ${num(y.ms)} ${y.ms > 1 ? 'milisegundos' : 'milisegundo'} y en tu aparato.`
                  : ''
                : `Era <b>${N(m.c)}</b>. ${q[0] === m.c ? `Ella acertó, segura al ${q[1]} %.` : `Ella dijo ${N(q[0])}.`}`;
          };
          pinta();
        },
        forma(z, st) {
          const m = mu[st.k],
            g = ancha(),
            A = g
              ? [innerWidth * 0.48, 110, innerWidth - 90, innerHeight - 96]
              : [
                  z.x0 + (innerWidth < 701 && innerHeight <= 640 ? 128 : 0),
                  z.y0,
                  z.x1,
                  z.y1 + (st.t.length ? -6 : 18),
                ],
            ve = m.n[st.j],
            pts = [];
          let v = 0;
          for (const t of m.t)
            for (let i = 0; i < t.length; i += 2) pts.push([t[i], t[i + 1], i === 0, ++v]);
          const vis = pts.filter((q) => q[3] <= ve),
            xs = vis.map((q) => q[0]),
            ys = vis.map((q) => q[1]),
            x0 = Math.min(...xs),
            x1 = Math.max(...xs),
            y0 = Math.min(...ys),
            y1 = Math.max(...ys),
            e =
              Math.min(
                (A[2] - A[0]) / Math.max(70, x1 - x0),
                (A[3] - A[1]) / Math.max(70, y1 - y0),
              ) * 0.82,
            ox = (A[0] + A[2]) / 2 - ((x0 + x1) / 2) * e,
            oy = (A[1] + A[3]) / 2 - ((y0 + y1) / 2) * e,
            paso = (g ? 5.4 : 4.2) / e;
          let i = 0;
          for (let q = 1; q < pts.length; q++) {
            const a = pts[q - 1],
              b = pts[q];
            if (b[2]) continue;
            const k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / paso)),
              si = b[3] <= ve,
              nu = st.r != null && b[3] > m.n[st.v];
            for (let w = 0; w < k; w++)
              pon(
                i++,
                ox + (a[0] + ((b[0] - a[0]) * w) / k) * e,
                oy + (a[1] + ((b[1] - a[1]) * w) / k) * e,
                g ? 4.6 : 3.2,
                nu ? 'con' : 'hielo',
                si ? 1 : 0,
              );
          }
          st.m = i;
          const X = g ? 28 + 64 : z.x0 + 58,
            Y = g ? innerHeight - 112 : z.y0 - 22;
          st.p = [g ? 28 : z.x0, Y];
          if (g)
            for (const [l, d] of [
              [st.t, 0],
              [st.e, 34],
            ])
              l.forEach((ok, k) =>
                pon(i++, X + k * 24 + 8, Y + d, 8, ok ? 'con' : 'sin', 1, ok ? 1 : 0),
              );
          return i;
        },
        ejes(z, st) {
          if (!st.t?.length) return '';
          const s = (l) => l.filter(Boolean).length;
          return ancha()
            ? txt(st.p[0], st.p[1] + 6, 'Tú', { c: 'g' }) +
                txt(st.p[0], st.p[1] + 40, 'Ella', { c: 'g' }) +
                txt(28 + 64 + st.t.length * 24 + 16, st.p[1] + 6, s(st.t), { c: 'g' }) +
                txt(28 + 64 + st.t.length * 24 + 16, st.p[1] + 40, s(st.e), { c: 'g' })
            : txt(z.x1, z.y1 + 12, `Tú ${s(st.t)}, ella ${s(st.e)}, de ${st.t.length}`, {
                a: 'end',
                c: 'g',
              });
        },
        tabla: tabI,
      });
      // la prueba a ciegas del jurado: los mismos comienzos con la red de antes y con la de ahora
      const MJ = DT.mejora;
      if (MJ?.dibujos?.length) {
        // n puntos repartidos a lo largo de los trazos: así cada luz del dibujo de antes tiene su
        // sitio en el de ahora
        const reparte = (T, n) => {
            const S = [];
            let L = 0;
            for (const t of T) {
              if (t.length < 4) {
                S.push([t[0], t[1], t[0], t[1], 2]);
                L += 2;
                continue;
              }
              for (let q = 2; q < t.length; q += 2) {
                const l = Math.max(0.5, Math.hypot(t[q] - t[q - 2], t[q + 1] - t[q - 1]));
                S.push([t[q - 2], t[q - 1], t[q], t[q + 1], l]);
                L += l;
              }
            }
            const P = [];
            let k = 0,
              a = 0;
            for (let i = 0; i < n; i++) {
              const d = ((i + 0.5) * L) / n;
              while (k < S.length - 1 && a + S[k][4] < d) a += S[k++][4];
              const s = S[k],
                u = lim((d - a) / s[4], 0, 1);
              P.push([s[0] + (s[2] - s[0]) * u, s[1] + (s[3] - s[1]) * u]);
            }
            return P;
          },
          cambia = (st, v) => {
            st.s = v;
            R.forma();
            const b = st.b;
            if (b) {
              b.setAttribute('aria-checked', !!v);
              b.lastChild.textContent = v ? 'La red de antes' : 'La red de ahora';
            }
          };
        // en pantallas bajas, dos filas en vez de tres: si no, los dibujos quedan de 25 píxeles
        const cu = ancha() ? (innerHeight < 760 ? 22 : 32) : 8;
        escena({
          ia: 'dibujo',
          id: 'antes',
          t: `A la primera se entendían ${num((100 * MJ.nombres.antes[0]) / MJ.nombres.antes[1])} de cada 100. Ahora, ${num((100 * MJ.nombres.ahora[0]) / MJ.nombres.ahora[1])}.`,
          p: ancha()
            ? `Lo dicen revisores de IA que ponen nombre a ciegas, entre 256 cosas. Practicó con premio: terminaba 16 veces el mismo comienzo, otras redes ponían nota y aprendía de lo mejor y de lo peor. En oscuro, lo que se le da; en color, lo que pone ella.`
            : `Lo dicen revisores de IA, a ciegas, entre 256 cosas. Terminaba 16 veces cada comienzo, otras redes ponían nota y aprendía de lo mejor y lo peor. En color, lo que pone ella.`,
          mandos: [
            {
              quita: ['La red de ahora', 'La red de antes'],
              pon: (v, st) => {
                st.mano = 1;
                st.s = v ? 1 : 0;
                R.forma();
              },
            },
          ],
          entra(st) {
            st.b = this.mandos[0].b;
            st.mano = 0;
            cambia(st, 1);
          },
          vive(t, z, st) {
            if (!st.mano && st.s && t > 3.4) cambia(st, 0);
          },
          forma(z, st) {
            const g = z.grande,
              l = MJ.dibujos.slice(0, g ? cu : 8),
              co = g ? (z.x1 - z.x0 < 860 ? 8 : 11) : 4,
              W = (z.x1 - z.x0) / co,
              H = (z.y1 - z.y0 + (g ? 24 : 0)) / Math.ceil(l.length / co),
              ro = g ? 20 : 15,
              la = Math.min(W * 0.8, H - ro - (g ? 10 : 4)),
              nb = g ? 70 : 60,
              na = g ? 124 : 110,
              r = g ? 1.55 : 1.25;
            st.s ??= 0;
            st.n = nb + na;
            st.l = [];
            let i = 0;
            l.forEach((d, k) => {
              const xs = [],
                ys = [];
              for (const T of [d.d, d.a[1], d.n[1]])
                for (const t of T)
                  for (let q = 0; q < t.length; q += 2) {
                    xs.push(t[q]);
                    ys.push(t[q + 1]);
                  }
              const x0 = Math.min(...xs),
                x1 = Math.max(...xs),
                y0 = Math.min(...ys),
                y1 = Math.max(...ys),
                e = la / Math.max(x1 - x0, y1 - y0),
                cx = z.x0 + W * ((k % co) + 0.5),
                cy = z.y0 + H * Math.floor(k / co) + (H - ro) / 2,
                X = (x) => cx + (x - (x0 + x1) / 2) * e,
                Y = (y) => cy + (y - (y0 + y1) / 2) * e;
              st.l.push([cx, cy + (H - ro) / 2 + (g ? 9 : 7), d]);
              for (const [x, y] of reparte(d.d, nb)) pon(i++, X(x), Y(y), r, 'hielo');
              for (const [x, y] of reparte(st.s ? d.a[1] : d.n[1], na))
                pon(i++, X(x), Y(y), r * 1.1, st.s ? 'sin' : 'con');
            });
            return i;
          },
          ejes(z, st) {
            return st.l
              .map(([x, y, d]) =>
                txt(x, y, esc((st.s ? d.a : d.n)[0].replace('balón de baloncesto', 'balón')), {
                  a: 'middle',
                  c: z.grande ? '' : 'p',
                }),
              )
              .join('');
          },
          dice(i, st) {
            const d = st.l[Math.floor(i / st.n)]?.[2];
            return d
              ? `${esc(d.n[0][0].toUpperCase() + d.n[0].slice(1))}. ${d.v === 2 ? 'Los dos revisores eligen' : d.v ? 'Uno de los dos revisores elige' : 'Ningún revisor elige'} la de ahora.`
              : '';
          },
          pie: ancha()
            ? `Se ven ${cu} de los ${num(MJ.casos)} comienzos de la prueba, sacados a suerte. Revisores de IA, del mismo tipo que los que la guiaron y sin saber cuál es cuál, eligen la de ahora ${num(MJ.votos[0])} veces de ${num(MJ.votos[1])}. Un juez de fotos, otra IA que pone notas más altas, dice de ${num(MJ.juezAntes, 0)} a ${num(MJ.juezAhora, 0)}. Lo que costó: ${MJ.bajan} cosas de ${MJ.cosas} se entienden menos y, sobre todo, se repetía. Con premio también por variar, ha recuperado casi dos tercios de lo perdido con un intento, y un tercio eligiendo entre 48.`
            : `Sacados a suerte. Un juez de fotos, que pone notas más altas, dice de ${num(MJ.juezAntes, 0)} a ${num(MJ.juezAhora, 0)}. Se repetía. Con premio también por variar, ha recuperado casi dos tercios de lo perdido con un intento, y un tercio entre 48.`,
          tabla: tabI,
        });
      }
      // el mismo encargo doce veces: la que se repetía y la de ahora, que también cobra por variar
      if (MJ?.repite?.length) {
        const RP = MJ.repite,
          cR = () => (ancha() ? 12 : 6),
          fR = () => (ancha() && innerHeight >= 760 ? 4 : 3),
          cambiaR = (st, v) => {
            st.s = v;
            R.forma();
            const b = st.b;
            if (b) {
              b.setAttribute('aria-checked', !!v);
              b.lastChild.textContent = v ? 'La que se repetía' : 'La red de ahora';
            }
          },
          cienR = (l) => num((100 * l[0]) / l[1]),
          VR = MJ.variedad,
          luces = (T, n) => {
            const S = [];
            let L = 0;
            for (const t of T) {
              if (t.length < 4) {
                S.push([t[0], t[1], t[0], t[1], 2]);
                L += 2;
                continue;
              }
              for (let q = 2; q < t.length; q += 2) {
                const l = Math.max(0.5, Math.hypot(t[q] - t[q - 2], t[q + 1] - t[q - 1]));
                S.push([t[q - 2], t[q - 1], t[q], t[q + 1], l]);
                L += l;
              }
            }
            const P = [];
            let k = 0,
              a = 0;
            for (let i = 0; i < n; i++) {
              const d = ((i + 0.5) * L) / n;
              while (k < S.length - 1 && a + S[k][4] < d) a += S[k++][4];
              const s = S[k],
                u = lim((d - a) / s[4], 0, 1);
              P.push([s[0] + (s[2] - s[0]) * u, s[1] + (s[3] - s[1]) * u]);
            }
            return P;
          };
        escena({
          ia: 'dibujo',
          id: 'repite',
          t: 'Repetía casi el mismo dibujo. Ahora varía más.',
          p: ancha()
            ? 'El mismo comienzo, doce veces, con un solo intento. Al practicar con premio aprendió a repetir lo que funcionaba. Entonces le dimos premio también por no parecerse a sus otros intentos.'
            : 'El mismo comienzo, seis veces, con un solo intento. Al practicar con premio, repetía lo que funcionaba. Ahora cobra también por no parecerse a sus otros intentos.',
          mandos: [
            {
              quita: ['La red de ahora', 'La que se repetía'],
              pon: (v, st) => {
                st.mano = 1;
                cambiaR(st, v ? 1 : 0);
              },
            },
            {
              boton: fR() === 4 ? 'Otras cuatro' : 'Otras tres',
              pon: (st) => {
                st.mano = 1;
                st.k = ((st.k || 0) + fR()) % RP.length;
                R.forma(1.1);
              },
            },
          ],
          entra(st) {
            st.b = this.mandos[0].b;
            st.q = this.mandos[1].b;
            st.mano = 0;
            st.k ??= 0;
            cambiaR(st, 1);
          },
          vive(t, z, st) {
            if (!st.mano && st.s && t > 3.8) cambiaR(st, 0);
          },
          forma(z, st) {
            const g = z.grande,
              n = fR(),
              l = ((st.k ??= 0), Array.from({ length: n }, (_, i) => RP[(st.k + i) % RP.length])),
              co = cR(),
              iz = g ? 118 : 0,
              W = (z.x1 - z.x0 - iz) / co,
              H = (z.y1 - z.y0 + (g ? 20 : 0)) / n,
              ro = g ? 0 : 15,
              la = Math.min(W * 0.8, H - ro - (g ? 12 : 5)),
              nb = g ? 34 : 26,
              na = g ? 78 : 58,
              r = g ? 1.4 : 1.1;
            if (st.q) st.q.textContent = n === 4 ? 'Otras cuatro' : 'Otras tres';
            st.s ??= 0;
            st.n = nb + na;
            st.co = co;
            st.l = [];
            let i = 0;
            l.forEach((d, f) => {
              const cy = z.y0 + H * f + (H + ro) / 2;
              st.l.push([z.x0, g ? cy + 4 : z.y0 + H * f + 10, d]);
              (st.s ? d.a : d.n).slice(0, co).forEach((T, k) => {
                const xs = [],
                  ys = [];
                for (const q of [d.d, T])
                  for (const t of q)
                    for (let j = 0; j < t.length; j += 2) {
                      xs.push(t[j]);
                      ys.push(t[j + 1]);
                    }
                const x0 = Math.min(...xs),
                  x1 = Math.max(...xs),
                  y0 = Math.min(...ys),
                  y1 = Math.max(...ys),
                  e = la / Math.max(x1 - x0, y1 - y0, 1),
                  cx = z.x0 + iz + W * (k + 0.5),
                  X = (x) => cx + (x - (x0 + x1) / 2) * e,
                  Y = (y) => cy + (y - (y0 + y1) / 2) * e;
                for (const [x, y] of luces(d.d, nb)) pon(i++, X(x), Y(y), r, 'hielo');
                for (const [x, y] of luces(T, na))
                  pon(i++, X(x), Y(y), r * 1.1, st.s ? 'sin' : 'con');
              });
            });
            return i;
          },
          ejes(z, st) {
            return st.l
              .map(([x, y, d]) => txt(x, y, esc(d.c), { c: z.grande ? '' : 'p' }))
              .join('');
          },
          dice(i, st) {
            const d = st.l[Math.floor(i / st.n / st.co)]?.[2];
            return d
              ? `${esc(d.c[0].toUpperCase() + d.c.slice(1))}. Diferencia entre 16 intentos: ${num(d.v[0], 2)} la que se repetía, <b>${num(d.v[1], 2)}</b> la de ahora.`
              : '';
          },
          pie: ancha()
            ? `La bicicleta la ponemos nosotros; las demás salen a suerte. De 0, el mismo dibujo, a 1, nada en común: de ${num(VR.repetia[0], 2)} a ${num(VR.nueva[0], 2)} de media en 256 cosas; dibujos de personas, sin partir del mismo comienzo, ${num(VR.personas[0], 2)}. Eligiendo entre 48 varía menos, y ahí ha subido poco: de ${num(MJ.variedad48.repetia, 2)} a ${num(MJ.variedad48.nueva, 2)}. Se entiende igual: ${cienR(MJ.nombres.repetia)} y ${cienR(MJ.nombres.ahora)} de cada 100 con un intento, ${cienR(MJ.nombres.repetia48)} y ${cienR(MJ.nombres.ahora48)} entre 48. Con un intento, revisores de IA prefieren por poco la que se repetía, ${num(MJ.gusta[0])} veces de ${num(MJ.gusta[1])}.`
            : `De 0, el mismo dibujo, a 1, nada en común: de ${num(VR.repetia[0], 2)} a ${num(VR.nueva[0], 2)}; eligiendo entre 48, solo de ${num(MJ.variedad48.repetia, 2)} a ${num(MJ.variedad48.nueva, 2)}. Se entiende igual, pero con un intento revisores de IA prefieren por poco la que se repetía.`,
          tabla: tabI,
        });
      }
      // la red pública de referencia, sketch-rnn de Google, con los mismos comienzos: arriba la
      // suya, debajo la nuestra
      const GO = DT.google;
      if (GO?.dibujos?.length) {
        const J = GO.juez,
          PG = GO.parejas,
          NO = GO.nombres,
          de100 = (l) => num(Math.round((100 * l[0]) / l[1])),
          bajaG = () => ancha() && innerHeight < 760 && innerWidth >= 1100,
          cuan = () => (bajaG() ? 3 : ancha() && innerWidth >= 1000 ? 8 : 4),
          mil = (x) => num(x / 1e6, x < 1e7 ? 1 : 0),
          ent = (j) => num(Math.round((100 * j[0]) / GO.casos)),
          LG = ancha()
            ? ['Eligiendo entre 48', 'Un solo intento']
            : ['Elige entre 48', 'Un intento'],
          cambiaG = (st, v) => {
            st.s = v;
            const b = st.b;
            if (b) {
              b.setAttribute('aria-checked', !v);
              b.lastChild.textContent = LG[v ? 0 : 1];
            }
            R.forma();
          },
          reparteG = (T, n) => {
            const S = [];
            let L = 0;
            for (const t of T) {
              if (t.length < 4) {
                S.push([t[0], t[1], t[0], t[1], 2]);
                L += 2;
                continue;
              }
              for (let q = 2; q < t.length; q += 2) {
                const l = Math.max(0.5, Math.hypot(t[q] - t[q - 2], t[q + 1] - t[q - 1]));
                S.push([t[q - 2], t[q - 1], t[q], t[q + 1], l]);
                L += l;
              }
            }
            const P = [];
            let k = 0,
              a = 0;
            for (let i = 0; i < n; i++) {
              const d = ((i + 0.5) * L) / n;
              while (k < S.length - 1 && a + S[k][4] < d) a += S[k++][4];
              const s = S[k] || [0, 0, 0, 0, 1],
                u = lim((d - a) / s[4], 0, 1);
              P.push([s[0] + (s[2] - s[0]) * u, s[1] + (s[3] - s[1]) * u]);
            }
            return P;
          };
        escena({
          ia: 'dibujo',
          id: 'google',
          t: 'Dibujando, empata con la de Google. Eligiendo, gana.',
          p: ancha()
            ? `sketch-rnn, de Google, también termina dibujos: son ${num(GO.redesSuyas)} redes, una por cosa, y ${mil(GO.numerosSuyos)} millones de números. La nuestra es una sola, de ${mil(GO.numerosNuestros)}. Con un intento, empatan. Con 48, gana porque sabe cuál vale. La de Google, eligiendo a su manera, no mejora; si la nuestra elige también por ella, vuelven a empatar.`
            : `Lo dicen revisores de IA. La suya son ${mil(GO.numerosSuyos)} millones de números; la nuestra, ${mil(GO.numerosNuestros)}. Gana porque sabe elegir: si elige por las dos, empatan.`,
          mandos: [
            {
              quita: LG,
              pon: (v, st) => {
                st.mano = 1;
                st.s = v ? 0 : 1;
                R.forma();
              },
            },
            {
              boton: ancha()
                ? `Otras ${{ 3: 'tres', 4: 'cuatro', 8: 'ocho' }[cuan()]}, a suerte`
                : 'Otras cuatro',
              pon: (st) => {
                st.mano = 1;
                st.o = ((st.o || 0) + cuan()) % (GO.dibujos.length - (GO.dibujos.length % cuan()));
                R.forma(1.1);
              },
            },
          ],
          entra(st) {
            st.b = this.mandos[0].b;
            st.mano = 0;
            st.o = 0;
            cambiaG(st, 0);
          },
          vive(t, z, st) {
            if (!st.mano && !st.s && t > 4) cambiaG(st, 1);
          },
          // en pantallas anchas y bajas, los dibujos van a la derecha del texto: debajo quedarían
          // de 40 píxeles
          forma(z, st) {
            if (bajaG()) Object.assign(z, { x0: z.W * 0.545, y0: 96 });
            const g = z.grande,
              n = cuan(),
              m = (st.s ??= 0),
              l = GO.dibujos.slice((st.o ??= 0), st.o + n),
              W = (z.x1 - z.x0) / n,
              ro = g ? 26 : 20,
              pi = g ? 22 : 18,
              Hm = (z.y1 - z.y0 + (g ? 20 : 0) - pi) / 2,
              la = Math.min(W * (g ? 0.84 : 0.9), Hm - ro - (g ? 14 : 8)),
              H = Math.min(Hm, la + ro + 30),
              nb = g ? 70 : 60,
              na = g ? 270 : 210,
              r = Math.max(0.75, Math.min(g ? 1.5 : 1.2, la / 70));
            st.n = nb + na;
            st.l = [];
            st.f = [z.y0 + (g ? 14 : 12), z.y0 + H + (g ? 14 : 12)];
            let i = 0;
            l.forEach((d, k) => {
              const cx = z.x0 + W * (k + 0.5);
              for (const f of [0, 1]) {
                const xs = [],
                  ys = [];
                for (const T of [d.d, (f ? d.n : d.g)[m]])
                  for (const t of T)
                    for (let q = 0; q < t.length; q += 2) {
                      xs.push(t[q]);
                      ys.push(t[q + 1]);
                    }
                const x0 = Math.min(...xs),
                  x1 = Math.max(...xs),
                  y0 = Math.min(...ys),
                  y1 = Math.max(...ys),
                  e = Math.min(
                    la / Math.max(y1 - y0, 1),
                    (W * (g ? 0.84 : 0.9)) / Math.max(x1 - x0, 1),
                    g ? 1.1 : 0.7,
                  ),
                  cy = z.y0 + H * f + ro + la / 2,
                  X = (x) => cx + (x - (x0 + x1) / 2) * e,
                  Y = (y) => cy + (y - (y0 + y1) / 2) * e;
                for (const [x, y] of reparteG(d.d, nb)) pon(i++, X(x), Y(y), r, 'hielo');
                for (const [x, y] of reparteG((f ? d.n : d.g)[m], na))
                  pon(i++, X(x), Y(y), r * 1.1, f ? 'con' : 'sin');
              }
              st.l.push([cx, z.y0 + 2 * H + pi - 6, d]);
            });
            return i;
          },
          ejes(z, st) {
            const g = z.grande,
              m = st.s,
              q = NO[m ? 'entre48' : 'uno'],
              a = de100(q.suya),
              b = de100(q.nuestra);
            return (
              [
                `sketch-rnn, de Google: se entienden ${a} de cada 100`,
                `La nuestra: se entienden ${b} de cada 100`,
              ]
                .map((t, f) => txt(z.x0, st.f[f], t, { c: g ? '' : 'p' }))
                .join('') +
              st.l
                .map(([x, y, d]) => txt(x, y, esc(d.c), { a: 'middle', c: g ? '' : 'p' }))
                .join('')
            );
          },
          dice(i, st) {
            const k = Math.floor(i / st.n),
              d = st.l[k >> 1]?.[2];
            if (!d) return '';
            const q = k & 1 ? d.r[st.s] : d.r[2 + st.s];
            return `${esc(d.c[0].toUpperCase() + d.c.slice(1))}, ${k & 1 ? '<b>la nuestra</b>' : '<b>sketch-rnn</b>'}: el juez de fotos ${q ? 'lo reconoce' : 'no lo reconoce'}.${st.s ? ` De tres revisores de IA, ${['los tres prefieren la suya', 'uno prefiere la nuestra', 'dos prefieren la nuestra', 'los tres prefieren la nuestra'][d.v]}.` : ''}`;
          },
          pie: ancha()
            ? `Sacados a suerte de ${num(GO.casos)} comienzos de personas. Cuántos se entienden lo dicen revisores de IA que les ponen nombre sin saber de quién son. Un juez de fotos nos pone mejor, ${ent(J.nuestra1)} a ${ent(J.suya1)} y ${ent(J.nuestra48)} a ${ent(J.suya48)}, pero aprendió de la misma colección de dibujos que el que daba el premio. sketch-rnn es de 2017.`
            : `Sacados a suerte de ${num(GO.casos)}. No saben de quién es cada uno. Un juez de fotos nos pone mejor, con un intento ${ent(J.nuestra1)} a ${ent(J.suya1)}, pero se parece al del premio.`,
          tabla() {
            const s = (x) => (x > 0 ? '+' : x < 0 ? '−' : '') + num(Math.abs(x), 1),
              D = GO.dif,
              fila = (t, a, b, k) => [
                t,
                num(J[a][1], 1),
                num(J[b][1], 1),
                `${s(D[k][0])}<br><small>entre ${s(D[k][1])} y ${s(D[k][2])}</small>`,
              ],
              v = (t, k) => [
                t,
                num(PG[k].nuestra),
                num(PG[k].suya),
                `${num(PG[k].parte, 1)} %<br><small>entre ${num(PG[k].margen[0], 1)} y ${num(PG[k].margen[1], 1)}</small>`,
              ],
              N = GO.notas,
              no = (t, k) => [t, num(N[k].media, 2), num(N[k].flojos, 1) + ' %'];
            return `<h3>Contra sketch-rnn, de Google</h3><p>Las ${num(GO.cosas)} cosas que tienen las dos, ${num(GO.casos)} dibujos de personas que la nuestra no había visto. Se enseña la primera cuarta parte del trazo y se dice qué es. Las reglas se escribieron antes de medir. De cada cosa se usó la red de Google que menos se equivocaba, con la temperatura que mejor le iba y, de sus formas de elegir, la mejor.</p><h4>A ciegas: qué es cada dibujo</h4>${tabla(
              ['Se entienden, de cada 100', 'La nuestra', 'sketch-rnn', 'Diferencia'],
              [
                ['Un intento', 'uno'],
                ['Eligiendo entre 48, cada una con su nota', 'entre48'],
                ['Eligiendo entre 48, la nuestra en las dos', 'mismo'],
                ['La nuestra antes de practicar con premio, un intento', 'antes'],
              ].map(([t, k]) => [
                t,
                num((100 * NO[k].nuestra[0]) / NO[k].nuestra[1], 1),
                num((100 * NO[k].suya[0]) / NO[k].suya[1], 1),
                `${s(NO[k].dif[0])}<br><small>entre ${s(NO[k].dif[1])} y ${s(NO[k].dif[2])}</small>`,
              ]),
            )}<p>${num(NO.revisores)} revisores de IA vieron los dibujos mezclados, sin saber de quién era cada uno, y dijeron qué era cada cosa entre las 256. No se les preguntó cuál preferían, y ninguno vio dos finales del mismo comienzo. Son ${num(NO.uno.nuestra[1])} dibujos de cada red en la primera fila y en la tercera, y ${num(NO.entre48.nuestra[1])} en las otras dos. Con un intento, es un empate. Terminados por personas, entienden ${de100(NO.persona)}.</p><h4>¿Y contra lo mejor de sketch-rnn?</h4><p>Elegir con su propia nota no la mejora: en los 376 comienzos que se miraron de las dos formas, de 74,2 pasa a 70,5 (−3,7; entre −8,8 y +1,6). Así que lo mejor suyo es un solo intento. La nuestra, eligiendo entre 48, también gana a ese: 84,6 a 74,2, +10,4, entre +4,8 y +16,0.</p><h4>Y si elige la misma</h4><p>La tercera fila dice de dónde sale la ventaja. Si es la nuestra la que elige entre los 48 de sketch-rnn, los suyos suben a ${de100(NO.elige.nuestra)}, y las dos se entienden igual. La diferencia es saber cuál de los 48 vale. Hay dos cosas que nos pueden ayudar: nuestra red no puede leer los dibujos de Google muy largos, y los descarta; y aprendió a puntuar con los suyos. El juez de fotos sí nos da ahí ventaja, ${num(GO.mismo.juez[0][1], 1)} a ${num(GO.mismo.juez[1][1], 1)}: +${num(GO.mismo.dif[0], 1)}, entre +${num(GO.mismo.dif[1], 1)} y +${num(GO.mismo.dif[2], 1)}. Pero en esos dibujos nos pone 11 puntos de más, y a la de Google, 7. Con una red nuestra de antes, eligiendo también ella por las dos, ganaban los dibujos de Google, 90 a 81 según ese juez.</p><h4>Cuántos reconoce el juez de fotos, de cada 100</h4>${tabla(['', 'La nuestra', 'sketch-rnn', 'Diferencia'], [fila('Un intento', 'nuestra1', 'suya1', 'nuestra1 menos suya1'), fila('Un intento, la misma temperatura (0,62)', 'nuestra1', 'suya62', 'nuestra1 menos suya62'), fila('Eligiendo entre 48', 'nuestra48', 'suya48', 'nuestra48 menos suya48'), fila('La nuestra entre 48, la suya a un intento', 'nuestra48', 'suya1', 'nuestra48 menos suya1')])}<p>Si lo que va entre los dos márgenes incluye el cero, es un empate. Este juez aprendió de la misma colección de dibujos que el que daba el premio, y a la nuestra le pone de más. En los mismos dibujos y con un intento, 10 puntos más que los revisores de arriba, y a la de Google, 1. Con 48, 9 y 1. Terminados por la persona que los empezó, se reconocen ${num(J.persona[1], 1)}.</p><h4>A ciegas: cuál prefieren</h4>${tabla(['', 'Votos a la nuestra', 'A sketch-rnn', 'Parte de la nuestra'], [v('Un intento', '1'), v('Eligiendo entre 48', '48'), v('La nuestra entre 48, la suya a un intento', '48 contra 1')])}<h4>A ciegas: nota de 0 a 3</h4>${tabla(['', 'Media', 'Flojos (0 o 1)'], [no('La nuestra, entre 48', 'nuestra48'), no('La nuestra, un intento', 'nuestra1'), no('sketch-rnn, un intento', 'suya1'), no('sketch-rnn, entre 48', 'suya48'), no('La persona', 'persona')])}<h4>Lo que hay que saber</h4><ul><li>Los revisores son IA, no personas, y la nuestra aprendió con notas de revisores parecidos: eso juega a su favor. El juez de fotos no la entrenó, pero se parece al que sí.</li><li>sketch-rnn elige por lo probable que ve cada dibujo, y así no mejora. La nuestra aprendió a ponerse nota, y además vuelve a mirar los ocho mejores para ver si los reconoce.</li><li>La nuestra practicó con premio, y la de Google no. Parte del premio lo daba otra red que mira la foto, distinta del juez pero que aprendió de la misma colección de dibujos, y otra parte, una que imita a revisores como los que votan aquí. Las dos cosas nos ayudan.</li><li>Al menos ${num(GO.vistosPorEllas)} de los ${num(GO.casos)} dibujos están en la parte de entrenar de los datos que Google publicó para ella. No se nota: con un intento, a ciegas, se entienden 74 de cada 100 de esos y 77 de los demás.</li><li>sketch-rnn es de 2017 (Ha y Eck). Es la referencia pública de esta tarea, no lo último que hay.</li></ul>`;
          },
        });
      }
      // el mismo encargo en ocho momentos de su entrenamiento
      const AP = I.aprende;
      if (AP?.momentos?.length)
        escena({
          ia: 'dibujo',
          id: 'aprende-dibujo',
          t: 'Así aprendió a dibujar.',
          p: `El mismo encargo en varios momentos de su entrenamiento, al primer intento y con el mismo azar. ${AP.elige ? `La última columna es como trabaja aquí: empieza ${num(AP.elige.intentos)} y enseña el que cree mejor.` : 'La última columna, después de practicar con sus propios dibujos.'}`,
          forma(z, st) {
            const EL = AP.elige,
              mo = [
                ...(z.grande
                  ? AP.momentos
                  : (EL ? [1, 4, 7] : [1, 2, 4, 7]).map((q) => AP.momentos[q]).filter(Boolean)),
                ...(EL ? [EL] : []),
              ],
              cl = AP.clases,
              iz = z.grande ? 110 : 58,
              hu = EL ? (z.grande ? 22 : 8) : 0,
              W = (z.x1 - z.x0 - iz - hu - (z.grande ? (EL ? 30 : 80) : 0)) / mo.length,
              H = (z.y1 - z.y0 - (z.grande ? 26 : 22)) / cl.length,
              la = Math.min(W * 0.8, H * (z.grande ? 0.86 : 0.82));
            let i = 0;
            st.m = mo.map((m, j) => [z.x0 + iz + W * (j + 0.5) + (m === EL ? hu : 0), m.dibujos]);
            st.c = cl.map((c, f) => [z.y0 + (z.grande ? 26 : 22) + H * (f + 0.5), I.nombres[c]]);
            mo.forEach((m, j) =>
              cl.forEach((c, f) => {
                const T = m.trazos[f],
                  xs = [],
                  ys = [];
                for (const t of T)
                  for (let q = 0; q < t.length; q += 2) {
                    xs.push(t[q]);
                    ys.push(t[q + 1]);
                  }
                const x0 = Math.min(...xs),
                  x1 = Math.max(...xs),
                  y0 = Math.min(...ys),
                  y1 = Math.max(...ys),
                  e = la / Math.max(90, x1 - x0, y1 - y0),
                  ox = st.m[j][0] - ((x0 + x1) / 2) * e,
                  oy = st.c[f][0] - ((y0 + y1) / 2) * e,
                  paso = z.grande ? 2.5 : 1.9,
                  ra = z.grande ? 1.55 : 1.15,
                  co = j === mo.length - 1 ? 'hielo' : 'con';
                for (const t of T) {
                  if (t.length < 4) {
                    pon(i++, ox + t[0] * e, oy + t[1] * e, ra * 1.2, co);
                    continue;
                  }
                  for (let q = 2; q < t.length; q += 2) {
                    const dx = (t[q] - t[q - 2]) * e,
                      dy = (t[q + 1] - t[q - 1]) * e,
                      n = Math.max(1, Math.round(Math.hypot(dx, dy) / paso));
                    for (let w = 0; w < n; w++)
                      pon(
                        i++,
                        ox + t[q - 2] * e + (dx * w) / n,
                        oy + t[q - 1] * e + (dy * w) / n,
                        ra,
                        co,
                      );
                  }
                }
              }),
            );
            return i;
          },
          ejes(z, st) {
            return (
              st.m
                .map(([x, n]) =>
                  txt(
                    x,
                    z.y0 + (z.grande ? 6 : 8),
                    n === undefined
                      ? z.grande
                        ? `elige entre ${num(AP.elige.intentos)}`
                        : 'elige'
                      : n >= 1e6
                        ? `${num(n / 1e6, 1)} ${z.grande && (st.m[1]?.[0] ?? 999) - st.m[0][0] > 132 ? (num(n / 1e6, 1) === '1' ? 'millón' : 'millones') : 'mill.'}`
                        : num(n),
                    { a: 'middle', c: z.grande ? 'g' : '' },
                  ),
                )
                .join('') +
              st.c
                .map(([y, n]) =>
                  txt(z.x0, y + (z.grande ? 6 : 4), esc(n), { c: z.grande ? 'g' : '' }),
                )
                .join('') +
              (z.grande ? txt(z.x0, z.y0 + 6, 'ha visto') : '')
            );
          },
          pie: `Arriba, cuántos dibujos había visto. Hasta ${num(AP.momentos[4].dibujos)}, salen de repetir su entrenamiento con las mismas órdenes; después, son de esta red.${AP.elige && ancha() ? ` Entre ${num(AP.momentos[6].dibujos / 1e6, 1)} y ${num(AP.momentos[7].dibujos / 1e6, 1)} millones, practicó con los suyos.` : ''}`,
          tabla: () =>
            tabI() + (AP.nota ? `<h4>De dónde salen los momentos</h4><p>${esc(AP.nota)}</p>` : ''),
        });
      // un juez distinto, que además encontró un fallo nuestro
      const JU = I.decisiones.find((q) => q.filas?.[0]?.intentos);
      if (JU) {
        const jf = JU.filas,
          jn = JU.casos,
          ob = Math.max(
            0,
            jf.findIndex((f) => f.intentos === 48),
          );
        escena({
          ia: 'dibujo',
          id: 'juez',
          t: JU.descubrio ? 'Otra IA la examina. Nos encontró un fallo.' : 'Otra IA la examina.',
          p: `Le decimos qué dibujar. Al primer intento, el juez reconoce ${num(JU.sin)} de cada 100; eligiendo entre 48, ${num(JU.con)}.${ancha() ? ' Nos pone de más: a ciegas son 83 y 85.' : ''}${JU.descubrio ? ' Con una red de antes, eligiendo solo por la nota que se ponía ella, reconocía 75. Desde entonces los vuelve a mirar.' : ''}`,
          mandos: [
            {
              rango: 'Intentos',
              min: 0,
              max: jf.length - 1,
              paso: 1,
              valor: 0,
              lee: (v) =>
                ancha()
                  ? num(jf[v].intentos)
                  : `${num(jf[v].intentos)}: ${num(jf[v].valor)} de cada 100`,
              pon: (v, st) => {
                st.j = v;
                st.mano = 1;
                R.forma();
              },
            },
          ],
          cm: 0,
          cifra: (st) => [num(jf[st.j ?? 0].valor), 'de cada 100, según el juez'],
          entra(st) {
            st.mano = 0;
          },
          vive(t, z, st) {
            if (st.mano) return;
            const j = lim(Math.floor((t - 1.6) / 1.1), 0, ob);
            if (j !== st.j) {
              st.j = j;
              const q = document.querySelector('#r-juez input');
              if (q) {
                q.value = j;
                q.parentNode.querySelector('output').textContent = ancha()
                  ? num(jf[j].intentos)
                  : `${num(jf[j].intentos)}: ${num(jf[j].valor)} de cada 100`;
              }
              R.forma();
            }
          },
          forma(z, st) {
            const v = Math.round((jf[(st.j ??= 0)].valor * jn) / 100),
              W = z.x1 - z.x0,
              H = z.y1 - z.y0,
              c = Math.ceil(Math.sqrt((jn * W) / H)),
              s = Math.min(W / c, H / Math.ceil(jn / c));
            st.o ??= rejillaAzar(jn);
            for (let i = 0; i < jn; i++) {
              const g = st.o[i] < v;
              pon(
                i,
                z.x0 + ((i % c) + 0.5) * s,
                z.y0 + (Math.floor(i / c) + 0.5) * s,
                s * (g ? 0.41 : 0.33),
                g ? 'con' : 'suave',
                g ? 1 : 0.42,
                g ? 1 : 0,
              );
            }
            return jn;
          },
          pie: `${num(jn)} dibujos empezados por personas. Rellena, el juez reconoce lo que se pedía; se ve cuántos, no cuáles. Terminados por esas mismas personas, reconoce ${num(JU.personas)} de cada 100: ella hace lo más típico, que no es dibujar mejor. ${ancha() ? 'Este juez se parece al que daba el premio y le pone de más. Para revisores que ponen nombres a ciegas, en los mismos 512 comienzos, son 83 con un intento y 85 con 48: elegir casi no suma.' : 'Se parece al del premio y le pone de más: a ciegas son 83 y 85, casi lo mismo.'}`,
          tabla: tabI,
        });
      }
      // aprender más deprisa en la misma máquina
      const de = I.decisiones.find((q) => /programa/i.test(q.decision)),
        c0 = I.curva[0];
      if (de?.alMinuto4)
        escena({
          ia: 'dibujo',
          id: 'entrenador',
          t: `Escribimos un entrenador ${num(de.con / de.sin, 1)} veces más rápido que PyTorch.`,
          p: `PyTorch es el programa habitual para entrenar redes. Cada punto es un dibujo leído en un segundo por la primera red que hicimos, en la misma máquina. Debajo, cómo aprendió la de ahora en ${Math.floor(I.coste.minutos / 60)} h ${I.coste.minutos % 60} min.`,
          ley: [
            ['s', 'PyTorch, a tope: ' + num(de.sin)],
            ['', 'el nuestro: ' + num(de.con)],
          ],
          forma(z, st) {
            const W = z.x1 - z.x0,
              h = z.y1 - z.y0,
              H = Math.min(h * (z.grande ? 0.44 : 0.42), h * 0.62 - 40),
              r = z.grande ? 3.4 : 2;
            let i = 0;
            const bl = (n, x, w, c) => {
              const co = Math.max(1, Math.round(Math.sqrt((n * w) / H))),
                s = w / co;
              for (let k = 0; k < n; k++)
                pon(
                  i++,
                  x + ((k % co) + 0.5) * s,
                  z.y0 + H - (Math.floor(k / co) + 0.5) * s,
                  Math.min(r, s * 0.42),
                  c,
                );
            };
            const a = de.sin / (de.con + de.sin);
            bl(de.sin, z.x0, (W - 40) * a, 'sin');
            bl(de.con, z.x0 + (W - 40) * a + 40, (W - 40) * (1 - a), 'con');
            st.b = i;
            const y = (v) => z.y1 - 22 - (z.y1 - z.y0) * 0.38 * (v / 60),
              x = (m) => z.x0 + 44 + ((W - 60) * m) / (I.coste.minutos * 1.03);
            st.x = x;
            st.y = y;
            c0.x.forEach((m, k) =>
              pon(
                i++,
                x(m),
                y(c0.y[k]),
                z.grande ? 4.5 : 3.2,
                c0.marcas && m > c0.marcas[0].x ? 'con' : 'hielo',
              ),
            );
            return i;
          },
          ejes(z, st) {
            let s = raya(st.x(0), st.y(0), z.x1, st.y(0));
            for (const v of [0, 25, 50])
              s +=
                txt(st.x(0) - 10, st.y(v) + 5, v, { a: 'end' }) +
                (v ? raya(st.x(0), st.y(v), z.x1, st.y(v)) : '');
            for (const m of [60, 120, 180, 240, 300, 360, 420])
              if (m < I.coste.minutos && (z.grande || m % 120 === 0))
                s += txt(st.x(m), st.y(0) + 20, m + ' min', { a: 'middle' });
            if (z.grande && c0.marcas)
              s += txt(
                st.x(c0.marcas[0].x),
                st.y(30),
                'desde aquí practica con sus propios dibujos',
              );
            return (
              s +
              txt(
                z.grande ? st.x(0) : z.x0,
                st.y(60) - 2,
                'aciertos de cada 100, según lo entrenada que está',
                { c: z.grande ? '' : 'p' },
              )
            );
          },
          dice(i, st) {
            const k = i - st.b;
            return k >= 0 && k < c0.x.length
              ? `Minuto ${c0.x[k]}<br><b>${num(c0.y[k], 1)}</b> de cada 100`
              : '';
          },
          pie: `Mediana de tres vueltas, sin tarjeta gráfica. Con los mismos dibujos, el error que calculan los dos se separa 3 partes en 100.000. La red de ahora, 1,7 veces mayor, fue a 1.401 por segundo hasta que empezó a practicar con premio.`,
          tabla: tabI,
        });
      const ME = I.decisiones.find((q) => /memoria/i.test(q.decision));
      viva(
        'dibujo',
        `Sin memoria, ${num(ME.con / ME.sin)} veces menos dibujos.`,
        'Con ella lee tu trazo una vez. Sin ella, lo relee entero para poner cada punto. Es una técnica conocida: apágala y mira.',
      );
    }

    // ================= la que decide =================
    const Q = DT.decide;
    if (Q?.examen?.partidas) {
      const p = Q.examen.partidas,
        n = p.minimo.length,
        fi = Q.examen.filas,
        ord = [...Array(n).keys()].sort(
          (a, b) => (p.imaginando[a] ?? 99) - (p.imaginando[b] ?? 99),
        ),
        lost = n - fi[0].gana;
      const tabD = () =>
        ficha(
          Q,
          `<p>${esc(Q.examen.condiciones)}</p>${tabla(
            ['Quién juega', 'Gana', 'Segundos de media'],
            (
              Q.cuadro?.casos?.flatMap((c) => [
                { ...c, de: Q.cuadro.de },
                ...(/regla/.test(c.red || '') && c.futuros
                  ? [
                      {
                        que: 'Lo mismo, y la regla dice también qué jugadas mirar primero',
                        gana: 462,
                        de: Q.cuadro.de,
                        segundos: 18,
                      },
                    ]
                  : /regla/.test(c.red || '')
                    ? [
                        {
                          que: 'Otra regla posterior, que mira qué contestará la presa: el mejor de cuatro ajustes, sin imaginar',
                          gana: 476,
                          de: Q.cuadro.de,
                          segundos: 15.4,
                        },
                      ]
                    : []),
              ]) || fi
            ).map((f) => [
              esc(f.que),
              `${f.gana} de ${f.de}`,
              f.segundos == null ? '' : num(f.segundos, 1),
            ]),
          )}<h4>Según cuánto imagina</h4>${tabla(
            ['Futuros por jugada', 'Gana'],
            Q.dosis.x.map((x, i) => [num(x), `${Q.dosis.gana[i]} de ${Q.dosis.de}`]),
          )}<p>${esc(Q.exacta.texto)}</p>`,
        );
      const Y = (z, s) => z.y1 - ((z.y1 - z.y0) * s) / 62;
      hecha('decide', {
        t: `${num(Q.coste.numeros)} números para cazarte.`,
        p: ancha()
          ? 'Es la red de tres cazadoras, entera: cada luz son dos números suyos. Pesa menos que una foto. La del mundo grande tiene 79.378.'
          : 'Es la red de tres cazadoras, entera: cada luz son ocho números suyos.',
        por: 2,
        porM: 8,
        ola: 1.7,
        filas: [
          ['Recibe', 'a qué distancia está cada sitio de los cuatro cuerpos'],
          ['Decide', 'qué movimiento promete y cuánto falta para cazar'],
          ['Aprendió', 'jugando contra sí misma. Nunca entrenó con la solución'],
          [
            'Costó',
            `${coste(Q.coste)} en cuatro núcleos, sin tarjeta gráfica. Pesa ${num(Q.coste.kb)} kB`,
          ],
          [
            'Le dimos hecho',
            'reglas, distancias, el terreno que le queda a la presa y que volver a la misma posición no le sirve',
          ],
        ],
        col: (q) => {
          const w = LAS(q);
          return [
            [{ t: 'lo que ve', n: 30144, c: 92, v: de(w, 0), junta: 2 }],
            [{ t: ancha() ? 'resumen' : 'resume', n: 7424, c: 32, v: de(w, 30144), junta: 2 }],
            [
              { t: ancha() ? 'cuánto falta' : 'falta', n: 8464, c: 32, v: de(w, 37568), junta: 2 },
              { t: 'qué mueve', n: 2768, c: 32, v: de(w, 46032), junta: 2 },
            ],
          ];
        },
      });
      // el mejor rival que hemos encontrado: una regla escrita a mano
      const CU = Q.cuadro,
        FU = CU?.casos?.[0].futuros || 1200,
        UN = CU?.casos?.find((c) => c.paso),
        RE = CU?.casos?.filter((c) => /regla/.test(c.red || '')).sort((a, b) => b.gana - a.gana)[0],
        RI = CU?.casos?.find((c) => /regla/.test(c.red || '') && c.futuros),
        RP = Q.examen.repetido;
      if (RE) {
        const CG = CU.casos.find((c) => c.red == null && c.futuros > 0),
          L3 = [
            ...(CG
              ? [
                  {
                    ...CG,
                    n: 'Imaginar a ciegas',
                    nm: 'A ciegas',
                    k: 'sin',
                    v: Array.from({ length: CU.de }, (_, i) => i < CG.gana),
                  },
                ]
              : []),
            ...(UN
              ? [
                  {
                    ...UN,
                    n: 'La red, a un solo paso',
                    nm: 'Red, un paso',
                    k: [0.07, 0.33, 0.5],
                    v: Array.from({ length: CU.de }, (_, i) => i < UN.gana),
                  },
                ]
              : []),
            {
              ...RE,
              n: 'La regla, a mano',
              nm: 'Regla a mano',
              k: [0.13, 0.2, 0.46],
              v: Array.from({ length: CU.de }, (_, i) => i < RE.gana),
            },
            {
              ...CU.casos[0],
              n: 'La red, imaginando',
              nm: 'Red, imaginando',
              k: 'con',
              v: p.imaginando.map((x) => x != null),
              caso: DEP.find((q) => q.ia === 'decide')?.caso,
            },
          ].map((c) => ({ ...c, total: CU.de }));
        escena({
          ia: 'decide',
          id: 'regla',
          t: `Mundo pequeño: la regla falla ${CU.de - RE.gana}.<br>Otra mejor, ${CU.de - 476}. La red, ${CU.de - CU.casos[0].gana}.`,
          p: `Es la red de tres cazadoras, en ${CU.de} partidas${ancha() ? ' contra una presa que no se equivoca' : ''}. ${CG ? `Imaginar sin haber aprendido nada no caza nunca. ` : ''}${UN ? `Mirando un solo paso, como la regla, gana ${UN.gana}${ancha() ? ': es imaginar lo que le quita los fallos' : ''}.` : ''}`,
          forma(z, st) {
            return depositos(L3, z, st, (d) => [d.v, d.k]);
          },
          dice: (i, st) => casoDe(i, st),
          ejes(z, st) {
            return (st.d || [])
              .map(
                ([x, y, w, d]) =>
                  txt(x, y + (z.grande ? 34 : 20), w > 230 ? d.n : d.nm, {
                    c: z.grande ? 'g' : 'p',
                  }) +
                  txt(x, y + (z.grande ? 60 : 38), `${d.gana} de ${d.total}`, {
                    c: z.grande ? '' : 'g',
                  }),
              )
              .join('');
          },
          pie: `La regla hace la jugada que menos sitio le deja a la presa. Otra posterior, que mira qué contestará la presa, gana entre 465 y 476, según se ajuste.${RP && ancha() ? ` Otras tres redes con la misma receta ganan ${RP.imaginando.slice(0, -1).join(', ')} y ${RP.imaginando.at(-1)}.` : ''} Redondeada para esta página, que es como se ve en la película, la nuestra gana 476.`,
          tabla: tabD,
        });
      }
      // el anillo: a cuántos segundos de cazarla ya estaba puesto donde la cazó
      const AI = Q.anillo;
      if (AI) {
        const TB = AI.perfecta.tabla,
          PE = AI.perfecta.cazadas,
          en = (s) => TB.find((t) => t.seg === s),
          de10 = (t) => Math.round((t.ok / t.de) * 10),
          cien = (a, t) => Math.round((a / t.de) * 100),
          PA = `Cada luz es una partida contra la presa que no se equivoca. Rellena si la cazó donde decía el anillo. ${ancha() ? 'De lejos falla, y por eso lo rehace en cada jugada.' : 'De lejos falla: lo rehace en cada jugada.'}`,
          T3 = `Dos segundos antes ya sabe dónde, ${de10(en(2))} de cada 10 veces.`,
          cua = (z) => [...TB].reverse().filter((t) => z.grande || t.seg <= 6);
        escena({
          ia: 'decide',
          id: 'anillo',
          t: T3,
          p: PA,
          mandos: [
            {
              quita: ['Donde dice el anillo', 'Donde está la presa ahora'],
              pon: (v, st) => {
                st.s = v;
                tit(
                  'anillo',
                  v
                    ? `Dos segundos antes, «donde está ahora» acierta ${cien(en(2).aqui, en(2))} de cada 100.`
                    : T3,
                );
                const x = R.ESC.find((q) => q.id === 'anillo').el?.querySelector('.txt>p');
                if (x)
                  x.textContent = v
                    ? 'Es lo que acertaría quien fuera a por ella sin adelantarse. Corre el doble: cuando llegas, ya no está.'
                    : PA;
                R.forma();
              },
            },
          ],
          forma(z, st) {
            const l = cua(z),
              n = l.length,
              W = (z.x1 - z.x0) / n,
              c = z.grande ? 16 : 8,
              f = Math.ceil(PE / c),
              s = Math.min((W * 0.82) / c, (z.y1 - z.y0 - (z.grande ? 74 : 56)) / f);
            let i = 0;
            st.x = [];
            st.y = z.y1 - (z.grande ? 48 : 32);
            st.l = l;
            st.o = [];
            l.forEach((t, j) => {
              const x0 = z.x0 + W * j + (W - s * c) / 2;
              st.x.push([x0 + (s * c) / 2, st.y - Math.ceil(t.de / c) * s]);
              st.o.push(i);
              for (let q = 0; q < t.de; q++) {
                const g = q < (st.s ? t.aqui : t.ok);
                pon(
                  i++,
                  x0 + ((q % c) + 0.5) * s,
                  st.y - (Math.floor(q / c) + 0.5) * s,
                  s * (g ? 0.42 : 0.33),
                  g ? (st.s ? 'sin' : 'con') : 'suave',
                  g ? 1 : 0.38,
                  g ? 1 : 0,
                );
              }
            });
            return i;
          },
          ejes(z, st) {
            return (
              st.l
                .map(
                  (t, j) =>
                    txt(
                      st.x[j][0],
                      st.y + (z.grande ? 24 : 16),
                      z.grande ? `${t.seg} s antes` : `${t.seg} s`,
                      { a: 'middle', c: z.grande ? '' : 'p' },
                    ) +
                    txt(
                      st.x[j][0],
                      st.x[j][1] - (z.grande ? 12 : 8),
                      `${cien(st.s ? t.aqui : t.ok, t)} %`,
                      { a: 'middle', c: 'g' },
                    ),
                )
                .join('') +
              (z.grande
                ? ''
                : txt(z.x0, st.y + 34, 'segundos que faltaban para cazarla', { c: 'p' }))
            );
          },
          dice(i, st) {
            let j = st.o.length - 1;
            while (j > 0 && i < st.o[j]) j--;
            const t = st.l[j];
            return `A ${t.seg} segundo${t.seg > 1 ? 's' : ''} de cazarla<br>acierta en <b>${st.s ? t.aqui : t.ok} de ${t.de}</b>`;
          },
          pie: ancha()
            ? 'Vale la casilla del anillo o una pegada. En dos segundos la presa puede alejarse diez casillas. Se ve cuántas acierta, no cuáles.'
            : 'Vale la casilla del anillo o una pegada. En dos segundos la presa puede alejarse diez.',
          tabla: () => {
            const co = ancha() ? [0, 1, 2, 3, 4, 5, 6] : [0, 2, 3, 5, 6],
              de = (l) => co.map((i) => l[i]),
              t2 = (k) =>
                tabla(
                  de(
                    ancha()
                      ? [
                          'Segundos antes',
                          'Partidas',
                          'En el anillo o pegada',
                          'La casilla exacta',
                          'A dos casillas o menos',
                          'Decir «donde está ahora»',
                          'Error en el tiempo',
                        ]
                      : [
                          'Faltan',
                          '',
                          'Anillo',
                          'Casilla exacta',
                          '',
                          'Donde está ahora',
                          'Error en el tiempo',
                        ],
                  ),
                  [...AI[k].tabla]
                    .reverse()
                    .map((t) =>
                      de([
                        ancha() ? t.seg : t.seg + ' s',
                        num(t.de),
                        `${cien(t.ok, t)} %`,
                        `${cien(t.exacto, t)} %`,
                        `${cien(t.dos, t)} %`,
                        `${cien(t.aqui, t)} %`,
                        `${num(t.error, 1)} s`,
                      ]),
                    ),
                );
            return `<h3>Cuánto acierta el anillo</h3><p>El anillo es el sitio donde más de los futuros que imagina acaban en caza. Lo rehace varias veces por jugada. Lo apuntamos justo antes de cada movimiento de la presa y lo comparamos con el sitio donde la cazó.</p><h4>Contra la presa perfecta</h4>${t2('perfecta')}<h4>Contra la presa de la película, que mueve la misma red</h4>${t2('pelicula')}<p>Son las mismas ${num(AI.perfecta.partidas)} salidas del examen, con el programa de esta página a la velocidad de la película. La perfecta se le escapó en ${AI.perfecta.partidas - AI.perfecta.cazadas}, que no cuentan. Con más segundos hay menos partidas, porque algunas duraron menos.</p><p>Todo esto mira hacia atrás, desde que la caza. En plena partida acierta menos: cuando dice que faltan dos segundos, la caza ahí 58 de cada 100 veces, porque a veces tarda más o se le escapa. El anillo de la película se cierra según esa cuenta.</p><p>El error en el tiempo es la mediana de lo que se equivoca el anillo al decir cuánto falta. Cuenta de 0,4 en 0,4 segundos.</p>`;
          },
        });
      }
      // un solo dato de entrada, quitado
      const ST = Q.examen.sin_terreno;
      if (ST && RP) {
        const L7 = [CU.casos[0].gana, ...RP.imaginando, ...ST.imaginando],
          nc = 1 + RP.imaginando.length,
          PAL = ['', 'Una', 'Dos', 'Tres', 'Cuatro', 'Cinco', 'Seis', 'Siete', 'Ocho', 'Nueve'],
          m1 = RP.imaginando.filter((x) => x === ST.de).length;
        const L2 = () => {
          const l = L7.map((g, k) => ({
            k: k < nc ? 'con' : 'sin',
            gana: g,
            total: ST.de,
            v: Array.from({ length: ST.de }, (_, i) => i < g),
          }));
          l.co = ancha() ? l.length : nc;
          return l;
        };
        escena({
          ia: 'decide',
          id: 'dato',
          t: `Le quitamos un solo dato: de ${L7[0]} a ${ST.imaginando[0]}.`,
          p: `${PAL[L7.length]} redes entrenadas desde cero con la misma receta. A ${PAL[ST.imaginando.length].toLowerCase()} no les dijimos cuánto terreno le queda a la presa. Elegir qué enseñarle también es ingeniería.`,
          forma(z, st) {
            return depositos(L2(), z, st, (d) => [d.v, d.k]);
          },
          ejes(z, st) {
            return (st.d || [])
              .map(
                ([x, y, w, d], k) =>
                  txt(x, y + (z.grande ? 34 : 20), d.gana, { c: 'g' }) +
                  (k === 0 || k === nc
                    ? txt(
                        x,
                        y + (z.grande ? 60 : 38),
                        k ? 'sin ese dato, de ' + ST.de : 'con ese dato, de ' + ST.de,
                        { c: z.grande ? '' : 'p' },
                      )
                    : ''),
              )
              .join('');
          },
          dice(i, st) {
            const q = st.d?.find((q) => i >= q[5] && i < q[5] + q[3].total);
            return q
              ? `${q[3].k === 'con' ? 'Con ese dato' : 'Sin ese dato'}<br>Gana <b>${q[3].gana} de ${ST.de}</b>`
              : '';
          },
          pie: `La de la obra es la primera.${m1 > 1 ? ` ${PAL[m1]} repeticiones ganan las ${ST.de}, pero cambiarla ahora sería elegir mirando el examen.` : ''} Otra anterior, sin el dato, ganó 266: había practicado menos y no cuenta. Se ve cuántas gana cada una, no cuáles.`,
          tabla: tabD,
        });
      }
      const CI =
        lost === 1
          ? `De ${n} partidas perdió una. Es la de arriba.`
          : `De ${n} partidas perdió ${lost}. Son las de arriba.`;
      escena({
        ia: 'decide',
        id: 'cielo',
        t: CI,
        p: 'Cada luz es una partida contra una presa que corre el doble y no se equivoca nunca. Cuanto más arriba, más tardó en cazarla. En pequeño, lo mínimo posible.',
        mandos: [
          {
            quita: ['Imagina antes de moverse', 'No imagina: cada una va por su lado'],
            pon: (v, st) => {
              st.s = v;
              tit('cielo', v ? `Sin imaginar gana ${fi[1].gana} de ${n}.` : CI);
              R.forma();
            },
          },
        ],
        forma(z, st) {
          const l = st.s ? p.red_sola : p.imaginando,
            co = z.grande ? n : n / 3,
            x = (k) =>
              z.x0 +
              (z.grande ? 50 : 28) +
              ((z.x1 - z.x0 - (z.grande ? 50 : 28)) * (Math.floor((k * co) / n) + 0.5)) / co;
          st.xx = x;
          ord.forEach((q, k) => {
            const s = l[q];
            pon(
              k,
              x(k),
              Y(z, s ?? 60),
              s == null ? (st.s ? 3 : 6.5) : z.grande ? 3.2 : 2.6,
              st.s ? 'sin' : s == null ? 'sin' : 'con',
              1,
              s == null ? 0 : 1,
            );
            pon(n + k, x(k), Y(z, p.minimo[q]), 1.1, 'suave', 0.75);
          });
          return n * 2;
        },
        ejes(z, st) {
          let s = '';
          for (const v of [0, 20, 40, 60])
            s +=
              raya(z.x0 + (z.grande ? 46 : 26), Y(z, v), z.x1, Y(z, v)) +
              txt(z.x0, Y(z, v) + 5, v === 60 ? (z.grande ? '1 min' : '60') : v ? v + ' s' : '0');
          const f = fi[st.s ? 1 : 0];
          return (
            s +
            txt(z.x1, z.y1 + 26, `Gana ${f.gana} de ${f.de}`, { a: 'end', c: 'g' }) +
            txt(
              z.x0,
              z.y1 + 26,
              z.grande
                ? `${st.s ? 'Las que caza, en' : 'De media tarda'} ${num(f.segundos, 1)} s. Una cazadora perfecta, ${num(Q.examen.minimo, 1)}.`
                : `Mínimo posible: ${num(Q.examen.minimo, 1)} s`,
            )
          );
        },
        dice(i, st) {
          const q = ord[i % n],
            s = (st.s ? p.red_sola : p.imaginando)[q];
          return `Partida ${q + 1}<br>${s == null ? '<b>Se le escapó</b> durante un minuto' : `La cazó en <b>${num(s, 1)} s</b>`}<br>Lo mínimo posible: ${num(p.minimo[q], 1)} s`;
        },
        tabla: tabD,
      });
      // cuánto imagina
      const D = Q.dosis;
      escena({
        ia: 'decide',
        id: 'dosis',
        t: `Sin imaginar gana ${D.gana[0]} de ${n}. Imaginando, ${D.gana.at(-1)}.`,
        p: `La misma red y las mismas ${n} partidas. Lo único que cambia es cuántos futuros imagina antes de cada movimiento.`,
        mandos: [
          {
            rango: 'Futuros por jugada',
            min: 0,
            max: D.x.length - 1,
            paso: 1,
            valor: 0,
            lee: (v) => num(D.x[v]),
            pon: (v, st) => {
              st.j = v;
              st.mano = 1;
              R.forma();
            },
          },
        ],
        cm: 1,
        cifra: (st) => [D.gana[st.j ?? 0], `de ${n} ganadas`],
        entra(st) {
          st.mano = 0;
        },
        vive(t, z, st) {
          if (st.mano) return;
          const j = lim(Math.floor((t - 1.6) / 0.95), 0, D.x.length - 1);
          if (j !== st.j) {
            st.j = j;
            const q = document.querySelector('#r-dosis input');
            if (q) {
              q.value = j;
              q.parentNode.querySelector('output').textContent = num(D.x[j]);
            }
            R.forma();
          }
        },
        forma(z, st) {
          st.j ??= 0;
          const g = D.gana[st.j],
            W = (z.x1 - z.x0) * (z.grande ? 0.46 : 1),
            H = (z.y1 - z.y0) * (z.grande ? 1 : 0.46),
            co = z.grande ? 30 : 32,
            s = Math.min(W / co, H / (n / co)),
            ob = (st.o ??= rejillaAzar(n));
          for (let k = 0; k < n; k++) {
            const si = ob[k] < g;
            pon(
              k,
              z.x0 + ((k % co) + 0.5) * s,
              z.y0 + (Math.floor(k / co) + 0.5) * s,
              s * (si ? 0.4 : 0.34),
              st.j ? 'con' : 'sin',
              1,
              si ? 1 : 0,
            );
          }
          const F = D.x[st.j],
            FM = D.x.at(-1),
            R2 = z.grande
              ? Math.min((z.x1 - z.x0) * 0.21, (innerHeight - 310) * 0.5)
              : Math.min((z.x1 - z.x0) * 0.3, (z.y1 - z.y0) * 0.24),
            cx = z.grande ? innerWidth - 84 - R2 - 4 : z.x0 + R2,
            cy = z.grande ? innerHeight - R2 - 56 : z.y1 - R2 + 4;
          st.f = [cx, cy, R2];
          for (let k = 0; k < FM; k++) {
            const a = k * 2.39996,
              q = R2 * Math.sqrt((k + 0.5) / FM);
            pon(
              n + k,
              cx + Math.cos(a) * q,
              cy + Math.sin(a) * q,
              R2 * (k < F ? 0.0215 : 0.012) * Math.sqrt(1200 / Math.max(1200, FM)),
              k < F ? 'hielo' : 'fondo',
              k < F ? 0.62 : 0.55,
            );
          }
          return n + FM;
        },
        ejes(z, st) {
          return '';
        },
        pie: `${ancha() ? 'A la izquierda' : 'Arriba'}, las partidas: rellena, ganada; se ve cuántas, no cuáles. El abanico son los futuros que imagina antes de cada paso.`,
        tabla: tabD,
      });
      // sabe cuánto falta?
      const QV = [Q.curva].flat()[0];
      if (QV?.x?.length > 3) {
        const NP = +(/(\d+)/.exec(QV.ejey) || [0, 160])[1],
          cual = (z) => (z.grande ? QV.x.map((_, k) => k) : [0, 4, 5, 6, 7, 8, QV.x.length - 1]);
        escena({
          ia: 'decide',
          id: 'aprende-caza',
          t: 'Imagina lo mismo. Solo cambia lo aprendido.',
          p: `En cada columna imagina los mismos ${num(FU)} futuros por jugada y juega las mismas ${NP} partidas. Recién nacida no gana ninguna.`,
          forma(z, st) {
            const l = cual(z),
              n = l.length,
              W = (z.x1 - z.x0 - (z.grande ? 80 : 0)) / n,
              c = z.grande ? 8 : 5,
              f = Math.ceil(NP / c),
              s = Math.min((W * 0.8) / c, (z.y1 - z.y0 - 52) / f);
            let i = 0;
            st.k = l;
            st.x = [];
            st.y = z.y1 - 30;
            st.s = s;
            l.forEach((k, j) => {
              const x0 = z.x0 + W * j + (W - s * c) / 2;
              st.x.push(x0 + (s * c) / 2);
              for (let q = 0; q < NP; q++) {
                const g = q < QV.y[k];
                pon(
                  i++,
                  x0 + ((q % c) + 0.5) * s,
                  st.y - (Math.floor(q / c) + 0.5) * s,
                  s * (g ? 0.42 : 0.33),
                  g ? 'con' : 'suave',
                  g ? 1 : 0.38,
                  g ? 1 : 0,
                );
              }
            });
            return i;
          },
          ejes(z, st) {
            return (
              st.k
                .map(
                  (k, j) =>
                    txt(st.x[j], st.y + 22, num(QV.x[k]), { a: 'middle' }) +
                    txt(
                      st.x[j],
                      st.y - Math.ceil(NP / (z.grande ? 8 : 5)) * st.s - 10,
                      num(QV.y[k]),
                      { a: 'middle', c: 'g' },
                    ),
                )
                .join('') +
              txt(
                z.x0,
                st.y + 44,
                z.grande
                  ? 'partidas que llevaba jugadas contra sí misma'
                  : 'partidas jugadas contra sí misma',
              )
            );
          },
          dice(i, st) {
            const k = st.k?.[Math.floor(i / NP)];
            return k == null
              ? ''
              : `Tras ${num(QV.x[k])} partidas de práctica<br>gana <b>${QV.y[k]} de ${NP}</b>`;
          },
          pie: 'Rellena, ganada. Desde 17.335 este examen ya no distingue cuál es mejor. Seguir entrenándola entera la empeoraba. Afinar solo cómo elige y cómo calcula el tiempo bajó la caza de 17,7 a 14,2 segundos.',
          tabla: () =>
            ficha(
              Q,
              tabla(
                ['Partidas de práctica', `Gana, de ${NP}`],
                QV.x.map((x, k) => [num(x), QV.y[k]]),
              ),
            ),
        });
      }
      // el examinador: el juego entero, resuelto
      const EM = Q.exacta?.mundo;
      if (EM) {
        const w = EM.ancho,
          h = EM.alto,
          mt = Math.max(...EM.tres),
          dn = Q.exacta.escapa_con_dos.filter((x) => x > 0).length,
          mm = Q.exacta.escapa_con_dos.length;
        escena({
          ia: 'decide',
          id: 'exacta',
          lado: 1,
          t: 'En el mundo pequeño, contra tres no hay escapatoria.',
          p: `Contra dos, casi siempre la hay. Lo sabemos porque estos mundos sí los resolvimos enteros, con la presa al doble: ${esc((/([\d.]+ millones)/.exec(Q.exacta.texto) || [])[1] || 'millones')} de situaciones de media.${ancha() ? ' Sirvió para examinarla y para elegir qué datos darle. Nunca para entrenarla.' : ' Sirvió para examinarla, nunca para entrenarla.'}`,
          ley: [
            ['t', 'los cuerpos'],
            ['', 'sale de aquí y cae'],
            ['s', 'sale de aquí y se escapa'],
          ],
          mandos: [
            {
              quita: ['Tres cuerpos', 'Solo dos'],
              pon: (v, st) => {
                st.s = v;
                R.forma();
              },
            },
          ],
          forma(z, st) {
            const L = ancha()
                ? [innerWidth * 0.46, 96, innerWidth - 80, innerHeight - 150]
                : [z.x0, z.y0, z.x1, z.y1 - 26],
              s = Math.min((L[2] - L[0]) / (w + 0.5), (L[3] - L[1]) / (h * 0.87 + 0.3)),
              ox = (L[0] + L[2] - s * (w + 0.5)) / 2 + s * 0.5,
              oy = ancha() ? (L[1] + L[3] - s * h * 0.87) / 2 + s * 0.5 : L[1] + s * 0.5;
            st.y = oy + (h - 0.5) * s * 0.87 + (ancha() ? 40 : 24);
            st.x = (L[0] + L[2]) / 2;
            st.q = [];
            let i = 0;
            for (let c = 0; c < w * h; c++) {
              if (EM.casillas[c] !== '1') continue;
              const x = ox + ((c % w) + (Math.floor(c / w) % 2) * 0.5) * s,
                y = oy + Math.floor(c / w) * s * 0.87,
                es = st.s && EM.dos[c] === '1',
                t = EM.tres[c] / mt;
              st.q.push(c);
              pon(
                i++,
                x,
                y,
                s * (es ? 0.36 : 0.2 + 0.2 * (st.s ? 0.8 : t)),
                es ? 'sin' : 'con',
                es ? 1 : 0.45 + 0.55 * (st.s ? 1 : t),
                es ? 0 : 1,
              );
            }
            EM.cuerpos.forEach((c, k) => {
              const x = ox + ((c % w) + (Math.floor(c / w) % 2) * 0.5) * s,
                y = oy + Math.floor(c / w) * s * 0.87;
              pon(i++, x, y, s * 0.46, 'tuya', st.s && k === 2 ? 0 : 1);
            });
            return i;
          },
          ejes(z, st) {
            return (
              txt(
                st.x,
                st.y,
                st.s
                  ? `Se escapa desde ${EM.escapan} de ${EM.sitios} sitios.`
                  : `Cae desde los ${EM.sitios} sitios.`,
                { a: 'middle', c: 'g' },
              ) +
              (z.grande
                ? txt(st.x, st.y + 26, `En ${dn} de los ${mm} mundos del examen, dos no bastan.`, {
                    a: 'middle',
                  })
                : '')
            );
          },
          dice(i, st) {
            const c = st.q?.[i];
            return c == null
              ? ''
              : st.s
                ? EM.dos[c] === '1'
                  ? 'Desde aquí se escapa <b>siempre</b>'
                  : 'Desde aquí la cogen'
                : `Jugando perfecto aguanta <b>${num(EM.tres[c] * 0.2, 1)} s</b>`;
          },
          tabla: tabD,
        });
      }
      // la partida que perdió, jugada entera
      const fm = Q.falla[0].muestra;
      if (fm?.partida?.pasos) {
        const w = fm.mundo.ancho,
          h = fm.mundo.alto,
          cas = fm.mundo.casillas,
          par = (s) => {
            const l = [];
            for (let i = 0; i + 8 <= s.length; i += 8)
              l.push([0, 1, 2, 3].map((k) => parseInt(s.substr(i + k * 2, 2), 36)));
            return l;
          },
          G = { p: par(fm.partida.pasos), g: par(fm.ganada.pasos) },
          cola = 14;
        escena({
          ia: 'decide',
          id: 'perdida',
          lado: 1,
          t:
            lost === 1
              ? `De ${n} partidas perdió una. Esta.`
              : `De ${n} partidas perdió ${lost}. Esta es una.`,
          p: 'Un minuto entero rondándola, sin cerrar. Se ve a seis veces su velocidad.',
          cb: 0,
          cm: 1,
          cifra: (st) => [(st.seg ?? 0) + ' s', ''],
          ley: [
            ['', 'las tres cazadoras'],
            ['s', 'la presa'],
          ],
          mandos: [
            {
              boton: 'Ver una que ganó',
              pon: (st, b) => {
                st.g = !st.g;
                b.textContent = st.g ? 'Ver la que perdió' : 'Ver una que ganó';
                const o = R.ESC.find((q) => q.id === 'perdida'),
                  x = o.el?.querySelector('.txt>p');
                tit('perdida', st.g ? `Esta la ganó en ${num(fm.ganada.segundos)} segundos.` : o.t);
                if (x) x.textContent = st.g ? 'Se ve a seis veces su velocidad.' : o.p;
                R.tE = 1;
                R.forma();
              },
            },
          ],
          forma(z, st) {
            const L = ancha()
                ? [innerWidth * 0.46, 96, innerWidth - 80, innerHeight - 96]
                : [z.x0, z.y0, z.x1, z.y1 - (innerWidth > 700 ? 0 : 30)],
              s = Math.min((L[2] - L[0]) / (w + 0.5), (L[3] - L[1]) / (h * 0.87 + 0.3)),
              ox = (L[0] + L[2] - s * (w + 0.5)) / 2 + s * 0.5,
              oy = (L[1] + L[3] - s * h * 0.87) / 2 + s * 0.5;
            st.P = (c) => [
              ox + ((c % w) + (Math.floor(c / w) % 2) * 0.5) * s,
              oy + Math.floor(c / w) * s * 0.87,
            ];
            st.s = s;
            let i = 0;
            for (let c = 0; c < w * h; c++)
              if (cas[c] === '1') {
                const q = st.P(c);
                pon(i++, q[0], q[1], s * 0.44, 'suave', 0.22, 0);
              }
            st.b = i;
            this.vive(R.tE, z, st);
            return i + 4 * (cola + 1);
          },
          vive(t, z, st) {
            if (!st.P) return;
            const g = st.g ? G.g : G.p,
              f = lim(((t - 1.5) / 0.0333) * 1, 0, 1e9),
              vel = g.length / (Math.max(st.g ? fm.ganada.segundos : 60, 1) / 6),
              q = Math.max(0, (t - 1.5) * vel),
              fin = q > g.length + vel * 1.5;
            if (fin) R.tE = 1.2;
            const sg = Math.min(
              Math.round(st.g ? fm.ganada.segundos : 60),
              Math.floor((q / g.length) * (st.g ? fm.ganada.segundos : 60)),
            );
            let cam = false;
            if (sg !== st.seg) {
              st.seg = sg;
              cam = true;
            }
            const a = Math.min(g.length - 1, Math.floor(q)),
              k = Math.min(1, q - a),
              b = Math.min(g.length - 1, a + 1);
            for (let u = 0; u < 4; u++)
              for (let c = 0; c <= cola; c++) {
                const i = st.b + u * (cola + 1) + c,
                  ii = Math.max(0, a - c * 3);
                let P;
                if (!c) {
                  const A = st.P(g[a][u]),
                    B = st.P(g[b][u]);
                  P = [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k];
                } else P = st.P(g[ii][u]);
                pon(
                  i,
                  P[0],
                  P[1],
                  c ? st.s * (0.17 - 0.009 * c) : st.s * (u < 3 ? 0.42 : 0.36),
                  u < 3 ? 'con' : 'sin',
                  c ? Math.max(0, 0.6 - c * 0.042) : 1,
                );
              }
            return cam;
          },
          ejes(z, st) {
            return '';
          },
          tabla: tabD,
        });
      }
      // el mundo grande: el que ya no podemos resolver. La misma salida jugada por la red y por la
      // regla; y, si se pide, otra sorteada en el aparato de quien mira
      const GD = Q.grande;
      if (GD?.partida) {
        const MU = GD.partida,
          w = MU.ancho,
          h = MU.alto,
          K = GD.cuerpos,
          co = 6,
          VEZ = 4,
          RIT = VEZ / 0.15,
          fijo = matchMedia('(prefers-reduced-motion:reduce)').matches,
          AN = ancha() && innerHeight >= 620,
          mo = () => innerWidth <= 700,
          bajo = mo() && innerHeight <= 760,
          mundo = (l) => {
            const cas = [...l].map((c, i) => (+c ? i : -1)).filter((i) => i >= 0),
              ix = new Map(cas.map((c, i) => [c, i]));
            return {
              cas,
              ix,
              ns: cas.length,
              ve: cas.map((c) => {
                const y = Math.floor(c / w),
                  x = c % w,
                  o = y & 1,
                  r = [];
                for (const [dx, dy] of o
                  ? [
                      [1, 0],
                      [1, -1],
                      [0, -1],
                      [-1, 0],
                      [0, 1],
                      [1, 1],
                    ]
                  : [
                      [1, 0],
                      [0, -1],
                      [-1, -1],
                      [-1, 0],
                      [-1, 1],
                      [0, 1],
                    ]) {
                  const a = x + dx,
                    b = y + dy,
                    k = a < 0 || b < 0 || a >= w || b >= h ? undefined : ix.get(b * w + a);
                  if (k != null) r.push(k);
                }
                return r;
              }),
            };
          },
          par = (s) => {
            const l = [];
            for (let i = 0; i + 2 * (K + 1) <= s.length; i += 2 * (K + 1))
              l.push(Array.from({ length: K + 1 }, (_, k) => parseInt(s.substr(i + k * 2, 2), 36)));
            return l;
          },
          J = [MU.red, MU.regla].map((q) => ({ caza: q.caza, fin: true, g: par(q.pasos) })),
          M0 = mundo(MU.casillas),
          vis = (st) => (st.V?.mu ? st.V : st.V?.de || { mu: M0, j: J }),
          mu = (st) => vis(st).mu,
          jue = (st) => {
            const j = vis(st).j,
              k = st.s ? 1 : 0;
            return j[k].g.length ? j[k] : { g: j[1 - k].g.slice(0, 1), fin: false, caza: false };
          },
          dura = (j) => Math.round((j.g.length - 1) * 0.15),
          // cuántas posiciones tiene un mundo de n sitios: las seis, sin importar cuál es cuál; la
          // presa, y sus tres pasos
          TEX = (n, V) => {
            let c = 3 * n;
            for (let i = 1; i <= K; i++) c *= (n - 1 + i) / i;
            const v = num(Math.round(c / 427650028316940)),
              b = num(Math.round(c / 1e14) * 100) + ' billones';
            return AN
              ? `${V ? '' : `En ${GD.de} partidas, la red caza ${F[0].gana}. Nuestra mejor regla escrita a mano, ${F[1].gana}. `}El mundo tiene ${b} de posiciones: unas ${v} veces los finales de ajedrez de hasta siete piezas, los mayores calculados enteros.`
              : `${V ? '' : `La red caza ${F[0].gana} de ${GD.de}. Nuestra mejor regla, ${F[1].gana}. `}Hay ${b} de posiciones${bajo ? '' : `, unas ${v} veces los finales de ajedrez de hasta siete piezas`}.${bajo || V ? '' : ' Se ve a cuatro veces su velocidad.'}`;
          },
          // a qué sitios llega la presa antes que nadie: lo que se ve encendido. Una vez por ronda,
          // y ninguno si ya la han cogido
          libre = ({ ix, ns, ve }, g, a) => {
            const m = a < 3 ? 0 : a - ((a + 1) % 4),
              k0 = [2, 3, 0, 1][m % 4],
              e = g[m];
            if (g[a].indexOf(g[a][K]) < K) return new Int16Array(ns).fill(-1);
            const d = new Int16Array(ns).fill(99),
              q = [];
            for (let k = 0; k < K; k++) {
              const i = ix.get(e[k]);
              if (d[i]) {
                d[i] = 0;
                q.push(i);
              }
            }
            for (let a = 0; a < q.length; a++)
              for (const v of ve[q[a]])
                if (d[v] === 99) {
                  d[v] = d[q[a]] + 1;
                  q.push(v);
                }
            const t = new Int16Array(ns).fill(-1),
              r = [ix.get(e[K])];
            t[r[0]] = 0;
            for (let a = 0; a < r.length; a++)
              for (const v of ve[r[a]])
                if (t[v] < 0 && t[r[a]] + 1 < d[v] * GD.velocidad - k0) {
                  t[v] = t[r[a]] + 1;
                  r.push(v);
                }
            return t;
          },
          F = GD.filas,
          T1 = 'Aquí no sabemos la jugada perfecta.',
          PIE = AN
            ? `Es otra red, con seis cuerpos y dos minutos por partida. La presa corre el triple y la mueve la misma red: no hay solución con la que comparar. Esta es una de las ${GD.solo} partidas que solo gana la red.`
            : `Otra red: mueve a las seis y a la presa. Una de las ${GD.solo} partidas que gana la red y no la regla.`,
          rotulo = (o, st) => {
            const V = st.V,
              j = jue(st),
              ya = V && j.fin && st.ve,
              q = st.s ? 'la regla' : 'la red',
              T = st.T;
            tit(
              'grande',
              V
                ? !V.mu
                  ? 'Sorteando otra.'
                  : ya
                    ? `Recién sorteada. ${j.caza ? `Con ${q}, cazada en ${dura(j)} s.` : `A ${q} se le escapa.`}`
                    : fijo && !j.fin
                      ? 'La está jugando ahora. Verás cómo acaba.'
                      : 'Recién sorteada en tu aparato.'
                : st.s
                  ? `Con la regla a mano, ${AN ? 'sigue suelta a los dos minutos' : 'se le escapa'}.`
                  : T1,
            );
            const x = o.el?.querySelector('.txt>p'),
              p = o.el?.querySelector('.pie>span');
            if (x && x.dataset.n !== mu(st).ns + (V ? 'v' : '')) {
              x.dataset.n = mu(st).ns + (V ? 'v' : '');
              x.textContent = TEX(mu(st).ns, V);
            }
            o.pie = V
              ? T?.n
                ? `Partidas jugadas aquí: ${T.n}. Caza la red en ${T.a} y la regla en ${T.b}. En nuestras ${GD.de}, ${F[0].gana} y ${F[1].gana}.`
                : 'El mundo, la salida y las dos partidas salen ahora de tu aparato: primero juega una y después la otra.'
              : PIE;
            if (p) p.textContent = o.pie;
          },
          suelta = (st) => {
            for (const x of st.V?.w || []) x.corta();
            st.V = null;
          },
          // juega la partida k (0, la red; 1, la regla) del mundo recién sorteado; al acabar, la
          // otra
          juega = (o, st, V, k) => {
            if (V.va[k]) return;
            V.va[k] = true;
            const j = V.j[k];
            V.w.push(
              O.pieza('decide').partidaGrande(V.semilla, !!k, (d) => {
                if (st.V !== V) return;
                if (d.t === 'falla') {
                  suelta(st);
                  st.q = 0;
                  st.a = -1;
                  rotulo(o, st);
                  R.forma(0.8);
                  return;
                }
                if (d.t === 'sale') {
                  j.g.push(d.e);
                  if (!V.mu) {
                    V.mu = mundo(d.libre);
                    V.de = null;
                    st.q = 0;
                    st.ve = false;
                    rotulo(o, st);
                    R.forma(0.8);
                    juega(o, st, V, st.s ? 1 : 0);
                  }
                  return;
                }
                j.g.push(d.e);
                if (d.fin) {
                  j.fin = true;
                  j.caza = d.caza;
                  if (V.j[1 - k].fin) {
                    st.T ??= { n: 0, a: 0, b: 0 };
                    st.T.n++;
                    st.T.a += V.j[0].caza;
                    st.T.b += V.j[1].caza;
                    rotulo(o, st);
                  } else juega(o, st, V, 1 - k);
                }
              }),
            );
          };
        escena({
          ia: 'decide',
          id: 'grande',
          lado: 1,
          t: T1,
          p: TEX(M0.ns),
          cb: 0,
          cm: 1,
          cifra: (st) => {
            const q = jue(st),
              s = st.seg ?? 0,
              f = q.fin && s >= dura(q);
            return ancha()
              ? [
                  s + ' s',
                  f
                    ? q.caza
                      ? 'cazada'
                      : 'y sigue suelta'
                    : st.V && !q.fin
                      ? 'jugándose ahora'
                      : 'a cuatro veces su velocidad',
                ]
              : [(f && q.caza ? 'cazada en ' : '') + s + ' s', ''];
          },
          ley: bajo
            ? [
                ['', 'cazadoras'],
                ['s', 'presa'],
                ['t', 'puede huir'],
              ]
            : [
                ['', 'las seis cazadoras'],
                ['s', 'la presa'],
                ['t', 'donde aún puede huir'],
              ],
          mandos: [
            {
              quita: ['Con la red', AN ? 'Con la regla a mano' : 'Con la regla'],
              pon(v, st) {
                const o = R.ESC.find((q) => q.id === 'grande');
                st.s = v;
                st.q = 0;
                st.ve = false;
                st.a = -1;
                if (st.V?.mu) juega(o, st, st.V, v ? 1 : 0);
                rotulo(o, st);
                R.tE = 1;
                R.forma();
              },
            },
            ...(GD.sortea && w === 30 && h === 18
              ? [
                  {
                    boton: AN ? 'Sortear otra ahora' : 'Sortear otra',
                    pon(st) {
                      const o = R.ESC.find((q) => q.id === 'grande');
                      if (typeof DECIDE_GRANDE === 'undefined' || !O.pieza('decide')?.partidaGrande)
                        return;
                      const de = st.V?.mu ? st.V : st.V?.de;
                      suelta(st);
                      const V = (st.V = {
                        semilla: (1 + Math.random() * 1e9) | 0,
                        mu: null,
                        de: de && { mu: de.mu, j: de.j },
                        va: [],
                        w: [],
                        j: [0, 1].map(() => ({ g: [], fin: false, caza: false })),
                      });
                      juega(o, st, V, st.s ? 1 : 0);
                      rotulo(o, st);
                    },
                  },
                ]
              : []),
          ],
          sal(st) {
            suelta(st);
            st.T = null;
            st.s = st.ve = false;
            st.q = 0;
            const b = this.mandos[0].b;
            b.setAttribute('aria-checked', false);
            b.lastChild.textContent = this.mandos[0].quita[0];
            rotulo(this, st);
          },
          monta(a) {
            a.querySelector('h2').style.minHeight = '2em';
          },
          forma(z, st) {
            const m = mo(),
              { cas, ns } = mu(st);
            this.ci.firstChild.style.fontSize = m ? '34px' : '';
            this.ci.style.visibility = ancha() && innerHeight < 620 ? 'hidden' : '';
            if (ancha()) this.ci.style.bottom = '';
            const L = ancha()
                ? [
                    Math.max(innerWidth * 0.46, 540),
                    innerHeight < 620 ? 96 : 226,
                    innerWidth - 70,
                    innerHeight - 120,
                  ]
                : [z.x0, z.y0, z.x1, z.y1 - (m ? 44 : 0)],
              gira = L[2] - L[0] < L[3] - L[1],
              W = gira ? h : w,
              H = gira ? w : h,
              s = gira
                ? Math.min((L[2] - L[0]) / (h * 0.87 + 0.3), (L[3] - L[1]) / (w + 0.5))
                : Math.min((L[2] - L[0]) / (w + 0.5), (L[3] - L[1]) / (h * 0.87 + 0.3)),
              an = gira ? h * 0.87 * s : (w + 0.5) * s,
              al = gira ? (w + 0.5) * s : h * 0.87 * s,
              ox = (L[0] + L[2] - an) / 2 + s * 0.5,
              oy = (L[1] + L[3] - al) / 2 + s * 0.5;
            st.P = (c) => {
              const u = (c % w) + (Math.floor(c / w) % 2) * 0.5,
                v = Math.floor(c / w) * 0.87;
              return gira ? [ox + v * s, oy + u * s] : [ox + u * s, oy + v * s];
            };
            st.e = s;
            st.a = -1;
            cas.forEach((c, i) => {
              const q = st.P(c);
              pon(i, q[0], q[1], s * 0.42, 'suave', 0.2, 0);
            });
            this.vive(R.tE, z, st, 0);
            return ns + (K + 1) * (co + 1);
          },
          vive(t, z, st, dt = 0) {
            if (!st.P) return;
            const j = jue(st),
              g = j.g,
              { cas, ns } = mu(st);
            if (!g.length) return;
            const u1 = g.length - 1;
            st.q = fijo
              ? j.fin
                ? u1 - (j.caza ? 1 : 0)
                : 0
              : t < 2 && !st.V
                ? 0
                : Math.min((st.q || 0) + dt * RIT, j.fin ? 1e9 : u1);
            if (j.fin && !fijo && st.q > u1 + RIT * (st.V ? 5 : 2.5)) {
              st.q = 0;
            }
            const q = st.q,
              sg = fijo && j.fin ? dura(j) : Math.min(dura(j), Math.floor(Math.min(q, u1) * 0.15));
            let cam = false;
            if (sg !== st.seg) {
              st.seg = sg;
              cam = true;
            }
            if (j.fin && (q >= u1 || fijo) && !st.ve) {
              st.ve = true;
              cam = true;
              if (st.V) rotulo(this, st);
            }
            const a = Math.min(u1, Math.floor(q)),
              k = Math.min(1, q - a),
              b = Math.min(u1, a + 1),
              ya = j.fin && j.caza && a === u1;
            if (a !== st.a) {
              st.a = a;
              const l = libre(mu(st), g, a);
              for (let i = 0; i < ns; i++) {
                const p = st.P(cas[i]);
                pon(
                  i,
                  p[0],
                  p[1],
                  st.e * (l[i] < 0 ? 0.34 : 0.44),
                  l[i] < 0 ? 'suave' : 'tuya',
                  l[i] < 0 ? 0.16 : 0.55 - 0.004 * l[i],
                  0,
                );
              }
            }
            for (let u = 0; u <= K; u++)
              for (let c = 0; c <= co; c++) {
                let P;
                if (!c) {
                  const A = st.P(g[a][u]),
                    B = st.P(g[b][u]);
                  P = [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k];
                } else P = st.P(g[Math.max(0, a - c * 2)][u]);
                pon(
                  ns + u * (co + 1) + c,
                  P[0],
                  P[1],
                  c ? st.e * (0.3 - 0.03 * c) : st.e * (u < K ? 0.85 : 0.75),
                  u < K ? 'con' : 'sin',
                  c ? Math.max(0, 0.6 - c * 0.08) : u === K && ya ? 0 : 1,
                );
              }
            return cam;
          },
          ejes(z, st) {
            return '';
          },
          pie: PIE,
          tabla: () =>
            `<h3>${esc(GD.pregunta)}</h3><p>${esc(GD.condiciones)}</p>${tabla(GD.cabeza, GD.tabla)}<h4>Con qué aprendió</h4><p>${esc(GD.aprendio)}</p><h4>Lo que falla</h4><ul>${GD.falla.map((x) => `<li>${esc(x)}</li>`).join('')}</ul><h4>Lo que costó</h4><p>${esc(GD.coste)}</p><h4>De quién es la idea de base</h4><ul>${Q.fuentes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`,
        });
        // dos presas entrenadas aparte, cada una solo contra quien la persigue: las 240 partidas
        // del examen, una luz cada una. Al tocar una se ve esa, tal como se jugó
        const PR = Q.presa;
        if (PR) {
          const N = PR.de,
            QS = ['red', 'regla'],
            KS = ['siempre', 'suya'],
            seg = (t) => (t ? `cazada en ${Math.floor(t / 5)} s` : 'se escapa'),
            // cada montón, de abajo arriba: las que caza y, encima, las que se le escapan
            LP = QS.map((q, k) => ({
              q,
              n: k ? 'Nuestra mejor regla' : 'Nuestra red',
              nm: k ? 'La regla' : 'La red',
              o: KS.map((_, s) => {
                const a = PR[q][KS[s]],
                  b = PR[q][KS[1 - s]],
                  v = (i) => (a[i] ? 0 : 2) + (b[i] ? 0 : 1);
                return [...Array(N).keys()].sort((i, j) => v(i) - v(j) || i - j);
              }),
              g: KS.map((s) => PR[q][s].filter(Boolean).length),
            })),
            // las que cazaba y ya no, en el orden del examen: por ahí empieza el botón
            LS = [...Array(N).keys()].filter((i) => PR.red.siempre[i] && !PR.red.suya[i]),
            // las partidas enteras pesan medio mega: llegan unos segundos después de abrir «Los
            // datos». Cómo están escritas lo cuenta datospresa.py
            LT = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123',
            D1 = [
              [1, 0],
              [1, -1],
              [0, -1],
              [-1, 0],
              [0, 1],
              [1, 1],
            ],
            D0 = [
              [1, 0],
              [0, -1],
              [-1, -1],
              [-1, 0],
              [-1, 1],
              [0, 1],
            ],
            lee = (x) => {
              let e = Array.from({ length: K + 1 }, (_, k) => parseInt(x.substr(k * 2, 2), 36));
              const l = [e],
                s = [];
              for (let i = 2 * (K + 1); i < x.length; i++) {
                const c = LT.indexOf(x[i]);
                c < 49 ? s.push((c / 7) | 0, c % 7) : s.push(c - 49);
              }
              const va = (c, d) => {
                if (!d) return c;
                const y = (c / w) | 0,
                  [a, b] = (y & 1 ? D1 : D0)[d - 1];
                return (y + b) * w + (c % w) + a;
              };
              for (let i = 0, k = 1; i < s.length; k++) {
                e = e.slice();
                if (k % 4 === 2) for (let u = 0; u < K; u++) e[u] = va(e[u], s[i++]);
                else e[K] = va(e[K], s[i++]);
                l.push(e);
              }
              return l;
            },
            trae = () =>
              (PR.va ??= new Promise((si, no) => {
                const s = document.createElement('script');
                s.src = [...document.scripts]
                  .find((x) => /escenas\.js/.test(x.src))
                  .src.replace('escenas.js', 'datos-presa-partidas.js');
                s.onload = () => (Q.presaPartidas ? si(Q.presaPartidas) : s.onerror());
                s.onerror = () => {
                  PR.va = null;
                  no();
                };
                document.body.append(s);
              })),
            TX = AN
              ? PR.texto
              : ancha()
                ? PR.textoMovil.replace(' Toca una luz.', '')
                : PR.textoMovil,
            yo = () => R.ESC.find((q) => q.id === 'presa'),
            jp = (st) => st.V.J[st.s ? 1 : 0],
            TP = (st) => {
              if (!st.V) return PR.titulo;
              const j = jp(st),
                q = QS[st.V.q];
              return j.caza ? `Con la ${q}, cazada en ${j.s} s.` : `A la ${q} se le escapa.`;
            },
            XP = (st) => {
              if (!st.V) return TX;
              const p = `Partida ${st.V.p + 1} de ${N}`;
              return st.V.sola
                ? `${p}: la misma salida con las dos presas. ${fijo ? 'Solo se ve cómo acaba.' : 'Cuando acaba con una, empieza con la otra.'}`
                : `${p}, una de las ${LS.length} que la red cazaba y ya no. ${fijo ? 'Solo se ve cómo acaba.' : 'Se ve con las dos presas y se pasa a la siguiente.'}`;
            },
            dilo = (st) => {
              const o = yo(),
                [q, b] = o.mandos,
                f = o.el?.querySelector('.pie>span'),
                l = o.el?.querySelector('.ley'),
                x = o.el?.querySelector('.txt>p');
              tit('presa', TP(st));
              if (x) {
                x.textContent = XP(st);
                x.hidden = !!st.V && mo();
                x.style.maxWidth = st.V && ancha() ? '27em' : '';
              }
              if (f) f.style.visibility = st.V ? 'hidden' : '';
              if (l) l.hidden = !st.V;
              q.b.setAttribute('aria-checked', !!st.s);
              q.b.lastChild.textContent = q.quita[st.s ? 1 : 0];
              b.b.textContent = st.V ? 'Ver todas' : st.pide ? 'Cargando…' : b.boton;
            },
            // la partida p de quien caza q, con las dos presas
            ve = (st, q, p, sola) => {
              const c = (st.pide = {});
              dilo(st);
              trae().then(
                (T) => {
                  if (st.pide !== c) return;
                  st.pide = null;
                  if (!sola) st.n = (LS.indexOf(p) + 1) % LS.length;
                  const M = mundo(
                    [...T.mundos[p >> 2]]
                      .map((x) => parseInt(x, 16).toString(2).padStart(4, '0'))
                      .join('')
                      .slice(0, w * h),
                  );
                  st.V = {
                    q,
                    p,
                    sola,
                    M,
                    vistas: 0,
                    espera: 1.3,
                    J: KS.map((k) => ({
                      caza: !!PR[QS[q]][k][p],
                      s: Math.floor((PR[QS[q]][k][p] || 600) / 5),
                      g: lee(T[QS[q]][k][p]),
                    })),
                  };
                  st.q = 0;
                  st.a = -1;
                  st.seg = -1;
                  dilo(st);
                  R.forma(1.1);
                },
                () => {
                  if (st.pide === c) {
                    st.pide = null;
                    dilo(st);
                    tit('presa', 'No han llegado las partidas. Prueba otra vez.');
                  }
                },
              );
            },
            deja = (st) => {
              st.pide = st.V = null;
              st.q = 0;
              st.a = -1;
            };
          // al girar el móvil en mitad de una partida, el párrafo sale o se quita
          addEventListener('resize', () => {
            const s = yo()?.st;
            if (s?.V) dilo(s);
          });
          escena({
            ia: 'decide',
            id: 'presa',
            t: PR.titulo,
            p: TX,
            cb: 0,
            cm: 1,
            ley: bajo
              ? [
                  ['', 'cazadoras'],
                  ['s', 'presa'],
                  ['t', 'puede huir'],
                ]
              : [
                  ['', 'las seis cazadoras'],
                  ['s', 'la presa'],
                  ['t', 'donde aún puede huir'],
                ],
            cifra: (st) =>
              st.V
                ? [
                    `${st.seg < 0 ? 0 : st.seg} s`,
                    ancha()
                      ? st.fin
                        ? jp(st).caza
                          ? 'cazada'
                          : 'y sigue suelta'
                        : 'a cuatro veces su velocidad'
                      : '',
                  ]
                : ['\u00a0', ''],
            mandos: [
              {
                quita: ancha()
                  ? ['La presa de siempre', 'La presa nueva']
                  : ['La de siempre', 'La nueva'],
                pon(v, st) {
                  st.s = v;
                  st.q = 0;
                  st.a = -1;
                  st.seg = -1;
                  if (st.V) st.V.vistas = 0;
                  dilo(st);
                  R.tE = 1;
                  R.forma();
                },
              },
              {
                boton: ancha() ? 'Ver una partida' : 'Ver una',
                pon(st) {
                  if (st.V) {
                    deja(st);
                    dilo(st);
                    R.forma(1.1);
                  } else if (!st.pide) ve(st, 0, LS[st.n || 0]);
                },
              },
            ],
            monta(a, st) {
              a.querySelector('h2').style.minHeight = '2em';
              a.querySelector('.ley').hidden = true;
              setTimeout(() => trae().catch(() => {}), 3000);
            },
            sal(st) {
              deja(st);
              st.s = false;
              dilo(st);
            },
            toca(i, st) {
              if (st.V) return;
              const x = this.cual(i, st);
              if (x) {
                document.getElementById('r-dice').hidden = true;
                ve(st, x[0], x[1], true);
              }
            },
            cual(i, st) {
              for (let k = 1; k >= 0; k--) {
                const d = st.d?.[k];
                if (d && i >= d.i) {
                  const p = LP[k].o[st.s ? 1 : 0][i - d.i];
                  return p == null ? null : [k, p];
                }
              }
            },
            forma(z, st) {
              trae().catch(() => {});
              this.ci.style.visibility = st.V && !(ancha() && innerHeight < 620) ? '' : 'hidden';
              // dos montones, uno por cazadora: en azul, las que caza
              if (!st.V) {
                const g = z.grande,
                  W = (z.x1 - z.x0) / 2,
                  al = z.y1 - z.y0 - (g ? 76 : 58);
                st.d = LP.map((d, k) => {
                  const an = Math.min(W * (g ? 0.82 : 0.9), g ? 540 : 210),
                    x = z.x0 + W * k,
                    c = Math.max(10, Math.round(Math.sqrt((N * an) / (al * 0.96)))),
                    s = Math.min(an / c, al / Math.ceil(N / c)),
                    y = z.y0 + al,
                    v = d.g[st.s ? 1 : 0];
                  for (let j = 0; j < N; j++) {
                    const si = j < v;
                    pon(
                      k * N + j,
                      x + ((j % c) + 0.5) * s,
                      y - (Math.floor(j / c) + 0.5) * s,
                      s * (si ? 0.41 : 0.33),
                      si ? 'con' : 'sin',
                      1,
                      si ? 1 : 0,
                    );
                  }
                  return { x, y, W, i: k * N };
                });
                return 2 * N;
              }
              const m = mo(),
                { cas, ns } = st.V.M,
                L = ancha()
                  ? [
                      Math.max(innerWidth * 0.46, 540),
                      innerHeight < 620 ? 96 : 226,
                      innerWidth - 70,
                      innerHeight - 120,
                    ]
                  : [z.x0, z.y0, z.x1, z.y1 - (m ? 44 : 0)],
                gira = L[2] - L[0] < L[3] - L[1],
                W = gira ? h : w,
                s = gira
                  ? Math.min((L[2] - L[0]) / (h * 0.87 + 0.3), (L[3] - L[1]) / (w + 0.5))
                  : Math.min((L[2] - L[0]) / (w + 0.5), (L[3] - L[1]) / (h * 0.87 + 0.3)),
                an = gira ? h * 0.87 * s : (w + 0.5) * s,
                al = gira ? (w + 0.5) * s : h * 0.87 * s,
                ox = (L[0] + L[2] - an) / 2 + s * 0.5,
                oy = (L[1] + L[3] - al) / 2 + s * 0.5;
              this.ci.firstChild.style.fontSize = m ? '34px' : '';
              if (ancha()) this.ci.style.bottom = '';
              st.d = null;
              st.P = (c) => {
                const u = (c % w) + (Math.floor(c / w) % 2) * 0.5,
                  v = Math.floor(c / w) * 0.87;
                return gira ? [ox + v * s, oy + u * s] : [ox + u * s, oy + v * s];
              };
              st.e = s;
              st.a = -1;
              cas.forEach((c, i) => {
                const q = st.P(c);
                pon(i, q[0], q[1], s * 0.42, 'suave', 0.2, 0);
              });
              this.vive(R.tE, z, st, 0);
              return ns + (K + 1) * (co + 1);
            },
            vive(t, z, st, dt = 0) {
              const V = st.V;
              if (!V || !st.P || st.d) return;
              const j = jp(st),
                g = j.g,
                { cas, ns } = V.M,
                u1 = g.length - 1;
              if (!fijo && V.espera > 0) {
                V.espera -= dt;
                dt = 0;
              }
              st.q = fijo ? u1 : Math.min((st.q || 0) + dt * RIT, 1e9);
              // al acabar, la misma salida con la otra presa; y, si nadie ha elegido partida, la
              // siguiente
              if (!fijo && st.q > u1 + RIT * 2.5) {
                st.s = !st.s;
                st.q = 0;
                st.a = -1;
                st.seg = -1;
                if (++V.vistas > 1 && !V.sola) ve(st, 0, LS[st.n]);
                dilo(st);
                return true;
              }
              const q = st.q,
                fin = q >= u1,
                sg = fin ? j.s : Math.min(j.s, Math.floor(q * 0.15 + 1e-6)),
                cam = sg !== st.seg || fin !== st.fin;
              st.seg = sg;
              st.fin = fin;
              const a = Math.min(u1, Math.floor(q)),
                k = Math.min(1, q - a),
                b = Math.min(u1, a + 1),
                ya = j.caza && a === u1;
              if (a !== st.a) {
                st.a = a;
                const l = libre(V.M, g, a);
                for (let i = 0; i < ns; i++) {
                  const p = st.P(cas[i]);
                  pon(
                    i,
                    p[0],
                    p[1],
                    st.e * (l[i] < 0 ? 0.34 : 0.44),
                    l[i] < 0 ? 'suave' : 'tuya',
                    l[i] < 0 ? 0.16 : 0.55 - 0.004 * l[i],
                    0,
                  );
                }
              }
              for (let u = 0; u <= K; u++)
                for (let c = 0; c <= co; c++) {
                  let P;
                  if (!c) {
                    const A = st.P(g[a][u]),
                      B = st.P(g[b][u]);
                    P = [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k];
                  } else P = st.P(g[Math.max(0, a - c * 2)][u]);
                  pon(
                    ns + u * (co + 1) + c,
                    P[0],
                    P[1],
                    c ? st.e * (0.3 - 0.03 * c) : st.e * (u < K ? 0.85 : 0.75),
                    u < K ? 'con' : 'sin',
                    c ? Math.max(0, 0.6 - c * 0.08) : u === K && ya ? 0 : 1,
                  );
                }
              return cam;
            },
            dice(i, st) {
              const x = !st.V && this.cual(i, st);
              if (!x) return '';
              const [k, p] = x,
                d = PR[QS[k]];
              return `Partida ${p + 1}, con la ${QS[k]}<br>La presa de siempre, <b>${seg(d.siempre[p])}</b><br>La que practicó contra la ${QS[k]}, <b>${seg(d.suya[p])}</b><br>Toca para verla`;
            },
            ejes(z, st) {
              if (st.V)
                return mo()
                  ? txt(z.x0, z.y1 - 22, `Partida ${st.V.p + 1} de ${N}`) +
                      (st.V.sola
                        ? ''
                        : txt(z.x0, z.y1 - 5, `Una de las ${LS.length} que cazaba y ya no`))
                  : '';
              return (st.d || [])
                .map(({ x, y, W }, k) => {
                  const g = LP[k].g,
                    s = st.s ? 1 : 0;
                  return (
                    txt(x, y + (z.grande ? 34 : 22), z.grande ? LP[k].n : LP[k].nm, { c: 'g' }) +
                    txt(
                      x,
                      y + (z.grande ? 60 : 41),
                      `${W > 230 ? 'Caza ' : ''}${g[s]} de ${N}${s ? `; antes, ${g[0]}` : ''}`,
                    )
                  );
                })
                .join('');
            },
            pie: ancha() ? PR.pie : PR.pieMovil,
            tabla: () =>
              `<h3>${esc(PR.pregunta)}</h3><p>${esc(PR.condiciones)}</p>${tabla(PR.cabeza, PR.tabla)}${PR.parrafos.map(([h, p]) => `<h4>${esc(h)}</h4><p>${esc(p)}</p>`).join('')}<h4>De quién es la idea de base</h4><ul>${PR.fuentes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`,
          });
        }
      }
      viva(
        'decide',
        'Huye de ella.',
        `Corre la mitad que tú. Antes de cada paso imagina hasta ${num(FU)} futuros. Quítaselos y compara.`,
      );
    }

    // ================= todas =================
    const NUE = {
        crece: () =>
          DT.crece?.ensayo &&
          `${num(DEP.find((d) => d.ia === 'crece').con)} de ${num(DEP.find((d) => d.ia === 'crece').total)}`,
        cuerpo: () => {
          const d = DEP.find((d) => d.ia === 'cuerpo');
          return `${d.con} de ${d.total}`;
        },
        dibujo: () => `${num(cort())} de cada 100`,
        decide: () => {
          const d = DEP.find((d) => d.ia === 'decide'),
            e = DT.decide.examen.en_la_pagina;
          return e ? `${e.imaginando} de ${e.de}` : `${d.con} de ${d.total}`;
        },
      },
      cort = () => (DT.dibujo.examen.filas?.length ? DT.dibujo.curva[1].y[2] : 0);
    const conEx = ['crece', 'cuerpo', 'dibujo', 'decide'].filter(
      (n) => DT[n]?.fuentes || DT[n]?.hitos,
    );
    escena({
      id: 'cierre',
      lado: 1,
      tabla: () =>
        conEx
          .map(
            (n) =>
              R.ESC.find(
                (s) => s.ia === n && s.tabla && s.id !== 'rearma' && s.id !== 'cuerpos',
              )?.tabla() || '',
          )
          .join('<hr>'),
      t: 'Repite el examen tú.',
      p: 'Casi todo con casos sorteados ahora mismo en tu aparato; los dibujos, hasta 512 de su examen. Cada luz del logotipo es una prueba tuya. Puedes quitar internet: sigue igual.',
      html: '<ul class="exa"></ul>',
      monta(a, st) {
        st.l = [];
        const u = a.querySelector('.exa'),
          q = conEx.filter((n) => {
            try {
              return !!O.pieza(n).examen;
            } catch (e) {
              return false;
            }
          });
        if (!q.length) {
          u.remove();
          a.querySelector('.txt>p').textContent =
            'Todo lo que has visto se calcula en tu aparato. Al cargar la página ya está todo aquí: puedes quitar internet y sigue.';
          a.querySelector('h2').textContent = 'No hay ningún servidor.';
        }
        u.innerHTML = q
          .map(
            (n) =>
              `<li data-n="${n}"><span>${O.NOMBRE[n]}</span><b class="nue">${(() => {
                try {
                  const v = NUE[n]();
                  return v
                    ? `el nuestro: ${v}${n === 'decide' && DT.decide.examen.en_la_pagina ? `<small>${DT.decide.examen.partidas.imaginando.filter((x) => x != null).length} sin redondear los números</small>` : ''}`
                    : '';
                } catch (e) {
                  return '';
                }
              })()}</b></li>`,
          )
          .join('');
        if (q.length) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'bot';
          b.textContent = 'Empezar el examen';
          a.querySelector('.mandos').append(b);
          let va = null,
            yo = 0,
            corre = false;
          st.para = () => {
            if (!corre) return;
            corre = false;
            yo++;
            va?.corta?.();
            va = null;
            b.textContent = 'Empezar el examen';
            u.querySelectorAll('[data-va]').forEach((x) => delete x.dataset.va);
          };
          b.addEventListener('click', async () => {
            if (corre) return st.para();
            corre = true;
            a.classList.add('haz');
            const mio = ++yo;
            b.textContent = 'Parar';
            st.l = [];
            R.forma();
            for (const n of q) {
              const li = u.querySelector(`[data-n=${n}]`),
                o = li.lastChild,
                ca = `<small class="ca">el nuestro, ${n === 'dibujo' ? num(cort()) : NUE[n]()}</small>`;
              li.dataset.va = 1;
              li.firstChild.innerHTML = O.NOMBRE[n] + ca;
              o.className = '';
              o.textContent = '…';
              if (O.secs[n] && !(await O.espera(O.monta(n), 12000))) {
                if (mio !== yo) return;
                o.textContent = 'no ha podido cargar';
                delete li.dataset.va;
                continue;
              }
              if (mio !== yo) return;
              try {
                const base = st.l.slice(),
                  pinta = (r) => {
                    if (mio !== yo) return;
                    const c = r.con,
                      s = r.sin,
                      ok = (x, k) =>
                        Array.from({ length: x?.hechos || 0 }, (_, i) => [i < x.bien, k]);
                    o.innerHTML = `${!c.hechos ? '…' : n === 'dibujo' ? num(Math.round((100 * c.bien) / c.hechos)) + ' de cada 100' : num(c.bien) + ' de ' + num(c.hechos)}${s?.hechos ? `<small>${n === 'dibujo' ? `${num(c.hechos)} dibujos; sin memoria, ${num(s.hechos)}` : `sin su ingeniería, ${num(s.bien)} de ${num(s.hechos)}`}</small>` : ''}`;
                    st.l = base.concat(ok(c, 'con'), ok(s, 'sin'));
                    R.forma();
                  };
                va = O.pieza(n).examen(pinta);
                if (va.lienzo) {
                  u.querySelectorAll('.lz').forEach((x) => x.remove());
                  const d = document.createElement('li');
                  d.className = 'lz';
                  d.append(va.lienzo);
                  li.after(d);
                }
                const r = await va.fin;
                if (mio !== yo) return;
                pinta(r);
                if (r?.error && !r.con?.hechos) o.textContent = 'no ha podido terminar';
                if (r?.pregunta)
                  li.firstChild.innerHTML = `${O.NOMBRE[n]}${ca}<small>${esc(r.pregunta)}</small>`;
              } catch (e) {
                if (mio !== yo) return;
                o.textContent = 'no ha podido terminar';
              }
              delete li.dataset.va;
            }
            corre = false;
            va = null;
            b.textContent = 'Repetirlo';
          });
        }
        const f = [...new Set(conEx.flatMap((n) => DT[n].fuentes || []))];
        a.querySelector('.pie').insertAdjacentHTML(
          'beforeend',
          '<button type="button" class="bot leve ideas">De quién son las ideas de base</button>',
        );
        a.querySelector('.ideas').addEventListener('click', () =>
          R.panel({
            tabla: () =>
              `<h3>De quién son las ideas de base</h3><ul>${f.map((x) => `<li>${esc(x)}</li>`).join('')}<li>Autómatas celulares neuronales: Mordvintsev y otros, «Growing Neural Cellular Automata» (Distill, 2020).</li></ul><p>El entrenamiento, los programas, los exámenes y la obra son de Ercel.</p><p>Programado con Claude Code, del 23 al 25 de diciembre de 2026.</p>`,
          }),
        );
      },
      sal(st) {
        st.para?.();
      },
      forma(z, st) {
        const d = O.placas,
          n = 1300,
          pie = ancha() && innerWidth <= 1000 && innerHeight > innerWidth,
          r = pie
            ? Math.max(40, Math.min(innerWidth * 0.25, (z.y1 - z.y0) * 0.47))
            : ancha()
              ? Math.min(innerWidth * 0.27, innerHeight * 0.4)
              : Math.max(0, Math.min((z.x1 - z.x0) * 0.39, (z.y1 + 26 - z.y0) * 0.48)),
          cx = pie ? innerWidth * 0.48 : ancha() ? innerWidth * 0.72 : (z.x0 + z.x1) / 2,
          cy = pie ? (z.y0 + z.y1) / 2 : ancha() ? innerHeight * 0.52 : z.y1 + 20 - r,
          l = st.l || [],
          hay = l.length;
        st.az ??= rejillaAzar(n);
        for (let i = 0; i < n; i++) {
          const k = i * 48 * 4,
            t = (d[k] + 1) / 2,
            q = l[st.az[i]];
          pon(
            i,
            cx + d[k] * r,
            cy - d[k + 1] * r,
            r * (q ? 0.024 : 0.019),
            q ? (q[0] ? 'tuya' : 'sin') : [0.13 - 0.12 * t, 0.42 - 0.32 * t, 0.62 - 0.1 * t],
            q ? 1 : hay ? 0.38 : 1,
            q && !q[0] ? 0 : 1,
          );
        }
        return n;
      },
    });
    // el orden en que se recorren: la primera de cada fila se baja siempre; las demás son su
    // capítulo, plegado detrás
    const OR = [
        ['inicio', 'cuaderno'],
        ['marcador'],
        ['rota', 'vivo-crece', 'hecha-crece', 'uno', 'freno', 'aprende-letra', 'placas'],
        [
          'cuerpos',
          'rearma',
          'vivo-cuerpo',
          'hecha-cuerpo',
          'aprende-andar',
          'marcha',
          'roto',
          'carrera',
          'falla-andar',
        ],
        [
          'google',
          'adivina',
          'antes',
          'repite',
          'vivo-dibujo',
          'hecha-dibujo',
          'aprende-dibujo',
          'entrenador',
          'pared',
          'juez',
        ],
        [
          'grande',
          'presa',
          'regla',
          'vivo-decide',
          'hecha-decide',
          'anillo',
          'dato',
          'aprende-caza',
          'perdida',
          'exacta',
        ],
        ['cierre'],
      ],
      NOM = {
        inicio: 'Los cuatro exámenes',
        marcador: 'Los rivales',
        cuaderno: 'El cuaderno',
        placas: 'Partido en nueve',
        uno: 'Lo que puede perder',
        freno: 'El freno, en la mano',
        marcha: 'Contra una fórmula',
        roto: 'Por suelo roto',
        carrera: 'Por qué la rehicimos',
        'falla-andar': 'Dónde falla',
        presa: 'Una presa a medida',
        regla: 'Contra una regla',
        cuerpos: 'Cuerpos sorteados',
        rearma: 'Se vuelve a montar',
        adivina: 'Adivina tú',
        antes: 'Antes y ahora',
        repite: 'Doce veces lo mismo',
        google: 'Contra la de Google',
        entrenador: 'El programa que la entrena',
        pared: 'Su examen',
        juez: 'Otra IA la examina',
        anillo: 'Cuánto acierta',
        dato: 'Un dato menos',
        perdida: 'La que perdió',
        exacta: 'Resuelto entero',
        cierre: 'Repite el examen',
      },
      nom = (s) =>
        NOM[s.id] ||
        (s.vivo
          ? 'En directo, con su código'
          : /^hecha/.test(s.id)
            ? 'La red entera'
            : /^aprende/.test(s.id)
              ? 'Así aprendió'
              : '');
    const filas = OR.map((l) =>
      l.map((id) => R.ESC.find((s) => s.id === id)).filter(Boolean),
    ).filter((l) => l.length);
    R.ESC.splice(0, R.ESC.length, ...filas.flat());
    filas.forEach((l, k) =>
      l.forEach((s, j) => {
        s.cap = k;
        s.eje = !j;
        s.nom = nom(s);
      }),
    );
    {
      const s = R.ESC[0],
        c = CD?.totales?.total;
      if (c) s.abre = ['Ver el cuaderno', `${c} entrenamientos`, 'Está aquí debajo'];
    }
  }
}
