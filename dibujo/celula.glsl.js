// Aspecto común de las células. Extraído de web/vida.js. WebGL2.
// Uso: pinta cada célula como un cuadrado mirando a cámara, a un destino RGBA16F, con mezcla ONE,
// ONE_MINUS_SRC_ALPHA.
// uv: -1..1 dentro del cuadrado. px: radio en píxeles. sem: azar fijo por célula (0..1).
// hu: tono, 0 azul profundo, .5 azul, .8 hielo, 1.1 casi blanco. act: 0..1.5, cuánto está cambiando
// (brasa).
// rasgo: cuatro números cualesquiera de su estado (dan a cada una un núcleo y un matiz distintos).
const GLSL_CELULA = `
float ce_h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ce_r(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(ce_h(i),ce_h(i+vec2(1,0)),f.x),mix(ce_h(i+vec2(0,1)),ce_h(i+1.),f.x),f.y);}
float ce_f(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*ce_r(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
vec4 celula(vec2 uv,float px,float sem,float hu,float act,vec4 rasgo,float t,vec3 haciaLuz,float cercaLuz){
 float d=length(uv),w=1.6/max(px,1.),m=1.-smoothstep(1.-w,1.+w*.4,d);if(m<=.003)return vec4(0);
 vec3 n=vec3(uv,sqrt(max(0.,1.-d*d)));float gran=smoothstep(14.,90.,px),ver=smoothstep(4.,14.,px);
 hu=clamp(hu,0.,1.)+.13*tanh(rasgo.z)+(sem-.5)*.16;
 vec3 c=mix(vec3(.030,.055,.62),vec3(.055,.24,.93),smoothstep(0.,.42,hu));c=mix(c,vec3(.22,.67,.90),smoothstep(.36,.80,hu));c=mix(c,vec3(.66,.90,1.),.8*smoothstep(.86,1.15,hu));
 c=mix(c,vec3(.30,.12,.95),.45*smoothstep(.2,1.1,tanh(rasgo.w)));
 if(gran>0.){float g=ce_f(n.xy*2.6/(.6+n.z)+vec2(t*.05,sem*30.)),g2=ce_f(n.xy*7./(.7+n.z)-vec2(t*.09,0));c*=mix(1.,.35+1.15*g+.5*g2*g2,gran);}
 vec2 nu=uv-.20*vec2(tanh(rasgo.x)+.25*sin(t*.7),tanh(rasgo.y)+.25*cos(t*.53));float nd=length(nu),nuc=1.-smoothstep(.30,.44,nd);
 vec3 L=normalize(vec3(-.45,.75,.62));float dif=.16+.84*max(0.,dot(n,L)),rim=pow(1.-n.z,2.6),esp=pow(max(0.,dot(reflect(-L,n),vec3(0,0,1))),36.);
 c=mix(c,c*.22,nuc*ver*.8);vec3 col=c*dif*1.05+vec3(.42,.80,1.)*nuc*ver*pow(max(0.,1.-nd/.44),2.2)*(.7+1.6*gran);
 col+=c*vec3(1.5,1.7,1.8)*max(0.,dot(n,haciaLuz))*cercaLuz; // cercaLuz: 70./(80.+distancia^2)
 col+=vec3(.16,.48,1.)*rim*(.22+.75*gran)+vec3(.8,.94,1.)*esp*(.28+.5*gran);
 float a=clamp(act,0.,1.7);col+=mix(vec3(1.,.30,.10),vec3(1.,.78,.55),clamp(a-.35,0.,1.))*a*(.35+.65*n.z)*1.25;
 return vec4(col*m,m);}`;
// Después: brillo (baja y sube de tamaño seis niveles, umbral .9) y curva de color final.
// Están en web/vida.js: pBaja, pSube, pFin y la función pinta. Cópialos tal cual para que la luz
// sea la misma.
