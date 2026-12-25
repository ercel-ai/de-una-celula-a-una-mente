// primero la portada, que ya corre; detrás, en orden, las demás piezas. «Los datos» llegan después,
// de fichero en fichero, cuando la película ya anda, o en cuanto alguien los pide
{
  const q = new URL(document.currentScript.src).search,
    b = document.getElementById('b-datos'),
    raiz = document.documentElement,
    trae = (f) =>
      new Promise((r) => {
        const s = document.createElement('script');
        s.src = f + q;
        s.async = false;
        s.onload = s.onerror = r;
        document.body.append(s);
      }),
    datos =
      'dibujo-examen.js objetivos.js escribe-examen.js datos-cuaderno.js datos-crece.js datos-crece-formas.js datos-placas.js datos-uno.js freno.js datos-freno.js datos-cuerpo.js datos-dibujo.js datos-mejora.js datos-google.js datos-decide.js datos-anillo.js datos-presa.js respaldo.js escenas.js'.split(
        ' ',
      );
  const obra = Promise.all(
    'cuerpo.js pesos.js motor.js celula.glsl.js dibujo.js decide-motor.js decide-pesos.js decide-grande.js decide.js uno.js obra.js'
      .split(' ')
      .map(trae),
  );
  if (CALMA.prueba) datos.forEach(trae);
  else {
    let pide = false,
      ya = false,
      avisa;
    const pedido = new Promise((r) => (avisa = r));
    // si se pulsa antes de que hayan llegado, se abren solos al llegar
    b?.addEventListener(
      'click',
      (e) => {
        if (ya) return;
        e.stopImmediatePropagation();
        if (!pide) {
          pide = true;
          CALMA.prisa++;
          raiz.classList.add('trae');
          avisa();
        }
      },
      true,
    );
    (async () => {
      await obra;
      await Promise.race([CALMA.espera(2500), pedido]);
      for (const f of datos) {
        const l = document.createElement('link');
        l.rel = 'preload';
        l.as = 'script';
        l.href = f + q;
        document.head.append(l);
      }
      for (const f of datos) {
        if (!pide) await CALMA.cede();
        await trae(f);
      }
      ya = true;
      if (pide) {
        CALMA.prisa--;
        raiz.classList.remove('trae');
        const f = () => (window.OBRA?.yendo ? setTimeout(f, 200) : window.RESPALDO?.abre());
        f();
      }
    })();
  }
}
