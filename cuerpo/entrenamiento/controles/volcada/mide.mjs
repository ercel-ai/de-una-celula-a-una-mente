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
if (parte === 'levanta') fs.writeFileSync(salida, JSON.stringify(Object.fromEntries(await Promise.all((process.argv[4] || 'red').split(',').map(async (n) => [n, await levanta(F, n === 'red_sin' ? { nervio: 0 } : {})])))));
