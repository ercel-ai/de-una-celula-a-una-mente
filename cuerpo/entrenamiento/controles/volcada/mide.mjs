// Se añade al final de datos.mjs (lo hace mide.sh) y usa sus mismos cuerpos y su misma física.
//   node datos.mjs salida.json levanta [quién,...]
//     quién: red; red_sin, la misma sin mensajes; o nombre:pesos.bin, otra
// Empieza volcada: 6 segundos para levantarse y arrancar, y 10 midiendo. De cada cuerpo, a qué
// velocidad va y cuánto rato está de pie.
// De pie es lo contrario de «por el suelo» en datos.mjs: el centro a 25 centímetros o más y la
// espalda hacia arriba.
async function mideLevantarse(red, opciones) {
  const c = await abre(red, { sorteados: true, lotes: MUCHOS, volcada: true, ...opciones });
  c.anda(6 * TICS);
  const antes = c.centros();
  const ticsDePie = antes.map(() => 0);
  c.anda(10 * TICS, () =>
    c.centros().forEach(({ z, espalda }, i) => {
      if (z >= 0.25 && espalda >= 0.3) ticsDePie[i]++;
    }),
  );
  return {
    velocidad: velocidades(antes, c.centros(), 10).map(dosDecimales),
    de_pie: ticsDePie.map((tics) => dosDecimales(tics / (10 * TICS))),
  };
}

if (parte === 'levanta') {
  const todo = {};
  for (const quien of (process.argv[4] || 'red').split(',')) {
    const [nombre, fichero] = quien.split(':');
    const red = fichero ? leeRed(fichero).pesos : redFinal;
    todo[nombre] = await mideLevantarse(red, nombre === 'red_sin' ? { nervio: 0 } : {});
  }
  fs.writeFileSync(salida, JSON.stringify(todo));
}
