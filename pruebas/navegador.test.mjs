// La que escribe corre en la página dentro de la tarjeta gráfica, en GLSL. Aquí se saca ese mismo
// programa de web/vida.js, se ejecuta en un navegador y se compara, célula a célula, con la red
// calculada con números corrientes. Hace falta Playwright con Chromium: si no está, la prueba se
// salta.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { b64, constante, desempaca, texto } from './comun.mjs';

let chromium = null;
try {
  ({ chromium } = createRequire(import.meta.url)('playwright'));
} catch {
  /* se salta */
}

const RED = constante('web/red.js', 'RED');
const { S, H } = RED;
const C = 16;
const w = desempaca(b64(RED.b64), RED.bloques);
const W1 = w.subarray(0, 48 * H);
const b1 = w.subarray(48 * H, 49 * H);
const W2 = w.subarray(49 * H, 49 * H + H * C);
const G = w.subarray(49 * H + H * C);

/** El sorteo del programa de la tarjeta: a qué células les toca descansar. */
function h3(x, y, z) {
  const m = (a, b) => Math.imul(a, b) >>> 0;
  [x, y, z] = [x, y, z].map((v) => (m(v, 1664525) + 1013904223) >>> 0);
  const mezcla = () => {
    x = (x + m(y, z)) >>> 0;
    y = (y + m(z, x)) >>> 0;
    z = (z + m(x, y)) >>> 0;
  };
  mezcla();
  [x, y, z] = [x, y, z].map((v) => (v ^ (v >>> 16)) >>> 0);
  x = (x + m(y, z)) >>> 0;
  y = (y + m(z, x)) >>> 0;
  return (x + y) >>> 0;
}

