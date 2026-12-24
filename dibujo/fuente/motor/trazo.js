// De los trazos crudos del visitante a las fichas de la red
// trazos: [[[x,y],[x,y],...],...] o [[{x,y},...],...], en coordenadas 0..256 del lienzo de la red
// Devuelve un Float32Array x,y,pluma seguidos (pluma 1 = primer punto de un trazo), listo para el
// mensaje «prefijo»
// tol: tolerancia de Ramer-Douglas-Peucker · max: tope de puntos (si no caben, sube la tolerancia)
// · abierto: el último trazo aún se está dibujando
function fichasDeTrazos(trazos, { tol = 1.4, max = 120, abierto = false } = {}) {
  const limpios = [];
  for (const t of trazos) {
    const r = [];
    for (const p of t) {
      let x = +(p.x ?? p[0]),
        y = +(p.y ?? p[1]);
      if (!(x === x && y === y)) continue;
      x = Math.min(255.99, Math.max(0, x));
      y = Math.min(255.99, Math.max(0, y));
      const u = r[r.length - 1];
      if (!u || Math.hypot(x - u[0], y - u[1]) >= 0.5) r.push([x, y]);
    }
    if (r.length) limpios.push(r);
  }
  for (let e = tol; ; e *= 1.25) {
    const o = [];
    limpios.forEach((t, i) => {
      const s = simplifica(t, e);
      if (s.length === 1 && !(abierto && i === limpios.length - 1))
        s.push([Math.min(255.99, s[0][0] + 1.5), s[0][1]]); // un toque suelto: un guion mínimo
      s.forEach((p, k) => o.push(p[0], p[1], k ? 0 : 1));
    });
    if (o.length <= 3 * max || e > 40)
      return Float32Array.from(o.length > 3 * max ? o.slice(0, 3 * max) : o);
  }
}
// Ramer-Douglas-Peucker sin recursión; distancia al segmento (no a la recta), para que valga
// también en trazos cerrados
function simplifica(p, tol) {
  const n = p.length;
  if (n < 3) return p.slice();
  const si = new Uint8Array(n),
    pila = [0, n - 1];
  si[0] = si[n - 1] = 1;
  while (pila.length) {
    const b = pila.pop(),
      a = pila.pop();
    let m = 0,
      k = -1;
    const [ax, ay] = p[a],
      dx = p[b][0] - ax,
      dy = p[b][1] - ay,
      l = dx * dx + dy * dy;
    for (let i = a + 1; i < b; i++) {
      const ux = p[i][0] - ax,
        uy = p[i][1] - ay,
        t = l ? Math.max(0, Math.min(1, (ux * dx + uy * dy) / l)) : 0,
        d = (ux - t * dx) ** 2 + (uy - t * dy) ** 2;
      if (d > m) {
        m = d;
        k = i;
      }
    }
    if (m > tol * tol) {
      si[k] = 1;
      pila.push(a, k, k, b);
    }
  }
  return p.filter((_, i) => si[i]);
}
if (typeof module !== 'undefined') module.exports = { fichasDeTrazos, simplifica };
