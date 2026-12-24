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
    OPS_PAR = 5880606190 /*multiplicaciones medias de un caso con las dos redes, medidas en el examen grande*/,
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
