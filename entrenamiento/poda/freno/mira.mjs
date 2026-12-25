// Dibuja en el terminal cómo sale una letra con el 6.204 a varios valores.
//
//   node mira.mjs [letra] [semilla]      si faltan, la e y la 5
//
// «o» es una célula encendida; «#», una encendida a la que el freno le está restando luz; «.», una
// con algo de luz que no llega a verse.
import { frenoDe, LADO, letraViva, luzDe, PASOS, SE_VE } from './letra.mjs';

const [letra = 'e', semilla = '5'] = process.argv.slice(2);
const APRIETA = 0.15; // desde aquí se pinta como frenada
const TENUE = 0.1;

const signo = (luz, freno) => {
  if (luz > SE_VE) return freno > APRIETA ? '#' : 'o';
  return luz > TENUE ? '.' : ' ';
};

const viva = letraViva(letra);
for (const valor of [-2, -1.2, viva.base, -0.6, -0.3, 0]) {
  viva.pon(valor);
  viva.siembra(+semilla);
  for (let paso = 0; paso < PASOS; paso++) viva.paso();
  const filas = Array.from({ length: LADO }, (_, fila) =>
    Array.from({ length: LADO }, (_, columna) =>
      signo(luzDe(viva, fila, columna), frenoDe(viva, fila, columna)),
    ).join(''),
  );
  const encendidas = filas.join('').replace(/[^o#]/g, '').length;
  console.log(`\nEl 6.204 vale ${valor.toFixed(2)}: ${encendidas} células encendidas`);
  console.log(filas.filter((fila) => fila.trim()).join('\n'));
}
