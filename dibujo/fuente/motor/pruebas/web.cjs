// Prueba del trabajador real en Chromium: protocolo, cancelación, mapa, atención y velocidad a través de mensajes
const { chromium } = require('/opt/node22/lib/node_modules/playwright'),
  fs = require('fs'),
  R = __dirname + '/..';
const NT = +(process.argv[2] || 1),
  RAM = +(process.argv[3] || 32),
  TRAB = +(process.argv[4] || 400);
(async () => {
  const b = await chromium.launch(),
    p = await b.newPage();
  p.on('console', (m) => console.log(m.text()));
  p.on('pageerror', (e) => console.log('ERROR', e.message));
  const t = (f) => fs.readFileSync(R + '/' + f, 'utf8');
  await p.setContent(
    "<script type='text/plain' id='trabajador'>" +
      t('trabajador.js') +
      '</script><script>' +
      t('pesos.js') +
      '</script><script>' +
      t('wasm.js') +
      '</script><script>' +
      t('trazo.js') +
      '</script>',
  );
  await p.evaluate(
    async ({ NT, RAM, TRAB }) => {
      const url = URL.createObjectURL(
        new Blob([document.getElementById('trabajador').textContent], { type: 'text/javascript' }),
      );
      const di = (...a) => console.log(...a),
        ahora = () => performance.now();
      const T = Array.from({ length: NT }, () => {
        const w = new Worker(url);
        w.esp = [];
        w.onmessage = (e) => {
          if (e.data.tipo === 'error') di('ERROR del trabajador', JSON.stringify(e.data));
          w.oye && w.oye(e.data);
          w.esp = w.esp.filter((q) => !(q[0](e.data) && (q[1](e.data), 1)));
        };
        w.onerror = (e) => di('ERROR', e.message);
        w.espera = (f) =>
          new Promise((r) => w.esp.push([typeof f === 'string' ? (d) => d.tipo === f : f, r]));
        return w;
      });
      let a = ahora();
      T.forEach((w) =>
        w.postMessage({ tipo: 'iniciar', pesos: RED_DIBUJO.datos, wasm: WASM_DIBUJO, ramas: RAM }),
      );
      const L = await Promise.all(T.map((w) => w.espera('listo')));
      di('listo en', (ahora() - a).toFixed(0), 'ms', JSON.stringify(L[0]));
      const crudo = [[]];
      for (let i = 0; i <= 200; i++)
        crudo[0].push([
          128 + 60 * Math.cos((i / 200) * 6.283),
          110 + 60 * Math.sin((i / 200) * 6.283),
        ]);
      const fich = fichasDeTrazos(crudo);
      di('círculo de 201 muestras ->', fich.length / 3, 'puntos');
      a = ahora();
      T.forEach((w) => w.postMessage({ tipo: 'prefijo', v: 1, puntos: fich }));
      const C = await T[0].espera('clases');
      const nom = RED_DIBUJO.ES;
      const top = [...C.probs.keys()]
        .sort((x, y) => C.probs[y] - C.probs[x])
        .slice(0, 5)
        .map((i) => nom[i] + ' ' + (100 * C.probs[i]).toFixed(1) + '%');
      di(
        'prefijo: ida y vuelta',
        (ahora() - a).toFixed(1),
        'ms; en el trabajador',
        C.ms.toFixed(1),
        'ms; n',
        C.n,
        'nuevas',
        C.nuevas,
        top.join(', '),
      );
      const p2 = Float32Array.from([...fich, 40, 40, 1, 60, 60, 0]);
      T[0].postMessage({ tipo: 'prefijo', v: 2, puntos: p2 });
      const C2 = await T[0].espera('clases');
      di('prefijo con 2 puntos más: nuevas', C2.nuevas, 'ms', C2.ms.toFixed(2));
      T[0].postMessage({ tipo: 'prefijo', v: 3, puntos: fich });
      await T[0].espera('clases');
      // velocidad por mensajes
      let pts = 0,
        fin = 0,
        men = 0,
        mxhueco = 0,
        ult = 0,
        n0 = 0;
      const ids = new Set();
      const todos = T.map((w) => w.espera('libre'));
      T.forEach(
        (w) =>
          (w.oye = (d) => {
            if (d.tipo === 'puntos') {
              men++;
              pts += d.datos.length / 5;
              fin += d.fines.length;
              d.fines.forEach((f) => ids.add(f.id));
              const u = ahora();
              if (ult) mxhueco = Math.max(mxhueco, u - ult);
              ult = u;
            }
          }),
      );
      a = ahora();
      T.forEach((w, k) => {
        const tr = [];
        for (let i = k; i < TRAB; i += NT)
          tr.push({ id: i, clase: i % 256, semilla: i, temp: 1, minp: 0.03 });
        w.postMessage({ tipo: 'imagina', trabajos: tr });
      });
      const lib = await Promise.all(todos);
      const ms = ahora() - a;
      const F = lib.reduce((s, d) => s + d.fichas, 0);
      di(
        `${NT} trabajador(es) x ${RAM} ramas: ${TRAB} dibujos en ${ms.toFixed(0)} ms, ${((F / ms) * 1000).toFixed(0)} fichas/s, ${((TRAB / ms) * 1000).toFixed(0)} dibujos/s; avisos de fin ${fin} (${ids.size} distintos), puntos ${pts}, mensajes ${men}, mayor espera entre mensajes ${mxhueco.toFixed(0)} ms`,
      );
      // interrupción: con la máquina llena, cuánto tarda en contestar a un prefijo nuevo
      const re = [];
      for (let k = 0; k < 12; k++) {
        T[0].postMessage({
          tipo: 'imagina',
          trabajos: Array.from({ length: 200 }, (_, i) => ({
            id: 1e6 + k * 1000 + i,
            clase: i,
            semilla: i,
          })),
        });
        await new Promise((r) => setTimeout(r, 60));
        const q = fich.slice(0, 3 * (8 + k));
        const e = T[0].espera((d) => d.tipo === 'clases' && d.v === 100 + k);
        const x = ahora();
        T[0].postMessage({ tipo: 'prefijo', v: 100 + k, puntos: q });
        await e;
        re.push(ahora() - x);
      }
      re.sort((x, y) => x - y);
      di(
        'interrumpir con prefijo nuevo: mediana',
        re[6].toFixed(1),
        'ms, máx',
        re[11].toFixed(1),
        'ms',
      );
      // mapa y atención
      T[0].postMessage({ tipo: 'prefijo', v: 200, puntos: fich });
      await T[0].espera('clases');
      a = ahora();
      T[0].postMessage({ tipo: 'mapa', pedido: 1, k: 4 });
      let M = await T[0].espera('mapa');
      di(
        'mapa de 4 clases:',
        (ahora() - a).toFixed(1),
        'ms; suma',
        M.datos.reduce((x, y) => x + y, 0).toFixed(5),
        '+ fin',
        M.fin.toFixed(5),
        'clases',
        M.clases.map((c) => nom[c]).join('/'),
      );
      T[0].postMessage({
        tipo: 'imagina',
        trabajos: [
          { id: 7, clase: 3, semilla: 5, atencion: true },
          ...Array.from({ length: 60 }, (_, i) => ({ id: 100 + i, clase: i, semilla: i })),
        ],
      });
      const pa = await T[0].espera((d) => d.tipo === 'puntos' && d.atenciones);
      const A = pa.atenciones[0];
      di(
        'atención de la rama 7: pesos',
        A.pesos.length,
        'suma',
        A.pesos.reduce((x, y) => x + y, 0).toFixed(5),
      );
      T[0].postMessage({ tipo: 'mapa', pedido: 2, id: 7 });
      T[0].postMessage({ tipo: 'atencion', id: 7 });
      const at = await T[0].espera('atencion');
      M = await T[0].espera((d) => d.tipo === 'mapa' && d.pedido === 2);
      di(
        'mapa de la rama viva: suma',
        M.datos ? (M.datos.reduce((x, y) => x + y, 0) + M.fin).toFixed(5) : '(ya acabada)',
        '| atención a petición',
        at.pesos && at.pesos.length,
      );
      T[0].postMessage({ tipo: 'cancela', ids: [7] });
      T[0].postMessage({ tipo: 'cancela' });
      await T[0].espera('libre');
      // misma semilla, mismo dibujo, sin importar la compañía
      const uno = async (extra) => {
        const r = [];
        T[0].oye = (d) => {
          if (d.tipo === 'puntos')
            for (let i = 0; i < d.datos.length; i += 5)
              if (d.datos[i] === 9) r.push(...d.datos.slice(i + 1, i + 5));
        };
        const l = T[0].espera('libre');
        T[0].postMessage({
          tipo: 'imagina',
          trabajos: [
            ...Array.from({ length: extra }, (_, i) => ({ id: 50 + i, clase: i, semilla: i })),
            { id: 9, clase: 20, semilla: 77 },
          ],
        });
        await l;
        return r.join();
      };
      const r1 = await uno(0),
        r2 = await uno(90);
      di('misma semilla sola o en compañía:', r1 === r2 && r1.length > 0);
      // prefijo vacío
      T[0].postMessage({ tipo: 'prefijo', v: 300, puntos: [] });
      const v = await T[0].espera('clases');
      const r3 = await uno(5);
      di('prefijo vacío: n', v.n, 'dibujo de', r3.split(',').length / 4, 'puntos');
    },
    { NT, RAM, TRAB },
  );
  await b.close();
})();
