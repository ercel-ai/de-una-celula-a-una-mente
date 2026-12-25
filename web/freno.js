// La misma red de «La que escribe», paso a paso y en este aparato, para una sola letra. Las cuentas
// son las de vida.js (PASO_GLSL, VIDA_GLSL y RELOJ), en JavaScript corriente.
// FRENO(pesos,{H,letra,sem}) -> {x,h,vivas,siembra(semilla),paso(),umbral}. pesos: W1 (48xH), b1
// (H), W2 (Hx16) y los H de cada letra. h: lo que aprieta el freno en cada célula; x: 16 números
// por célula, el primero es su luz.
window.FRENO = (P, { H = 128, S = 40, g, sem, n = 59 }) => {
  const R = S + 2,
    C = 16,
    W1 = P.subarray(0, 48 * H),
    b = new Float32Array(H),
    W2 = P.subarray(49 * H, 49 * H + 16 * H),
    X = new Float32Array(R * R * C),
    h = new Float32Array(R * R),
    d = new Float32Array(R * R * C),
    re = new Uint8Array(R * R),
    r2 = new Uint8Array(R * R),
    an = new Float32Array(R * R),
    pre = new Uint8Array(R * R),
    y = new Float32Array(48),
    z = new Float32Array(H);
  const base = P[48 * H + n];
  for (let i = 0; i < H; i++) b[i] = P[48 * H + i] + g[i];
  let s = 1,
    t = 0;
  const az = () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return s >>> 0;
  };
  const viva = (o) => {
    let k = 0;
    for (let i = 1; i <= S; i++)
      for (let j = 1; j <= S; j++) {
        const q = i * R + j;
        let m = 0;
        for (let a = -R; a <= R; a += R)
          for (let c = -1; c < 2; c++) m = Math.max(m, X[(q + a + c) * C]);
        o[q] = m > 0.1 ? 1 : 0;
        k += o[q];
      }
    return k;
  };
  const E = {
    x: X,
    h,
    re,
    R,
    S,
    C,
    vivas: 0,
    umbral: base,
    base,
    peso: W2[n * 16],
    get t() {
      return t;
    },
    pon(v) {
      E.umbral = v;
      b[n] = v + g[n];
    },
    siembra(q = 1) {
      s = (q * 2654435761) >>> 0 || 1;
      for (let i = 0; i < 9; i++) az();
      X.fill(0);
      h.fill(0);
      re.fill(0);
      an.fill(0);
      t = 0;
      const k = (sem[0] + 1) * R + sem[1] + 1;
      for (let c = 0; c < C; c++) X[k * C + c] = 1;
      re[k] = 90;
      an[k] = 1;
      E.vivas = 1;
    },
    paso() {
      viva(pre);
      for (let i = 1; i <= S; i++)
        for (let j = 1; j <= S; j++) {
          const q = i * R + j;
          h[q] = 0;
          if (!pre[q]) {
            for (let c = 0; c < C; c++) d[q * C + c] = 0;
            continue;
          }
          const o = q * C;
          for (let c = 0; c < C; c++) {
            const a = X[o - R * C - C + c],
              e = X[o - R * C + c],
              f = X[o - R * C + C + c],
              l = X[o - C + c],
              m = X[o + C + c],
              u = X[o + R * C - C + c],
              v = X[o + R * C + c],
              w = X[o + R * C + C + c];
            y[c] = X[o + c];
            y[16 + c] = 0.125 * (2 * m + f + w - 2 * l - a - u);
            y[32 + c] = 0.125 * (2 * v + u + w - 2 * e - a - f);
          }
          // el freno se mira en todas las vivas, calculen o no en este paso
          let f = b[n];
          for (let k = 0; k < 48; k++) f += y[k] * W1[k * H + n];
          h[q] = f > 0 ? f : 0;
          if (!re[q] || !(az() & 1)) {
            for (let c = 0; c < C; c++) d[o + c] = 0;
            continue;
          }
          z.set(b);
          for (let k = 0; k < 48; k++) {
            const v = y[k];
            if (v === 0) continue;
            const w = k * H;
            for (let i2 = 0; i2 < H; i2++) z[i2] += v * W1[w + i2];
          }
          for (let c = 0; c < C; c++) d[o + c] = 0;
          for (let k = 0; k < H; k++) {
            const v = z[k];
            if (v > 0) {
              const w = k * C;
              for (let c = 0; c < C; c++) d[o + c] += v * W2[w + c];
            }
          }
        }
      for (let i = 1; i <= S; i++)
        for (let j = 1; j <= S; j++) {
          const q = (i * R + j) * C;
          if (pre[i * R + j]) for (let c = 0; c < C; c++) X[q + c] += d[q + c];
        }
      const po = (E.po ??= new Uint8Array(R * R));
      E.vivas = viva(po);
      for (let i = 1; i <= S; i++)
        for (let j = 1; j <= S; j++) {
          const q = i * R + j;
          if (!(pre[q] && po[q])) for (let c = 0; c < C; c++) X[q * C + c] = 0;
        }
      // el reloj: recién encendida, o con un salto en su luz, 90 pasos despierta; si no, lo suyo o
      // lo de la vecina más despierta, menos uno
      for (let i = 1; i <= S; i++)
        for (let j = 1; j <= S; j++) {
          const q = i * R + j,
            l = X[q * C];
          if (Math.abs(l - an[q]) > 0.3) {
            r2[q] = 90;
            continue;
          }
          let v = 0;
          for (let a = -R; a <= R; a += R)
            for (let c = -1; c < 2; c++) v = Math.max(v, re[q + a + c]);
          v = Math.max(re[q], v ? v - 1 : 0);
          r2[q] = v ? v - 1 : 0;
        }
      re.set(r2);
      for (let q = 0; q < R * R; q++) an[q] = X[q * C];
      t++;
    },
  };
  E.siembra();
  return E;
};
