// Se añade al final de datos.mjs (lo hace mide.sh) y usa sus mismos cuerpos y su misma física.
// Empieza volcada: 6 segundos para levantarse y arrancar, y 10 midiendo. De cada cuerpo, a qué velocidad va y cuánto rato está de pie.
// De pie es lo contrario de «por el suelo» en datos.mjs: el centro a 25 centímetros o más y la espalda hacia arriba.
async function levanta(red, o) {
  const c = await abre(red, { azarFormas: true, r: 48, volcada: true, ...o });
  c.anda(180);
  const antes = c.lee();
  const pie = antes.map(() => 0);
  c.anda(300, () => c.lee().forEach((p, i) => (pie[i] += p.z >= 0.25 && p.up >= 0.3)));
  return { velocidad: vel(antes, c.lee(), 10).map(red2), de_pie: pie.map((n) => red2(n / 300)) };
}
// quién: red, red_sin (la misma, sin mensajes) o nombre:pesos.bin
if (parte === 'levanta') {
  const todo = {};
  for (const q of (process.argv[4] || 'red').split(',')) {
    const [nombre, pesos] = q.split(':');
    todo[nombre] = await levanta(pesos ? lee(pesos).w : F, nombre === 'red_sin' ? { nervio: 0 } : {});
  }
  fs.writeFileSync(salida, JSON.stringify(todo));
}
