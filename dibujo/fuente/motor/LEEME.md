# Motor de garabatos en el navegador

| fichero | qué es |
|---|---|
| `../../pesos.js` | `const RED_DIBUJO={ES,ART,formas,datos,pesos()}`. 4,56 MB, un carácter base64 por peso; sin el base64 son 3,4 MB |
| `wasm.js` | `const WASM_DIBUJO="…"`: cuatro versiones del motor separadas por comas (229 kB en total) |
| `trabajador.js` | código del Web Worker (y la clase `Motor`, usable también suelta) |
| `trazo.js` | `fichasDeTrazos(trazos,{tol,max,abierto})` |
| `motor.c`, `compila.sh` | fuente y compilación; `motor.wasm` es la versión SIMD128 sin relajar (`./compila.sh`; `./compila.sh todo` añade la versión float32 de pruebas) |
| `exporta.py` | `python3 exporta.py punto.pt pesos.js` (acepta también el `.bin` del entrenador en C++) |
| `calib.pt` | no se incluye: lotes con los que `exporta.py` afina el redondeo (los hace `pruebas/calib.py`; sin él, redondeo simple) |
| `pruebas/` | comparación con PyTorch, velocidad, láminas |

## Pesos

`RED_DIBUJO.pesos()` devuelve `{"bl.0.qkv.weight":Float32Array,…}` con todos los tensores (los de matriz, ya multiplicados por la escala
de su fila) y deja sus formas en `RED_DIBUJO.formas` (`{"bl.0.qkv.weight":[768,256],…}`). Nombres y orden de filas son los de PyTorch.
`RED_DIBUJO.datos` es lo que se le pasa al trabajador, tal cual.

## Arranque

```js
// el código del trabajador, como texto: <script type="text/plain" id="trabajador">…trabajador.js…</script>
const url=URL.createObjectURL(new Blob([document.getElementById("trabajador").textContent],{type:"text/javascript"}));
const w=new Worker(url);
w.postMessage({tipo:"iniciar",pesos:RED_DIBUJO.datos,wasm:WASM_DIBUJO,ramas:32});
// <- {tipo:"listo",ramas:32,version:"relajado",memoria:24248320,ms:48}
```

## Mensajes a un trabajador

**Coordenadas**: 0..256, y hacia abajo. **Pluma**: 1 = primer punto de un trazo, 0 = línea desde el punto anterior.

```js
{tipo:"prefijo",v:12,puntos:Float32Array[x,y,pluma, x,y,pluma,…]}
```
Lo dibujado por el visitante, completo cada vez (hasta 159 puntos); el trabajador recalcula solo desde el primer punto que cambia.
Corta lo que esté haciendo y olvida trabajos y mapas pendientes. `puntos:[]` es el lienzo vacío. Opcionales: `todas:true` (probabilidades
tras cada ficha) y `atencion:true` (a qué mira la última ficha del prefijo).
```js
// <- {tipo:"clases",v:12,n:17,nuevas:3,probs:Float32Array(256),ms:0.6, todas?:Float32Array(256*(n+1)), atencion?:Float32Array(n+1)}
```

```js
{tipo:"imagina",trabajos:[{id:7,clase:26,semilla:1234,temp:.8,minp:.03,topp:1,centro:false,max:160,atencion:false},…]}
```
Se pueden mandar cientos: entran en los huecos según quedan libres. Solo `id` (entero < 16 millones) es obligatorio. Por defecto `clase:-1`
(sin clase), `semilla:0`, `temp:1`, `minp:.02`, `topp:1`, `centro:false` (el punto cae al azar dentro de su casilla; `true`, en el centro),
`max:160` (fichas en total, contando el prefijo y la de inicio). `minp` y `topp` cortan sobre las probabilidades sin temperatura; la
temperatura se aplica después. Misma semilla, clase, opciones y prefijo → mismo dibujo, sin importar el lote ni la versión del motor.
```js
// <- cada ~16 ms, lo que haya salido desde el anterior:
{tipo:"puntos",v:12,datos:Float32Array[id,x,y,pluma,logp, id,x,y,pluma,logp,…],
 fines:[{id:7,motivo:"pluma",n:23,logp:-131.2}],           // motivo "pluma" (la red dio por acabado el dibujo) o "largo"
 atenciones?:[{id:7,punto:4,pesos:Float32Array}]}          // solo de los trabajos con atencion:true; punto -1 = decisión de acabar
// <- al quedarse sin nada que hacer (también tras cortar): fichas procesadas y ms desde que arrancó
{tipo:"libre",v:12,fichas:14233,ms:1010}
```
`datos` trae solo los puntos nuevos, no los del prefijo. El primer punto con `pluma:0` continúa el último trazo del visitante.
Tras un prefijo nuevo pueden llegar aún puntos viejos ya enviados: se reconocen porque su `v` es menor.

