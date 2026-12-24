// Examen de «la que escribe», en el aparato del visitante. Mismo protocolo que examen.cpp y el
// mismo núcleo (nucleo.h), en WebAssembly.
// Cada caso: una célula crece 100 pasos, se le arranca un disco de radio 4 a 12 en un sitio al azar
// de la forma, y se la deja sola hasta el paso 2.000.
// Las dos redes reciben la misma herida y la misma semilla de azar. La nuestra se duerme al acabar
// (la regla del reloj de vida.js); la otra, no.
//
// ESCRIBE_EXAMEN.examen(avisa,{pesosCon,pesosSin,objetivos,segundos,casos,semilla,formas}) ->
// {fin:Promise,corta()}
// pesosCon, pesosSin: como RED en red.js ({bloques,b64}), o un Float32Array en el orden
// W1,b1,W2,genes.
//   objetivos: {S,letras,usadas,sem,mascara}, lo que escribe exporta_examen.py.
// segundos (13): lo que puede tardar. Mide una décima de segundo lo rápido que va este aparato y
// con eso fija cuántos casos hace, de 4 a 72.
//   casos: si se da, hace justo esos.
// medida: qué cuenta como «bien» en el último paso. 'parecido' (de serie): 0,90 o más con la forma,
// el umbral fijado antes de ver las redes.
// 'lee': se parece más a su letra que a cualquiera de las otras 35. Es más blanda; el resultado
// dice cuál se ha usado.
// avisa({con:{bien,hechos,total,parecido,seLee},sin:{...},caso}) tras cada caso. fin devuelve lo
// mismo más {pregunta,unidad,casos}.
// parecido: media en el último paso. seLee: en cuántos casos lo que queda se parece más a su letra
// que a cualquiera de las otras 35.
// caso:
// {forma,letra,repeticion,herida:{fila,columna,radio},con:{bien,seLee,parecido:{...},dibujos:{...}},sin:{...}}
// dibujos.antes | herida | curada | final: {alfa,tono}, dos Uint8Array de 40x40 (0 a 255). parecido
// lleva las mismas claves.
{
  const MOTOR =
      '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',
    OPS_PAR = 5886412227 /*multiplicaciones medias de un caso con las dos redes, medidas en el examen grande*/,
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
          m.duerme(0);
          m.empieza(...ob.sem[l], 1, l, 0);
          m.anda(0, l, 60);
          let c = 0;
          const a = performance.now();
          while (performance.now() - a < 120) c += m.anda(0, l, 10);
          total = Math.max(
            4,
            Math.min(
              72,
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
            m.duerme(k ? 0 : 1);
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
          // si el aparato se ha frenado a medias, acaba aquí y lo dice
          if (!casos && t > segundos * 1.1) total = i + 1;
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
