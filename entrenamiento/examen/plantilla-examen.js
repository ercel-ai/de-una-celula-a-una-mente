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
      '@@WASM@@',
    OPS_PAR = @@OPS@@ /*multiplicaciones medias de un caso con las dos redes, medidas en el examen grande*/,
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