/** Por seguridad, la página no deja que lo que guarda cada célula pase de este tope. El entrenador no lo tiene. */
const TOPE = +texto('web/vida.js').match(/clamp\(texelFetch\(x0, ?c, ?0\), ?-([\d.]+),/)[1];
let mayor = 0; // lo más que llega a guardar una célula sin tope

/** Un paso de la red sobre la hoja `x` (S x S x 16), con el mismo sorteo que la tarjeta. */
function paso(x, letra, azar) {
  const de = (c, i, j) => (i < 0 || j < 0 || i >= S || j >= S ? 0 : x[(j * S + i) * C + c]);
  const viva = (h, i, j) => {
    let v = 0;
    for (let b = Math.max(0, j - 1); b <= Math.min(S - 1, j + 1); b++)
      for (let a = Math.max(0, i - 1); a <= Math.min(S - 1, i + 1); a++)
        v = Math.max(v, h[(b * S + a) * C]);
    return v > 0.1;
  };
  const y = new Float32Array(x.length);
  for (let j = 0; j < S; j++)
    for (let i = 0; i < S; i++) {
      if (!viva(x, i, j)) continue;
      const k = (j * S + i) * C;
      y.set(x.subarray(k, k + C), k);
      if (!(h3(j, i, (azar + 7) >>> 0) & 1)) continue;
      const ve = [];
      for (let c = 0; c < C; c++) {
        ve[c] = de(c, i, j);
        ve[c + 16] =
          (de(c, i + 1, j - 1) +
            2 * de(c, i + 1, j) +
            de(c, i + 1, j + 1) -
            de(c, i - 1, j - 1) -
            2 * de(c, i - 1, j) -
            de(c, i - 1, j + 1)) /
          8;
        ve[c + 32] =
          (de(c, i - 1, j + 1) +
            2 * de(c, i, j + 1) +
            de(c, i + 1, j + 1) -
            de(c, i - 1, j - 1) -
            2 * de(c, i, j - 1) -
            de(c, i + 1, j - 1)) /
          8;
      }
      for (let q = 0; q < H; q++) {
        let h = b1[q] + G[letra * H + q];
        for (let e = 0; e < 48; e++) h += ve[e] * W1[e * H + q];
        if (h > 0) for (let c = 0; c < C; c++) y[k + c] += h * W2[q * C + c];
      }
    }
  const z = new Float32Array(y);
  for (let j = 0; j < S; j++)
    for (let i = 0; i < S; i++) if (!viva(y, i, j)) z.fill(0, (j * S + i) * C, (j * S + i + 1) * C);
  for (const v of z) mayor = Math.max(mayor, Math.abs(v));
  return z;
}

/** Saca de web/vida.js los dos programas de la red, tal como se compilan. */
function programas() {
  const v = texto('web/vida.js');
  const cual = (n) => v.match(new RegExp(`const ${n} ?= ?(\`[\\s\\S]*?\`);`))[1];
  const HV = H / 4;
  return new Function(
    'H',
    'HV',
    `const SALIDA=[0,1,2,3].map((i)=>'layout(location='+i+') out vec4 o'+i+';').join('');const ENTRA='uniform sampler2D x0,x1,x2,x3;';const CELULA=${cual('CELULA')};return [${cual('PASO_GLSL')},${cual('VIDA_GLSL')}]`,
  )(H, HV);
}

/** Lo que hace vida.js con esos programas, en una hoja sola. Se ejecuta dentro del navegador. */
function enTarjeta({ glsl, inicio, letra, azares, S, H, W1, sesgo, W2 }) {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return null;
  const HV = H / 4;
  const cab =
    '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp usampler2D;\n';
  const PLENO =
    'void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0,1);}';
  const prog = (f) => {
    const p = gl.createProgram();
    for (const [t, s] of [
      [gl.VERTEX_SHADER, PLENO],
      [gl.FRAGMENT_SHADER, f],
    ]) {
      const h = gl.createShader(t);
      gl.shaderSource(h, cab + s);
      gl.compileShader(h);
      gl.attachShader(p, h);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  };
  const tex = (w, h, i, f, t, d) => {
    const x = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, x);
    gl.texImage2D(gl.TEXTURE_2D, 0, i, w, h, 0, f, t, d);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    return x;
  };
  const hoja = (d) => {
    const t = [0, 1, 2, 3].map((n) => {
      const q = d && new Float32Array(S * S * 4);
      if (d)
        for (let k = 0; k < S * S; k++)
          for (let c = 0; c < 4; c++) q[k * 4 + c] = d[k * 16 + n * 4 + c];
      return tex(S, S, gl.RGBA16F, gl.RGBA, gl.FLOAT, q); // 16 bits, como en la página
    });
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    t.forEach((x, i) =>
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0),
    );
    gl.drawBuffers(t.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    return { t, f };
  };
  gl.bindVertexArray(gl.createVertexArray());
  const [pPaso, pVida] = glsl.map(prog);
  const a = new Float32Array(6 * HV * 16);
  const b = new Float32Array(6 * HV * 16);
  const d = new Float32Array(H * 16);
  for (let k = 0; k < HV; k++) {
    for (let j = 0; j < 12; j++)
      for (let q = 0; q < 4; q++)
        for (let r = 0; r < 4; r++)
          (j < 6 ? a : b)[(k * 6 + (j % 6)) * 16 + q * 4 + r] = W1[(j * 4 + q) * H + k * 4 + r];
    for (let s = 0; s < 4; s++)
      for (let q = 0; q < 4; q++)
        for (let r = 0; r < 4; r++)
          d[(k * 4 + s) * 16 + q * 4 + r] = W2[(k * 4 + q) * 16 + s * 4 + r];
  }
  [
    ['A', a],
    ['B', b],
    ['D', d],
  ].forEach(([n, x], i) => {
    gl.uniformBlockBinding(pPaso, gl.getUniformBlockIndex(pPaso, n), i);
    gl.bindBufferBase(gl.UNIFORM_BUFFER, i, gl.createBuffer());
    gl.bufferData(gl.UNIFORM_BUFFER, new Float32Array(x), gl.STATIC_DRAW);
  });
  const tSes = tex(HV, sesgo.length / H, gl.RGBA32F, gl.RGBA, gl.FLOAT, new Float32Array(sesgo));
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const tGen = tex(
    S,
    S,
    gl.RGBA8UI,
    gl.RGBA_INTEGER,
    gl.UNSIGNED_BYTE,
    new Uint8Array(S * S * 4).map((_, i) => [letra, 0, 1, 0][i % 4]),
  );
  const pinta = (p, e, sal, azar) => {
    gl.useProgram(p);
    const pon = (n, u, t) => {
      gl.activeTexture(gl.TEXTURE0 + u);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.uniform1i(gl.getUniformLocation(p, n), u);
    };
    e.t.forEach((t, i) => pon(`x${i}`, i, t));
    pon('sesgo', 4, tSes);
    pon('gen', 5, tGen);
    pon('reloj', 6, tGen);
    // sin el reloj que las duerme: solo la red
    gl.uniform1ui(gl.getUniformLocation(p, 'vigilia'), 0);
    gl.uniform1i(gl.getUniformLocation(p, 'paso'), 1);
    gl.uniform1ui(gl.getUniformLocation(p, 'azar'), azar);
    gl.uniform1f(gl.getUniformLocation(p, 'corte'), -2);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sal.f);
    gl.viewport(0, 0, S, S);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  let [x, u, v] = [hoja(inicio), hoja(), hoja()];
  for (const azar of azares) {
    pinta(pPaso, x, u, azar);
    pinta(pVida, u, v, azar);
    [x, v] = [v, x];
  }
  const sale = new Float32Array(S * S * 16);
  gl.bindFramebuffer(gl.FRAMEBUFFER, x.f);
  for (let n = 0; n < 4; n++) {
    const q = new Float32Array(S * S * 4);
    gl.readBuffer(gl.COLOR_ATTACHMENT0 + n);
    gl.readPixels(0, 0, S, S, gl.RGBA, gl.FLOAT, q);
    for (let k = 0; k < S * S; k++)
      for (let c = 0; c < 4; c++) sale[k * 16 + n * 4 + c] = q[k * 4 + c];
  }
  return [...sale];
}

test(
  'la que escribe: el programa de la tarjeta gráfica hace lo mismo que la red',
  { skip: chromium ? false : 'hace falta Playwright' },
  async (t) => {
    const nav = await chromium.launch({
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    });
    try {
      const pag = await nav.newPage();
      await pag.goto('about:blank');
      const glsl = programas();
      const sesgo = Array.from({ length: RED.letras.length * H }, (_, i) => b1[i % H] + G[i]);
      for (const nombre of '⊕e') {
        const letra = [...RED.letras].indexOf(nombre);
        const azares = Array.from({ length: 96 }, (_, i) => h3(i, letra, 5));
        const entra = { glsl, letra, S, H, W1: [...W1], W2: [...W2], sesgo };
        let x = new Float32Array(S * S * C);
        const [f, c] = RED.sem[letra];
        x.fill(1, (f * S + c) * C, (f * S + c + 1) * C);
        const semilla = [...x];
        // un paso, partiendo de una letra ya hecha
        for (const azar of azares) x = paso(x, letra, azar);
        const uno = await pag.evaluate(enTarjeta, { ...entra, inicio: [...x], azares: [12345] });
        if (!uno) return t.skip('este navegador no tiene WebGL2 con texturas de 16 bits');
        const bien = paso(x, letra, 12345);
        const peor = Math.max(...uno.map((v, i) => Math.abs(v - bien[i])));
        assert.ok(peor < 0.01, `${nombre}: en un paso se separan ${peor}`);
        // la letra entera, desde su primera célula
        const toda = await pag.evaluate(enTarjeta, { ...entra, inicio: semilla, azares });
        let [dos, alguna] = [0, 0];
        for (let k = 0; k < S * S; k++) {
          const [a, b] = [toda[k * C] > 0.5, x[k * C] > 0.5];
          dos += a && b;
          alguna += a || b;
        }
        assert.ok(
          alguna > 100 && dos / alguna > 0.95,
          `${nombre}: tras 96 pasos coinciden ${dos} células de ${alguna}`,
        );
        if (process.env.DETALLE)
          console.log(
            nombre,
            'peor diferencia en un paso',
            peor,
            'células iguales a los 96',
            `${dos}/${alguna}`,
            'lo más que guarda',
            mayor.toFixed(1),
            'tope',
            TOPE,
          );
      }
      assert.ok(mayor < TOPE, `una célula llega a guardar ${mayor} y la página recorta en ${TOPE}`);
    } finally {
      await nav.close();
    }
  },
);
