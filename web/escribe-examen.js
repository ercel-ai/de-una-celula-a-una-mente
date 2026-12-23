// Examen de «la que escribe», en el aparato del visitante. Mismo protocolo que examen.cpp y el mismo núcleo (nucleo.h), en WebAssembly.
// Cada caso: una célula crece 100 pasos, se le arranca un disco de radio 4 a 12 en un sitio al azar de la forma, y se la deja sola hasta el paso 2.000.
// Las dos redes reciben la misma herida y la misma semilla de azar.
//
// ESCRIBE_EXAMEN.examen(avisa,{pesosCon,pesosSin,objetivos,segundos,casos,semilla,formas}) -> {fin:Promise,corta()}
//   pesosCon, pesosSin: como RED en red.js ({bloques,b64}), o un Float32Array en el orden W1,b1,W2,genes.
//   objetivos: {S,letras,usadas,sem,mascara}, lo que escribe exporta_examen.py.
//   segundos (13): lo que puede tardar. Mide una décima de segundo lo rápido que va este aparato y con eso fija cuántos casos hace, de 4 a 36.
//   casos: si se da, hace justo esos.
//   medida: qué cuenta como «bien» en el último paso. 'parecido' (de serie): 0,90 o más con la forma, el umbral fijado antes de ver las redes.
//           'lee': se parece más a su letra que a cualquiera de las otras 35. Es más blanda; el resultado dice cuál se ha usado.
// avisa({con:{bien,hechos,total,parecido,seLee},sin:{...},caso}) tras cada caso. fin devuelve lo mismo más {pregunta,unidad,casos}.
//   parecido: media en el último paso. seLee: en cuántos casos lo que queda se parece más a su letra que a cualquiera de las otras 35.
//   caso: {forma,letra,repeticion,herida:{fila,columna,radio},con:{bien,seLee,parecido:{...},dibujos:{...}},sin:{...}}
//   dibujos.antes | herida | curada | final: {alfa,tono}, dos Uint8Array de 40x40 (0 a 255). parecido lleva las mismas claves.
{
  const MOTOR =
      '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',
    OPS_PAR = 11812596267 /*multiplicaciones medias de un caso con las dos redes, medidas en el examen grande*/,
    UMBRAL = 0.9,
    PASOS = { antes: 100, curada: 100, final: 1800 };
  const trabajo = () => {
    // esto se ejecuta dentro del Worker
    const deB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
    const reales = (p) => {
      if (p.length) return p;
      const q = new Int16Array(deB64(p.b64).buffer),
        r = new Float32Array(q.length);
      let o = 0;
      for (const [n, e] of p.bloques) {
        for (let i = 0; i < n; i++) r[o + i] = q[o + i] * e;
        o += n;
      }
      return r;
    };
    onmessage = async ({
      data: {
        motor,
        con,
        sin,
        ob,
        umbral,
        pasos,
        segundos,
        casos,
        semilla,
        formas,
        opsPar,
        medida,
      },
    }) => {
      try {
        const {
            instance: { exports: m },
          } = await WebAssembly.instantiate(deB64(motor)),
          n = ob.S * ob.S,
          bits = deB64(ob.mascara);
        [con, sin].forEach((p, k) => {
          const r = reales(p);
          new Float32Array(m.memory.buffer, m.pesos(k), r.length).set(r);
        });
        let s = semilla >>> 0;
        const azar = () => {
          s = (s + 0x6d2b79f5) | 0;
          let t = Math.imul(s ^ (s >>> 15), 1 | s);
          t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
        const orden = [...(formas || ob.usadas)];
        if (!formas)
          for (let i = orden.length - 1; i > 0; i--) {
            const j = (azar() * (i + 1)) | 0;
            [orden[i], orden[j]] = [orden[j], orden[i]];
          }
        const inicio = performance.now(),
          foto = () => {
            const d = new Uint8Array(m.memory.buffer, m.dibujo(), 2 * n);
            return { alfa: d.slice(0, n), tono: d.slice(n) };
          };
        const masParecida = (a) => {
          let k = -1,
            p = -1;
          ob.usadas.forEach((l, u) => {
            let y = 0,
              o = 0;
            for (let j = 0; j < n; j++) {
              const b = u * n + j,
                t = (bits[b >> 3] >> (b & 7)) & 1,
                v = a[j] > 127 ? 1 : 0;
              y += t & v;
              o += t | v;
            }
            const q = o ? y / o : 0;
            if (q > p) {
              p = q;
              k = l;
            }
          });
          return k;
        };
        let total = casos,
          ops = 0;
        if (!total) {
          const l = ob.usadas[0];
          m.empieza(...ob.sem[l], 1, l, 0);
          m.anda(0, l, 60);
          let c = 0;
          const a = performance.now();
          while (performance.now() - a < 120) c += m.anda(0, l, 10);
          total = Math.max(
            4,
            Math.min(
              36,
              Math.floor(
                (segundos * 0.9) / (opsPar / (((c * 8192) / (performance.now() - a)) * 1e3)),
              ),
            ),
          );
        }
        for (let i = 0; i < total; i++) {
          const forma = orden[i % orden.length],
            repeticion = (i / orden.length) | 0,
            u = ob.usadas.indexOf(forma),
            f = new Uint8Array(m.memory.buffer, m.forma(), n);
          for (let j = 0; j < n; j++) {
            const b = u * n + j;
            f[j] = (bits[b >> 3] >> (b & 7)) & 1;
          }
          const caso = { forma, letra: [...ob.letras][forma], repeticion };
          ['con', 'sin'].forEach((red, k) => {
            const parecido = {},
              dibujos = {},
              mira = (q) => {
                parecido[q] = m.mide();
                dibujos[q] = foto();
              };
            m.empieza(ob.sem[forma][0], ob.sem[forma][1], semilla >>> 0, forma, repeticion);
            ops += m.anda(k, forma, pasos.antes);
            mira('antes');
            m.hiere();
            mira('herida');
            caso.herida = { fila: m.donde(0), columna: m.donde(1), radio: m.donde(2) };
            ops += m.anda(k, forma, pasos.curada);
            mira('curada');
            ops += m.anda(k, forma, pasos.final);
            mira('final');
            const seLee = masParecida(dibujos.final.alfa) === forma;
            caso[red] = {
              bien: medida === 'lee' ? seLee : parecido.final >= umbral,
              seLee,
              parecido,
              dibujos,
            };
          });
          const t = (performance.now() - inicio) / 1000;
          if (!casos && t > segundos * 1.1) total = i + 1; // si el aparato se ha frenado a medias, acaba aquí y lo dice
          postMessage({ caso, total, ops: ops * 8192, t });
        }
        postMessage({ ya: true });
      } catch (e) {
        postMessage({ error: String(e) });
      }
    };
  };
  const examen = (
    avisa,
    {
      pesosCon,
      pesosSin,
      objetivos,
      segundos = 13,
      casos = 0,
      semilla = (Math.random() * 2 ** 32) >>> 0,
      formas = null,
      medida = 'parecido',
    } = {},
  ) => {
    const url = URL.createObjectURL(new Blob([`(${trabajo})()`], { type: 'text/javascript' })),
      w = new Worker(url),
      lista = [],
      suma = (red) => ({
        bien: lista.filter((c) => c[red].bien).length,
        hechos: lista.length,
        seLee: lista.filter((c) => c[red].seLee).length,
        parecido: lista.length
          ? lista.reduce((a, c) => a + c[red].parecido.final, 0) / lista.length
          : 0,
      });
    let total = 0,
      ops = 0,
      acaba,
      rompe,
      vivo = true;
    const fin = new Promise((a, b) => {
      acaba = a;
      rompe = b;
    });
    const estado = () => ({ con: { ...suma('con'), total }, sin: { ...suma('sin'), total } });
    const cierra = () => {
      if (!vivo) return;
      vivo = false;
      w.terminate();
      URL.revokeObjectURL(url);
      acaba({
        ...estado(),
        pregunta:
          medida === 'lee'
            ? 'Le arrancas un trozo y la dejas sola. ¿Sigue siendo la misma letra 1.900 pasos después?'
            : 'Le arrancas un trozo y la dejas sola. ¿Está como el original 1.900 pasos después?',
        unidad:
          medida === 'lee'
            ? 'formas que aún se parecen más a la suya que a otra'
            : 'formas con un parecido de 0,90 o más',
        medida,
        umbral: UMBRAL,
        semilla,
        ops,
        casos: lista,
      });
    };
    w.onerror = (e) => {
      vivo = false;
      w.terminate();
      rompe(new Error(e.message || 'el examen no ha podido empezar'));
    };
    w.onmessage = ({ data: d }) => {
      if (!vivo) return;
      if (d.error) {
        vivo = false;
        w.terminate();
        URL.revokeObjectURL(url);
        return rompe(new Error(d.error));
      }
      if (d.ya) return cierra();
      lista.push(d.caso);
      total = d.total;
      ops = d.ops;
      avisa && avisa({ ...estado(), caso: d.caso });
    };
    w.postMessage({
      motor: MOTOR,
      con: pesosCon,
      sin: pesosSin,
      ob: objetivos,
      umbral: UMBRAL,
      pasos: PASOS,
      segundos,
      casos,
      semilla,
      formas,
      opsPar: OPS_PAR,
      medida,
    });
    return { fin, corta: cierra };
  };
  window.ESCRIBE_EXAMEN = { examen, UMBRAL };
}
