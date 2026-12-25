export const meta = {
  name: 'valora-dibujos-5',
  description: 'Quinta tanda, con la red en práctica con premio: revisores que puntúan a ciegas de 0 a 3 otras hojas de dibujos terminados',
  phases: [{ title: 'Valorar', detail: 'nueve revisores, unas 16 hojas de 64 dibujos cada uno' }],
}
const N=73, R=9, V=2, asig=Array.from({length:R},()=>[])
for(let v=0;v<V;v++) for(let i=0;i<N;i++) asig[(i+v*4)%R].push(i)
const id=i=>'h'+String(i).padStart(3,'0')
const S={type:'object',properties:{hojas:{type:'array',items:{type:'object',properties:{h:{type:'string'},filas:{type:'array',items:{type:'string',pattern:'^[0-3]{8}$'},minItems:8,maxItems:8}},required:['h','filas']}}},required:['hojas']}
const res=await parallel(asig.map((L0,r)=>()=>{const L=L0.slice(r*3%L0.length).concat(L0.slice(0,r*3%L0.length));return agent(`Eres ilustrador y revisas dibujos hechos a dedo, punto a punto, en unos segundos. Pon nota a ciegas a cada dibujo de estas hojas. Cada hoja es una imagen con 8 filas (numeradas a la izquierda) y 8 columnas: 64 dibujos. El rótulo naranja dice qué quiere ser el dibujo. En blanco va lo que alguien empezó y en azul cómo se terminó. Juzga el dibujo ENTERO, tal como lo vería un visitante que ha empezado lo blanco y recibe lo azul.

Escala:
0 = roto: no se entiende, garabato o rayones sin sentido, o lo azul estropea lo blanco.
1 = flojo: se adivina, pero hay piezas mal colocadas, sueltas o cruzadas donde no toca, trazo torpe, o está claramente a medias (le faltan partes que cualquiera esperaría: unos ojos, el cuadro de la bicicleta, las ruedas).
2 = bien: se reconoce a la primera, está completo y las piezas están en su sitio, aunque sea sencillo.
3 = muy bien: limpio, completo y con gracia; lo enseñarías como ejemplo.

Sé exigente y usa toda la escala. Lo que más importa es que las piezas estén COMPLETAS y BIEN COLOCADAS unas respecto a otras, no solo que se adivine qué es. Compara con la cosa de verdad. Por ejemplo, una bicicleta lleva dos ruedas separadas, un cuadro que las une, un manillar sobre la rueda de delante y un sillín detrás: si solo hay un mástil en el centro, le falta una de las dos cosas y es floja. Que el dibujo sea sencillo no resta si está bien hecho. No premies los rayones.

Hojas (ábrelas con la herramienta Read, de una en una o varias a la vez):
${L.map(i=>'hojas5/'+id(i)+'.png').join('\n')}

Para cada hoja devuelve "h" (por ejemplo "${id(L[0])}") y "filas": 8 textos de 8 cifras del 0 al 3, una por dibujo de izquierda a derecha, fila 1 primero. Mira de verdad cada casilla y comprueba que cada fila tiene 8 cifras y que van en orden. Puntúa TODAS las hojas de la lista. No abras ningún otro fichero (hay una clave que no debes ver) ni ejecutes órdenes: la máquina está ocupada.`,{label:`revisor ${r+1}`,phase:'Valorar',schema:S}).then(x=>({r,n:x&&x.hojas.length}))}))
return res.filter(Boolean)