```js
{tipo:"cancela",ids:[7,8]}   // esos; sin ids, todos (y los mapas pendientes). No hay aviso por cada uno
{tipo:"mapa",pedido:1,k:4}   // tras el prefijo, mezcla de las k (≤8) clases más probables según su probabilidad
{tipo:"mapa",pedido:2,clases:[26,12]} // mezcla de esas clases
{tipo:"mapa",pedido:3,id:7}  // de una rama viva
// <- {tipo:"mapa",v,pedido:1,id?,clases:[…],datos:Float32Array(4096),fin:.02}
```
`datos[64*fila+columna]`: probabilidad de que el siguiente punto caiga en esa casilla de 4×4, con línea o con salto. `fin`: probabilidad de
acabar. Juntas suman 1 (se desprecian colas de menos de una milésima). `datos:null` si la rama ya no está viva.

```js
{tipo:"atencion",id:7}  // <- {tipo:"atencion",v,id:7,pesos:Float32Array|null}
```
`pesos[0]` es la ficha de inicio, `pesos[i]` el punto i (primero los del prefijo, luego los de la rama); el último es la propia ficha que se
procesó. Media de las 8 cabezas en las 2 últimas capas; suma 1. `null` si la rama no está viva: para verla paso a paso, mejor `atencion:true`.

`{tipo:"error",mensaje}` si algo falla.

## Repartir entre varios trabajadores

```js
const W=Array.from({length:Math.max(1,Math.min(8,(navigator.hardwareConcurrency||4)-1))},()=>new Worker(url));
W.forEach(w=>w.postMessage({tipo:"iniciar",pesos:RED_DIBUJO.datos,wasm:WASM_DIBUJO,ramas:32}));
function imagina(v,puntos,trabajos){ W.forEach((w,k)=>{ w.postMessage({tipo:"prefijo",v,puntos}); w.postMessage({tipo:"imagina",trabajos:trabajos.filter((_,i)=>i%W.length===k)}); }); }
```
Todos contestan `clases`; basta con escuchar al primero. No transfieras `puntos` (lista de transferencia): se copia a cada uno.

## Trazo del visitante

`fichasDeTrazos([[[x,y],[x,y],…],…],{tol:1.4,max:120,abierto:true})` → el Float32Array de `prefijo`. Ramer-Douglas-Peucker, sin puntos
repetidos. Si pasan de `max` puntos sube la tolerancia. `abierto:true` mientras el último trazo aún se está dibujando (un toque suelto y
acabado se convierte en un guion mínimo).

## Cómo está hecho

- Pesos ±31 (6 bits), con la escala por fila de menor error y un redondeo que compensa cada error con los pesos que faltan, según lo
  que de verdad entra en cada capa. `hp`, `ep`, `ex`, sesgos y normas van en float32.
- Activaciones a 8 bits con escala por ficha; residuo, normas y softmax en float32. Caché de claves y valores en i8: 0,52 MB por rama.
- Cuatro versiones con los mismos bits de salida, elegidas al arrancar: `relajado` (producto escalar i8: VNNI o ARM), `madd`
  (x86 sin VNNI), `dot16` (x86 sin SIMD relajado) y `mul16` (ARM sin SIMD relajado).
- Las formas de la red (256 de ancho, 6 capas, 8 cabezas, 768, 256 clases, 160 fichas) están fijas al compilar: el ancho y las capas los pone `compila.sh` (`ANCHO=256 CAPAS=6`) y tienen que ser los de los pesos
  y la comprobación del constructor de `Motor`.
