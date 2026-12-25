export const meta = {
  name: 'valora-bicicletas',
  description: 'Revisores que puntúan a ciegas de 0 a 3 hojas de bicicletas terminadas',
  phases: [{ title: 'Valorar', detail: 'pocos revisores, cuatro hojas de 64 cada uno' }],
}
const {N,R,V,dir}=args, asig=Array.from({length:R},()=>[])
for(let v=0;v<V;v++) for(let i=0;i<N;i++) asig[(i+v*Math.max(1,Math.floor(R/V)))%R].push(i)
const id=i=>'h'+String(i).padStart(3,'0')
const S={type:'object',properties:{hojas:{type:'array',items:{type:'object',properties:{h:{type:'string'},filas:{type:'array',items:{type:'string',pattern:'^[0-3]{8}$'},minItems:8,maxItems:8}},required:['h','filas']}}},required:['hojas']}
const res=await parallel(asig.map((L,r)=>()=>agent(`Eres ilustrador y revisas dibujos hechos a dedo, punto a punto, en unos segundos. Pon nota a ciegas a cada dibujo de estas hojas. Cada hoja es una imagen con 8 filas (numeradas a la izquierda) y 8 columnas: 64 dibujos. Todos quieren ser una bicicleta. En blanco va lo que alguien empezó y en azul cómo se terminó. Juzga el dibujo ENTERO, tal como lo vería un visitante que ha empezado lo blanco y recibe lo azul.

Escala:
0 = roto: no se entiende, garabato o rayones sin sentido, o lo azul estropea lo blanco.
1 = flojo: se adivina, pero hay piezas mal colocadas, sueltas o cruzadas donde no toca, trazo torpe, o le falta el manillar o el sillín, o le sobran piezas que una bicicleta no tiene.
2 = bien: se reconoce a la primera, está completa y las piezas están en su sitio, aunque sea sencilla.
3 = muy bien: limpia, completa y con gracia; la enseñarías como ejemplo.

Sé exigente y usa toda la escala. Compara con una bicicleta de verdad: dos ruedas separadas y parecidas, un cuadro que las une, un manillar sobre la rueda de delante y un sillín detrás, cada uno en su palo. Si solo hay un palo en el centro, le falta una de las dos cosas y es floja. Una caja o un cuadrado suelto en medio, o dos palos pegados, no son ni manillar ni sillín. Que sea sencilla no resta si está bien hecha. No premies los rayones ni las piezas de más.

Hojas (ábrelas con la herramienta Read, de una en una o varias a la vez):
${L.map(i=>dir+id(i)+'.png').join('\n')}

Para cada hoja devuelve "h" (por ejemplo "${id(L[0])}") y "filas": 8 textos de 8 cifras del 0 al 3, una por dibujo de izquierda a derecha, fila 1 primero. Mira de verdad cada casilla y comprueba que cada fila tiene 8 cifras y que van en orden. Puntúa TODAS las hojas de la lista. No abras ningún otro fichero (hay una clave que no debes ver) ni ejecutes órdenes: la máquina está ocupada.`,{label:`revisor ${r+1}`,phase:'Valorar',schema:S}).then(x=>({r,hojas:x&&x.hojas}))))
return res.filter(Boolean)