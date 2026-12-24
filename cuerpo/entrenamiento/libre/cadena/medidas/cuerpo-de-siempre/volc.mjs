// ¿Se levanta volcada, con la red de siempre y con la nueva? El examen que hace la página, con su
// motor y sus dos redes, en 384 cuerpos de cinco patas.
//   node volc.mjs [carpeta de cuerpo.js]     si no se dice, la web de este repositorio
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const LA_WEB = fileURLToPath(new URL('../../../../../../web', import.meta.url));
const pagina = fs.readFileSync(`${process.argv[2] ?? LA_WEB}/cuerpo.js`, 'utf8');
// cuerpo.js junta varios archivos, cada uno detrás de una línea con su nombre
const trozo = (archivo) => {
  const cabecera = `// ===== ${archivo} =====`;
  const empieza = pagina.indexOf(cabecera) + cabecera.length;
  const acaba = pagina.indexOf('// ===== ', empieza);
  return pagina.slice(empieza, acaba < 0 ? undefined : acaba);
};
const { MOTOR_CUERPO, RED_CUERPO, EXAMINADOR } = new Function(
  ['motor.js', 'red.js', 'examen.js'].map(trozo).join('\n') +
    ';return { MOTOR_CUERPO, RED_CUERPO, EXAMINADOR }',
)();

// Los pesos van en enteros de 16 bits. k: por trozos, cuántos son y por cuánto se multiplican
function desempaqueta({ b, k }) {
  const enteros = new Int16Array(new Uint8Array(Buffer.from(b, 'base64')).buffer);
  const escalas = k.flatMap(([cuantos, escala]) => Array(cuantos).fill(escala));
  return Float32Array.from(enteros, (entero, i) => entero * escalas[i]);
}

for (const [nombre, empaquetada] of [
  ['pub', RED_CUERPO.edades.at(-1)],
  ['nueva', RED_CUERPO.lejos],
]) {
  let ultimo; // lo último que contesta el examinador
  const examina = new Function(
    'postMessage',
    `let onmessage; (${EXAMINADOR})(); return onmessage;`,
  )((mensaje) => (ultimo = mensaje));
  await examina({
    data: {
      wasm: Buffer.from(MOTOR_CUERPO, 'base64'),
      red: desempaqueta(empaquetada),
      azar: 0.15,
      semilla: 20261224,
      total: 384,
      limite: 60000, // milisegundos
    },
  });
  const { q, r, m } = ultimo; // q: si ha acabado o ha fallado; m, por qué
  const con = [r?.con.bien, r?.con.hechos, r?.con.media];
  console.log(nombre, q, JSON.stringify({ con, m }));
}
