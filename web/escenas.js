// Las escenas del respaldo. Cada una dice adónde va cada luz y qué se lee. Las cifras salen de los ficheros datos-*.js, nunca escritas aquí.
{
  const R = window.RESPALDO,
    O = window.OBRA,
    V = window.VIDA,
    DT = window.DATOS || {};
  if (R) {
    const { pon, txt, raya, num, esc, lim, sale, ancha, escena, COLOR } = R,
      K = (c, t) => `<i class="k ${c}"></i>${t}`,
      media = (l) => l.reduce((a, b) => a + b, 0) / l.length;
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
      `<h3>${esc(d.frase)}</h3>${extra}${d.dado ? `<h4>Lo que se le da hecho</h4><ul>${d.dado.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}<h4>Lo que falla</h4><ul>${d.falla.map((x) => `<li>${esc(x.t)}</li>`).join('')}${(d.limites || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul><h4>Lo que costó</h4><p>${num(d.coste.minutos)} minutos de entrenamiento con ${d.coste.nucleos} núcleos de procesador y sin tarjeta gráfica. ${num(d.coste.numeros)} números, ${num(d.coste.kb)} kB. ${esc(d.coste.nota || '')}</p><h4>De quién es la idea de base</h4><ul>${d.fuentes.map((x) => `<li>${esc(x).replace(/https?:\/\/[^\s]+/g, (u) => `<a href="${u}" target="_blank" rel="noopener" style="color:inherit">${u.replace(/^https?:\/\//, '')}</a>`)}</li>`).join('')}</ul>`;

    // una escena con la pieza viva detrás: el interruptor que le quita la ingeniería y el código que está corriendo, con un número que se arrastra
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
          if (m)
            h = h.replace(
              esc(m.busca),
              '<span class="n" role="slider" tabindex="0" aria-label="Arrastra para cambiarlo"></span>',
            );
          a.querySelector('.txt').insertAdjacentHTML(
            'beforeend',
            `<pre class="cod">${h}</pre><p class="fich">${esc(c.titulo)}. Es el código que está corriendo: ${esc(c.fichero)}${m ? '. Arrastra el número marcado.' : ''}</p>`,
          );
          const n = a.querySelector('.n'),
            pre = a.querySelector('.cod');
          if (ancha())
            pre.style.maxHeight =
              Math.max(120, innerHeight - pre.getBoundingClientRect().top - 78) + 'px';
          if (!n) return;
          const dec = (String(m.paso).split('.')[1] || '').length,
            w = (v) => {
              const s = (+v).toFixed(dec);
              return /^\./.test(m.busca) ? s.replace(/^0/, '') : s;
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
          if (b?.getAttribute('aria-checked') === 'true') b.click();
        },
      });
    };

    // ================= la entrada: cuatro exámenes, con su ingeniería y sin ella =================
    const DEP = [];
    {
      const a = DT.cuerpo?.examen,
        b = DT.decide?.examen,
        c = DT.crece?.ensayo,
        d = DT.dibujo?.decisiones?.find((q) => /memoria/i.test(q.decision + q.problema)) || {
          con: 347,
          sin: 8.6,
        };
      if (c)
        DEP.push({
          ia: 'crece',
          n: 'Escribe',
          total: c.total,
          con: c.con,
          sin: c.sin,
          falta: 'sin romperla al entrenar',
          u: 'letras siguen bien',
        });
      if (a) {
        const f = (q) => a.filas.find((x) => q.test(x.que)),
          x = f(/^5 patas/),
          y = f(/^sin mensajes/i);
        if (x && y)
          DEP.push({
            ia: 'cuerpo',
            n: 'Anda',
            total: x.casos,
            con: x.casos - x.parados,
            sin: y.casos - y.parados,
            falta: 'sin hablarse sus piezas',
            u: 'cuerpos andan',
          });
      }
      if (d && I0())
        DEP.push({
          ia: 'dibujo',
          n: 'Imagina',
          total: Math.round(d.con),
          con: Math.round(d.con),
          sin: Math.round(d.sin),
          falta: 'sin memoria',
          u: 'dibujos por segundo',
          solo: 1,
        });
      if (b)
        DEP.push({
          ia: 'decide',
          n: 'Decide',
          total: b.filas[0].de,
          con: b.filas[0].gana,
          sin: b.filas[1].gana,
          falta: 'sin imaginar',
          u: 'partidas ganadas',
        });
    }
    function I0() {
      return !!DT.dibujo?.examen;
    }
    escena({
      id: 'inicio',
      t: 'Quítales una sola decisión y se vienen abajo.',
      p: 'Mismo aparato, mismo examen. Cada luz es una prueba superada; en la que imagina, un dibujo hecho en un segundo. Apaga el interruptor.',
      mandos: [
        {
          quita: ['Con su ingeniería', 'Sin ella'],
          pon: (v, st) => {
            st.s = v;
            st.t = 0;
            R.forma();
          },
        },
      ],
      forma(z, st) {
        const q = DEP.length,
          co = z.grande ? q : 2,
          fi = Math.ceil(q / co),
          W = (z.x1 - z.x0) / co,
          H = (z.y1 - z.y0 - (z.grande ? 64 : 0)) / fi,
          al = H - (z.grande ? 12 : 62);
        let i = 0;
        st.d = [];
        st.due = [];
        DEP.forEach((d, k) => {
          const an = Math.min(W * (z.grande ? 0.74 : 0.86), z.grande ? 300 : 170),
            x0 = z.x0 + W * (k % co) + (z.grande ? 0 : 4),
            y0 = z.y0 + H * Math.floor(k / co) + al,
            c = Math.max(6, Math.round(Math.sqrt((d.total * an) / (al * 0.94)))),
            s = an / c,
            v = st.s ? d.sin : d.con,
            o = ((st.o ??= {})[k] ??= rejillaAzar(d.total));
          st.d.push([x0, y0, an, d]);
          let caidas = 0;
          const fondo = Math.floor((d.total - 1) / c);
          for (let j = 0; j < d.total; j++) {
            const si = o[j] < v,
              cx = j % c,
              cy = Math.floor(j / c);
            if (si)
              pon(i, x0 + (cx + 0.5) * s, y0 - (cy + 0.5) * s, s * 0.4, st.s ? 'sin' : 'con', 1, 1);
            else pon(i, x0 + (cx + 0.5) * s, y0 - (cy + 0.5) * s, s * 0.3, 'fondo', 0.8, 0);
            i++;
          }
        });
        return i;
      },
      ejes(z, st) {
        let s = '';
        for (const [x, y, w, d] of st.d || []) {
          const v = st.s ? d.sin : d.con;
          s +=
            txt(x, y + (z.grande ? 34 : 22), `${d.n}${st.s ? ', ' + d.falta : ''}`, { c: 'g' }) +
            txt(
              x,
              y + (z.grande ? 60 : 41),
              `${num(v)}${d.solo ? '' : ' de ' + num(d.total)} ${d.u}`,
            );
        }
        return s;
      },
      dice() {
        return '';
      },
      pie: '',
    });

    // ================= la que escribe =================
    const L = DT.crece;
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
        NOM = {
          nada: 'Sin averías ni memoria larga',
          memoria: 'Con memoria larga, sin averías',
          todo: 'Con memoria larga y con averías',
        },
        VI = L.vidas.map((v) => ({ ...v, pasos: v.pasos.map((q) => ({ ...q, l: des(q.g) })) }));
      const tabL = () =>
        `<h3>La que escribe</h3>${L.examen ? ficha({ ...L, frase: '' }).replace('<h3></h3>', '') : ''}<h4>Parecido del logotipo con el de verdad, según los pasos vividos</h4>${tabla(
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
        t: 'Así aprendió a dibujar el logotipo de Ercel.',
        p: 'El mismo dibujo, hecho desde una sola célula con los números que tenía en cada momento de su entrenamiento. Nadie se lo dibuja: lo saca ella.',
        forma(z, st) {
          const q = quien(z),
            W = z.x1 - z.x0,
            co = z.grande ? q.length : 3,
            s = Math.min(
              W / co / 42,
              ((z.y1 - z.y0) * (z.grande ? 0.52 : 0.6)) / 42 / (z.grande ? 1 : 2),
            ),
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
            y1 = z.y0 + (z.grande ? al + 70 : 2 * (al + 26) + 34),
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
          for (const e of [0.1, 0.03, 0.01])
            s +=
              txt(st.X(0) - 8, st.Y(e) + 5, num(e, 2), { a: 'end' }) +
              raya(st.X(0), st.Y(e), z.x1, st.Y(e));
          for (const v of [1000, 5000, 10000, 20000, 30000])
            if (v <= st.m) s += txt(st.X(v), z.y1 - 4, num(v), { a: 'middle' });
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
      escena({
        ia: 'crece',
        id: 'rota',
        t: 'Se cura porque la entrenamos rompiéndola.',
        p: 'La misma red, el mismo tiempo y el mismo azar. Solo cambia cómo aprendió. A las tres les arrancamos el mismo trozo en el paso 100 y las dejamos vivir.',
        forma(z, st) {
          const f = VI.length,
            co = VI[0].pasos.length,
            iz = z.grande ? 230 : 0,
            W = z.x1 - z.x0 - iz,
            H = (z.y1 - z.y0) / f,
            s = Math.min(W / co / 41, (H - (z.grande ? 14 : 24)) / 40);
          st.q = [];
          let i = 0;
          VI.forEach((v, j) =>
            v.pasos.forEach((q, k) => {
              const x = z.x0 + iz + (W * (k + 0.5)) / co - s * 20,
                y = z.y0 + H * j + (z.grande ? 0 : 18);
              if (!j) st.q.push([x + s * 20, q.p]);
              i = celulas(q.l, x, y, s, i, v.red === 'todo' ? null : 'sin');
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
                ? z.grande
                  ? 'la herida'
                  : 'herida'
                : (z.grande ? 'paso ' : '') + num(p),
              { a: 'middle', c: p === 'herida' && z.grande ? 'g' : '' },
            );
          VI.forEach((v, j) => {
            const y = z.y0 + st.H * j,
              u = v.pasos.at(-1),
              n = NOM[v.red].split(',');
            if (z.grande) {
              const [a, b] =
                v.red === 'nada'
                  ? ['Sin averías', 'ni memoria larga']
                  : v.red === 'memoria'
                    ? ['Con memoria larga', 'sin averías']
                    : ['Con averías', 'y memoria larga'];
              s +=
                txt(z.x0, y + st.s * 18, a, { c: 'g' }) +
                txt(z.x0, y + st.s * 18 + 23, b, { c: 'g' }) +
                txt(z.x0, y + st.s * 18 + 46, `parecido final: ${num(u.iou * 100)} %`);
            } else s += txt(z.x0, y + 11, `${NOM[v.red]}: ${num(u.iou * 100)} %`);
          });
          return s;
        },
        pie: 'Memoria larga: en vez de empezar siempre de cero, sigue viviendo de una práctica a la siguiente. Averías: un tercio de las veces se le borra un trozo.',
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
          )}`,
        );
      escena({
        ia: 'cuerpo',
        id: 'carrera',
        t: `Si sus piezas no se hablan, recorre ${num(d.sin * 10, 1)} metros en vez de ${num(d.con * 10, 1)}.`,
        p: `Cada luz es un cuerpo del examen, ${n} distintos. Diez segundos de verdad.`,
        ley: [
          ['', 'hablándose'],
          ['s', 'los mismos, con el cable cortado'],
        ],
        mandos: [
          {
            boton: 'Repetir la carrera',
            pon: () => {
              R.tE = 0.4;
            },
          },
        ],
        forma(z, st) {
          const h = (z.y1 - z.y0) / n,
            tam = Math.max(1.5, Math.min(3.4, h * 1.15));
          let i = 0;
          for (let k = 0; k < n; k++) {
            const y = z.y1 - (k + 0.5) * h;
            for (const [c, v, o] of [
              ['con', d.valoresCon[ord[k]], 0],
              ['sin', d.valoresSin[ord[k]], h * 0.45],
            ])
              for (let q = 0; q <= S; q++)
                pon(i++, X(z, 0), y + o, q === S ? tam : tam * 0.55, c, q === S ? 1 : 0, 1);
          }
          st.n = i;
          st.h = h;
          this.vive(R.tE, z, st);
          return i;
        },
        vive(t, z, st) {
          const s = lim(t - 1.9, 0, S);
          let i = 0;
          for (let k = 0; k < n; k++)
            for (const v of [d.valoresCon[ord[k]], d.valoresSin[ord[k]]])
              for (let q = 0; q <= S; q++) {
                const m = q === S ? s : Math.min(s, q);
                R.M.x[i] = X(z, Math.max(-0.2, v * m));
                R.M.a[i] = q === S ? 1 : s > q && q ? 0.34 : 0;
                i++;
              }
        },
        ejes(z) {
          let s = '';
          for (let m = 0; m <= 12; m += z.grande ? 1 : 2)
            s +=
              raya(X(z, m), z.y0 - 6, X(z, m), z.y1 + 6) +
              txt(X(z, m), z.y1 + 26, m ? `${m} m` : 'salida', { a: m ? 'middle' : 'start' });
          return s;
        },
        dice(i) {
          const k = Math.floor(i / (2 * (S + 1))),
            b = ord[k];
          return k < n
            ? `Cuerpo ${b + 1}<br><b>${num(d.valoresCon[b] * 10, 1)} m</b> hablándose<br><b>${num(d.valoresSin[b] * 10, 1)} m</b> con el cable cortado`
            : '';
        },
        pie:
          'Es la misma red, ya entrenada, a la que se le cortan los mensajes. No basta con que llegue algo: con los mensajes de otro cuerpo, ' +
          num((d.control?.valor || 0) * 10, 1) +
          ' metros.',
        tabla: tabC,
      });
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
      const cx = (z, x) => z.x0 + 44 + ((z.x1 - z.x0 - 60) * x) / cu.x.at(-1),
        cy = (z, y) => z.y1 - 26 - ((z.y1 - z.y0) * (z.grande ? 0.44 : 0.36) * y) / 100;
      escena({
        ia: 'cuerpo',
        id: 'aprende-andar',
        t: `Aprendió a andar cayéndose. ${esc(C.cifras[1].v)} de práctica en ${num(C.coste.minutos)} minutos.`,
        p: `No ha visto a nadie andar. ${esc(C.cifras[0].v)} cuerpos probaban a la vez. Así se movía en cada momento, tal como quedó guardada.`,
        forma(z, st) {
          st.b = mo.length * porCuerpo;
          this.vive(R.tE, z, st);
          cu.x.forEach((x, i) =>
            pon(st.b + i, cx(z, x), cy(z, cu.y[i]), z.grande ? 3.2 : 2.4, 'con'),
          );
          return st.b + cu.x.length;
        },
        vive(t, z, st) {
          const W = z.x1 - z.x0,
            al = (z.y1 - z.y0) * (z.grande ? 0.4 : 0.42),
            e = z.grande ? Math.min(W / mo.length / 235, al / 118) : W / 3 / 190;
          mo.forEach((m, j) => {
            const c = cuadro(m, t),
              ox = z.grande
                ? z.x0 + (W * (j + 0.5)) / mo.length
                : z.x0 + (W * ((j % 3) + 0.5 + (j > 2 ? 0.5 : 0))) / 3,
              oy = z.grande ? z.y0 + al * 0.92 : z.y0 + al * (j < 3 ? 0.44 : 0.98),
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
          const W = z.x1 - z.x0,
            al = (z.y1 - z.y0) * (z.grande ? 0.4 : 0.42);
          let s = raya(cx(z, 0), cy(z, 0), z.x1, cy(z, 0));
          for (const y of [0, 50, 100])
            s +=
              txt(cx(z, 0) - 10, cy(z, y) + 5, y, { a: 'end' }) +
              (y ? raya(cx(z, 0), cy(z, y), z.x1, cy(z, y)) : '');
          s += txt(z.x1, cy(z, 0) - 10, '% de la velocidad que se le pide', { a: 'end' });
          mo.forEach((m, j) => {
            const ox = z.grande
                ? z.x0 + (W * (j + 0.5)) / mo.length
                : z.x0 + (W * ((j % 3) + 0.5 + (j > 2 ? 0.5 : 0))) / 3,
              oy = z.grande ? z.y0 + al : z.y0 + al * (j < 3 ? 0.5 : 1.04);
            s += txt(
              ox,
              oy + 14,
              m.min < 1 ? `${Math.round(m.min * 60)} segundos` : `minuto ${Math.round(m.min)}`,
              { a: 'middle', c: z.grande ? 'g' : '' },
            );
          });
          if (z.grande)
            [0, 1, 3].forEach((q, k) => {
              const m = cu.marcas[q];
              if (m)
                s +=
                  raya(cx(z, m.x), cy(z, 100), cx(z, m.x), cy(z, 0), 'b') +
                  txt(cx(z, m.x) + 7, cy(z, 0) - 10, esc(m.t), { c: 'p' });
            });
          for (const x of [0, 10, 20, 30])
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
        tabla: tabC,
      });
      // el examen entero, con lo que hace mal
      const filas = ['5 patas']
        .map((q) => C.examen.filas.find((f) => f.que === q))
        .concat(C.examen.filas.filter((f) => f.que !== '5 patas' && f.valores?.length))
        .filter(Boolean);
      const eleg = () => {
        const pal = [/^5 patas$/, /pierde una|perdida una|una pata/i, /dos/i, /colina/i, /cruzad/i],
          s = [];
        for (const p of pal) {
          const f = filas.find((x) => p.test(x.que) && !s.includes(x));
          if (f) s.push(f);
        }
        const g = filas.filter((x) => /cruzad/i.test(x.que) && !s.includes(x))[0];
        if (g) s.push(g);
        return s;
      };
      const col = C.examen.filas.find((f) => /colina/i.test(f.que));
      escena({
        ia: 'cuerpo',
        id: 'falla-andar',
        t: col ? `En colinas, ${col.parados} de ${col.casos} casi se paran.` : 'Dónde falla.',
        p: 'Este es el examen entero, con lo que hace bien y lo que hace mal. Cada luz es un cuerpo y su velocidad. Se le pide un metro por segundo.',
        forma(z, st) {
          const f = (st.f ??= eleg()),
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
              r = z.grande ? 3.1 : 2.1,
              o = [...v.keys()].sort((a, b) => v[a] - v[b]),
              pila = [];
            for (const k of o) {
              const X0 = x(lim(v[k], -0.12, 1.42));
              let q = 0;
              for (; q < 60; q++) {
                const dy = (q % 2 ? 1 : -1) * Math.ceil(q / 2) * r * 1.9;
                if (
                  !pila.some((p) => Math.abs(p[0] - X0) < r * 1.9 && Math.abs(p[1] - dy) < r * 1.5)
                ) {
                  pila.push([X0, dy]);
                  if (pila.length > 70) pila.shift();
                  pon(
                    i,
                    X0,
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
              q = f.que[0].toUpperCase() + f.que.slice(1);
            s += z.grande
              ? txt(z.x0, y - 2, esc(q), { c: 'g' }) +
                txt(
                  z.x0,
                  y + 19,
                  `${num(f.valor, 2)} de media. ${f.parados} de ${f.casos} casi parados`,
                )
              : txt(
                  z.x0,
                  z.y0 + st.H * j + 14,
                  `${esc(q.replace(/ y 13 min.*/, ', tras practicar'))}: ${num(f.valor, 2)}`,
                  { c: 'g' },
                );
          });
          return s;
        },
        dice(i, st) {
          const q = st.q?.[i];
          return q
            ? `${esc(st.f[q[0]].que)}<br><b>${num(st.f[q[0]].valores[q[1]], 2)} m/s</b>`
            : '';
        },
        pie: 'Contorno sin rellenar: casi parado, menos de 0,2 metros por segundo.',
        tabla: tabC,
      });
      viva(
        'cuerpo',
        'Nadie lleva el paso. Cada pieza solo oye a las que toca.',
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
          for (const b of bits) s += (b >> j) & 1;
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
      escena({
        ia: 'dibujo',
        id: 'pared',
        t: `Con medio dibujo ya sabe qué es ${num(cur.y[2], 0)} de cada 100 veces.`,
        p: `Cada luz es un dibujo que nunca había visto: ${num(bits.length)}, cien de cada cosa. Encendida, lo acertó. A ciegas acertaría ${num(bits.length / nc)} en total.`,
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
              R.forma();
            },
          },
        ],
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
            ? txt(z.x0, z.y1 + 24, 'las que mejor reconoce') +
                txt(z.x1, z.y1 + 24, 'las que peor', { a: 'end' }) +
                txt((z.x0 + z.x1) / 2, z.y1 + 26, `${num(st.b)} de ${num(bits.length)}`, {
                  a: 'middle',
                  c: 'g',
                })
            : txt(z.x1, z.y1 + 20, `${num(st.b)} de ${num(bits.length)}`, { a: 'end', c: 'g' });
        },
        dice(i, st) {
          if (i >= bits.length) return '';
          const q = st.q[i],
            c = Math.floor(q / por),
            cl = I.examen.clases[c],
            si = (bits[q] >> bitDe(st.j)) & 1;
          return `Era ${esc(cl[0])}. ${si ? '<b>Lo acertó.</b>' : '<b>Falló.</b>'}<br>Con el dibujo entero acierta ${cl[2]} de 100${cl[4][0] ? `; lo confunde con ${esc(I.nombres[cl[4][0][0]])}` : ''}.`;
        },
        pie: 'Esto mide adivinar qué es, no terminarlo. Son dibujos que el juego de Google ya había dado por buenos.',
        tabla: tabI,
      });
      // juega tú: un dibujo del examen, al azar
      const mu = I.examen.muestra;
      escena({
        ia: 'dibujo',
        id: 'adivina',
        lado: 1,
        t: 'Prueba tú. Es más difícil de lo que parece.',
        p: 'Un dibujo del examen, sacado al azar. Di qué es antes de que lo diga ella.',
        mandos: [
          {
            rango: 'Dibujo a la vista',
            min: 0,
            max: 4,
            paso: 1,
            valor: 1,
            lee: (v) => cortes[v] + ' %',
            pon: (v, st) => {
              st.j = v;
              st.ve = false;
              R.forma();
            },
          },
          {
            boton: '¿Qué dice ella?',
            pon: (st) => {
              st.ve = true;
              R.ejes();
            },
          },
          {
            boton: 'Otro dibujo',
            pon: (st) => {
              st.k = (Math.random() * mu.length) | 0;
              st.ve = false;
              st.j = 1;
              const r = document.querySelector('#r-adivina input');
              r.value = 1;
              r.dispatchEvent(new Event('input'));
              R.forma(0.9);
            },
          },
        ],
        forma(z, st) {
          st.k ??= (Math.random() * mu.length) | 0;
          st.j ??= 1;
          const m = mu[st.k],
            L = ancha()
              ? Math.min(innerHeight - 190, innerWidth * 0.46)
              : Math.min(z.x1 - z.x0, (z.y1 - z.y0) * 0.72),
            ox = ancha() ? innerWidth - 60 - L : (innerWidth - L) / 2,
            oy = ancha() ? (innerHeight - L) / 2 + 14 : z.y0;
          st.c = [ox, oy, L];
          const pts = [];
          let v = 0;
          for (const t of m.t)
            for (let i = 0; i < t.length; i += 2) pts.push([t[i], t[i + 1], i === 0, ++v]);
          let X = 0,
            Y = 0;
          for (const p of pts) {
            X = Math.max(X, p[0]);
            Y = Math.max(Y, p[1]);
          }
          const e = L / 256,
            dx = (256 - X) / 2,
            dy = (256 - Y) / 2,
            paso = ancha() ? 1.7 : 2.4;
          let i = 0;
          for (let q = 1; q < pts.length; q++) {
            const a = pts[q - 1],
              b = pts[q];
            if (b[2]) continue;
            const D = Math.hypot(b[0] - a[0], b[1] - a[1]),
              k = Math.max(1, Math.ceil(D / paso)),
              si = b[3] <= m.n[st.j];
            for (let w = 0; w < k; w++)
              pon(
                i++,
                ox + (a[0] + ((b[0] - a[0]) * w) / k + dx) * e,
                oy + (a[1] + ((b[1] - a[1]) * w) / k + dy) * e,
                ancha() ? 4.2 : 3,
                'hielo',
                si ? 1 : 0,
              );
          }
          return i;
        },
        ejes(z, st) {
          if (!st.c) return '';
          const m = mu[st.k],
            r = m.r[st.j],
            [ox, oy, L] = st.c,
            x = ancha() ? 28 : z.x0,
            y = ancha() ? innerHeight - 230 : oy + L + 24;
          if (!st.ve) return '';
          let s = txt(x, y, 'Ella dice', { c: 'g' });
          for (let i = 0; i < 3; i++) {
            const p = r[i * 2 + 1],
              ok = r[i * 2] === m.c,
              yy = y + (ancha() ? 34 : 24) * (i + 1);
            s += txt(x, yy, `${esc(I.nombres[r[i * 2]])}, ${p} % segura`, { c: ok ? 'g' : '' });
          }
          s += txt(
            x,
            y + (ancha() ? 34 : 24) * 4 + 6,
            `Era: ${esc(I.nombres[m.c])}. ${r[0] === m.c ? 'Acertó a la primera.' : [r[2], r[4]].includes(m.c) ? 'Entre las tres.' : 'Falló.'}`,
            { c: 'g' },
          );
          return s;
        },
        tabla: tabI,
      });
      // aprender más deprisa en la misma máquina
      const de = I.decisiones[0],
        c0 = I.curva[0];
      if (de.justa)
        escena({
          ia: 'dibujo',
          id: 'entrenador',
          t: `Con la herramienta de siempre no llegábamos. Escribimos otra, ${num(de.con / de.sin, 1)} veces más rápida.`,
          p: `Cada luz, un dibujo aprendido en un segundo, con la misma red y en la misma máquina.`,
          ley: [
            ['s', 'PyTorch, la habitual: ' + num(de.sin)],
            ['', 'la nuestra: ' + num(de.con)],
          ],
          forma(z, st) {
            const W = z.x1 - z.x0,
              H = (z.y1 - z.y0) * (z.grande ? 0.5 : 0.42),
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
            const y = (v) => z.y1 - 22 - (z.y1 - z.y0) * 0.32 * (v / 60),
              x = (m) => z.x0 + 44 + ((W - 60) * m) / 80;
            st.x = x;
            st.y = y;
            c0.x.forEach((m, k) => pon(i++, x(m), y(c0.y[k]), z.grande ? 4.5 : 3.2, 'hielo'));
            return i;
          },
          ejes(z, st) {
            let s = raya(st.x(0), st.y(0), z.x1, st.y(0));
            for (const v of [0, 25, 50])
              s +=
                txt(st.x(0) - 10, st.y(v) + 5, v, { a: 'end' }) +
                (v ? raya(st.x(0), st.y(v), z.x1, st.y(v)) : '');
            for (const m of [20, 40, 60, 80])
              s += txt(st.x(m), st.y(0) + 20, m + ' min', { a: 'middle' });
            return (
              s +
              txt(st.x(0), st.y(60) - 2, 'aciertos de cada 100, según lo entrenada que está', {})
            );
          },
          dice(i, st) {
            const k = i - st.b;
            return k >= 0 && k < c0.x.length
              ? `Minuto ${c0.x[k]}<br><b>${num(c0.y[k], 1)}</b> de cada 100`
              : '';
          },
          pie: 'La nuestra, media de los últimos 13 minutos. PyTorch, el mejor ritmo del intento que dejamos en el minuto 17.',
          tabla: tabI,
        });
      viva(
        'dibujo',
        'La misma fuerza. Sin memoria, cuarenta veces menos dibujos.'.replace(
          'cuarenta',
          Math.round((I.memoria?.con || 347) / (I.memoria?.sin || 8.6)),
        ),
        'Hace las mismas multiplicaciones por segundo con memoria y sin ella. Quítasela y mira el contador: no baja. Los dibujos, sí.',
        0,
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
            fi.map((f) => [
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
      escena({
        ia: 'decide',
        id: 'cielo',
        t:
          lost === 1
            ? `De ${n} partidas perdió una. Es la de arriba.`
            : `De ${n} partidas perdió ${lost}. Son las de arriba.`,
        p: 'Cada luz es una partida contra una presa que corre el doble y no se equivoca nunca. Cuanto más arriba, más tardó en cazarla. En pequeño, lo mínimo posible.',
        mandos: [
          {
            quita: ['Imagina antes de moverse', 'No imagina: se mueve por instinto'],
            pon: (v, st) => {
              st.s = v;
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
                ? `De media tarda ${num(fi[0].segundos, 1)} s. Una cazadora perfecta, ${num(Q.examen.minimo, 1)}.`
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
        t: `Sola gana ${D.gana[0]}. Imaginando, ${D.gana.at(-1)}.`,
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
              R.forma();
            },
          },
        ],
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
          const a = z.grande
            ? [z.x0 + W + 70, z.x1 - 20, z.y0 + 16, z.y1 - 20]
            : [z.x0 + 30, z.x1 - 10, z.y0 + H + 44, z.y1 - 8];
          st.X = (i) => a[0] + ((a[1] - a[0]) * i) / (D.x.length - 1);
          st.Y = (v) => a[3] - ((a[3] - a[2]) * v) / n;
          D.gana.forEach((v, i) =>
            pon(
              n + i,
              st.X(i),
              st.Y(v),
              i === st.j ? 9 : 5.5,
              i === st.j ? 'tuya' : i ? 'con' : 'sin',
            ),
          );
          return n + D.x.length;
        },
        ejes(z, st) {
          let s =
            raya(st.X(0), st.Y(0), st.X(D.x.length - 1), st.Y(0)) +
            raya(st.X(0), st.Y(n), st.X(D.x.length - 1), st.Y(n));
          s += `<path class="b" d="M${D.gana.map((v, i) => `${st.X(i).toFixed(1)} ${st.Y(v).toFixed(1)}`).join('L')}"/>`;
          D.x.forEach((x, i) => {
            s += txt(st.X(i), st.Y(0) + 24, num(x), { a: 'middle' });
            if (z.grande || i === st.j)
              s += txt(st.X(i) + (i > 3 ? 0 : 12), st.Y(D.gana[i]) + (i > 3 ? -18 : 6), D.gana[i], {
                a: i > 3 ? 'middle' : 'start',
                c: 'g',
              });
          });
          return (
            s +
            (z.grande
              ? txt(
                  (st.X(0) + st.X(D.x.length - 1)) / 2,
                  st.Y(0) + 48,
                  'futuros que imagina antes de cada movimiento',
                  { a: 'middle' },
                )
              : '')
          );
        },
        dice(i, st) {
          return i >= n
            ? `${num(D.x[i - n])} futuros<br><b>${D.gana[i - n]} de ${n}</b> ganadas`
            : '';
        },
        pie: 'Relleno, ganada. Contorno, perdida. A la izquierda se ve cuántas gana, no cuáles.',
        tabla: tabD,
      });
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
          t: 'Esta es la que se le escapó.',
          p: 'Un minuto rondándola sin cerrar. Se ve a seis veces su velocidad.',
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
                R.tE = 1;
                R.forma();
              },
            },
          ],
          forma(z, st) {
            const L = ancha()
                ? [innerWidth * 0.46, 96, innerWidth - 80, innerHeight - 60]
                : [z.x0, z.y0, z.x1, z.y1],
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
                pon(i++, q[0], q[1], s * 0.16, 'fondo', 0.9);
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
                  c ? st.s * 0.14 : st.s * (u < 3 ? 0.4 : 0.34),
                  u < 3 ? 'con' : 'sin',
                  c ? Math.max(0, 0.5 - c * 0.034) : 1,
                );
              }
          },
          ejes(z, st) {
            return '';
          },
          tabla: tabD,
        });
      }
      viva(
        'decide',
        'Antes de moverse, imagina.',
        'Corre la mitad que tú. Quítale la imaginación e intenta que te coja.',
      );
    }

    // ================= todas =================
    const conEx = ['crece', 'cuerpo', 'dibujo', 'decide'].filter(
      (n) => DT[n]?.fuentes || DT[n]?.hitos,
    );
    escena({
      id: 'cierre',
      lado: 1,
      t: 'Repite el examen tú.',
      p: 'Con casos que no ha visto, calculados en tu aparato. Al cargar la página ya está todo aquí: puedes quitar internet y sigue.',
      html: '<ul class="exa"></ul>',
      monta(a, st) {
        st.hechas = 0;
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
          .map((n) => `<li data-n="${n}"><span>${O.NOMBRE[n]}</span><b></b></li>`)
          .join('');
        if (q.length) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'bot';
          b.textContent = 'Empezar el examen';
          a.querySelector('.mandos').append(b);
          let va = null;
          b.addEventListener('click', async () => {
            if (va) {
              va.corta?.();
              va = null;
              b.textContent = 'Empezar el examen';
              return;
            }
            b.textContent = 'Parar';
            st.hechas = 0;
            for (const n of q) {
              const li = u.querySelector(`[data-n=${n}]`),
                o = li.lastChild;
              li.dataset.va = 1;
              o.textContent = '…';
              if (O.secs[n] && !(await O.espera(O.monta(n), 9000))) {
                o.textContent = 'no ha podido cargar';
                continue;
              }
              try {
                const base = st.hechas,
                  pinta = (r) => {
                    const c = r.con,
                      s = r.sin;
                    o.innerHTML =
                      r.unidad && !Number.isInteger(c.bien)
                        ? `${num(c.bien, 2)} ${esc(r.unidad)}`
                        : `${num(c.bien)} de ${num(c.hechos)}${s?.hechos ? `. Sin su ingeniería, ${num(s.bien)} de ${num(s.hechos)}` : ''}`;
                    st.hechas = base + c.hechos + (s?.hechos || 0);
                    R.forma();
                  };
                va = O.pieza(n).examen(pinta);
                const r = await va.fin;
                if (!va) return;
                pinta(r);
                if (r.pregunta) li.firstChild.textContent = r.pregunta;
              } catch (e) {
                o.textContent = 'no ha podido terminar';
              }
              delete li.dataset.va;
            }
            va = null;
            b.textContent = 'Repetirlo';
          });
        }
        const f = [...new Set(conEx.flatMap((n) => DT[n].fuentes || []))];
        a.querySelector('.txt').insertAdjacentHTML(
          'beforeend',
          `<div class="mandos"><button type="button" class="bot leve cr">De quién son las ideas de base</button></div>`,
        );
        a.querySelector('.cr').addEventListener('click', () =>
          R.panel({
            tabla: () =>
              `<h3>De quién son las ideas de base</h3><ul>${f.map((x) => `<li>${esc(x)}</li>`).join('')}<li>Autómatas celulares neuronales: Mordvintsev y otros, «Growing Neural Cellular Automata» (Distill, 2020).</li></ul><p>El entrenamiento, los programas, los exámenes y la obra son de Ercel.</p>`,
          }),
        );
      },
      forma(z, st) {
        const d = O.placas,
          n = 5200,
          r = ancha()
            ? Math.min(innerWidth * 0.27, innerHeight * 0.4)
            : Math.min(innerWidth * 0.4, (z.y1 - z.y0) * 0.48),
          cx = ancha() ? innerWidth * 0.7 : innerWidth / 2,
          cy = ancha() ? innerHeight * 0.52 : z.y1 - r - 6;
        const h = Math.min(n, Math.round(((st.hechas || 0) * n) / 600));
        for (let i = 0; i < n; i++) {
          const k = i * 12 * 4,
            t = (d[k] + 1) / 2;
          pon(
            i,
            cx + d[k] * r,
            cy - d[k + 1] * r,
            r * 0.0125,
            i < h ? 'tuya' : [0.13 - 0.12 * t, 0.42 - 0.32 * t, 0.62 - 0.1 * t],
            i < h ? 1 : st.hechas ? 0.55 : 1,
          );
        }
        return n;
      },
    });
  }
}
