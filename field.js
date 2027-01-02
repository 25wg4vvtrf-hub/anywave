// The moving surface behind the app. Each song has its own shape and colour, made from its name.
const FRAG = `precision highp float;uniform vec2 r;uniform float t,s,e,h,k0;
mat2 m(float a){float c=cos(a),d=sin(a);return mat2(c,-d,d,c);}
vec3 film(float x){vec3 c=.5+.5*cos(6.2831*(vec3(1.,.82,.66)*x+vec3(.0,.18,.36)+h));return c;}
vec3 liquid(){vec2 p=(gl_FragCoord.xy*2.-r)/min(r.x,r.y);p*=.62;p*=m(s*6.);
float a=0.;vec2 q=p;for(int i=0;i<5;i++){float f=float(i);q+=vec2(sin(q.y*(1.25+.5*fract(s*(7.+f)))+t*.21+f*1.7+s*9.),cos(q.x*(1.1+.6*fract(s*(13.+f)))-t*.17+f*2.3))*(.58+.12*e);q*=m(.55+s);a+=length(q)*.16;}
float w=a+.12*q.x;float fold=abs(fract(w*1.35)-.5)*2.;
float ridge=pow(fold,3.2);float sheen=pow(1.-abs(sin(q.x*1.3+q.y)),6.);
vec3 c=film(w*.55+.1*q.y);c=mix(vec3(dot(c,vec3(.33))),c,.72);
vec3 o=vec3(.047,.063,.075)+c*(.06+.62*ridge)+vec3(.95,1.,.98)*sheen*ridge*(.28+.2*e);
o*=.74;float g=fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5);return o+(g-.5)*.025;}
// A lit tuning scale. The needle sits at a place that belongs to the song, and trembles while it plays.
vec3 dial(){vec2 u=gl_FragCoord.xy/r;float k=r.y/560.;float y=(u.y-.74)*560.;float x=gl_FragCoord.x/k;
vec3 o=vec3(.051,.122,.102);float lamp=exp(-pow(y/120.,2.))*(.55+.25*sin(u.x*3.14));o+=vec3(.30,.19,.06)*lamp;
float c=mod(x,14.)-7.;float n=floor(x/14.);float big=step(mod(n,10.),.5),mid=step(mod(n,5.),.5);float len=mix(mix(12.,22.,mid),38.,big);
float tick=smoothstep(1.3,.5,abs(c))*step(0.,y)*step(y,len);o+=vec3(1.,.8,.47)*tick*.8;o+=vec3(1.,.8,.47)*smoothstep(1.3,.4,abs(y))*.7;
float tick2=smoothstep(1.3,.5,abs(c))*step(y,-26.)*step(-26.-len*.6,y);o+=vec3(.55,.8,.68)*tick2*.45;
float nx=(.1+.8*s+.0016*e*sin(t*9.))*r.x/k;float d=abs(x-nx);float h2=step(-70.,y)*step(y,62.);o=mix(o,vec3(1.,.36,.22),smoothstep(2.4,1.,d)*h2);o+=vec3(.9,.25,.1)*exp(-d/16.)*h2*(.22+.2*e);return o;}
vec3 day(){vec2 p=gl_FragCoord.xy/min(r.x,r.y);vec2 q=p;for(int i=0;i<3;i++){float f=float(i);q+=.35*vec2(sin(q.y*1.7+t*.12+f+s*6.),cos(q.x*1.5-t*.1+f*2.+s*4.));}
float a=.5+.5*sin(q.x*1.6+q.y);float b=.5+.5*cos(q.y*1.9-q.x*.7+s*3.);vec3 c=.5+.5*cos(6.2831*(h+vec3(0.,.33,.67)));
vec3 o=mix(vec3(.66,.84,.96),vec3(.957,.976,.992),a);o=mix(o,mix(vec3(1.,.86,.78),c,.35),b*b*(.5+.15*e));return mix(o,vec3(.957,.976,.992),.22);}
vec3 dots(){float k=max(5.,r.x/150.);vec2 id=floor(gl_FragCoord.xy/k),c=fract(gl_FragCoord.xy/k)-.5;vec2 p=(id*k*2.-r)/min(r.x,r.y);p*=m(s*3.);
vec2 q=p;for(int i=0;i<3;i++){float f=float(i);q+=vec2(sin(q.y*(1.6+s)+t*.3+f*2.+s*9.),cos(q.x*(1.3+s)-t*.24+f*1.3))*.5;}
float v=.5+.5*sin(q.x*2.2+length(q)*1.6);v=pow(v,2.2)*(.75+.35*e);float d=smoothstep(.48*v,.48*v-.12,length(c))*step(.04,v);vec3 tint=.5+.5*cos(6.2831*(h+vec3(0.,.33,.67)));
return mix(vec3(.72),tint,step(.93,fract(sin(dot(id,vec2(41.3,289.1))+s*40.)*437.5))*.9)*d*.62;}
void main(){vec3 o=k0<.5?liquid():k0<1.5?dial():k0<2.5?day():dots();gl_FragColor=vec4(o,1.);}`;
export function startField(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, powerPreference: 'low-power' });
  const aim = { s: 0.31, e: 0, h: 0.48 }, now = { ...aim };
  let mode = 0;
  let resting = false;
  const api = { rest: (v) => { resting = v; }, style: (n) => { mode = Math.max(0, ['liquid', 'dial', 'daylight', 'dots'].indexOf(n)); if (still) draw(); }, set: (v) => { Object.assign(aim, v); if (still) { Object.assign(now, aim); draw(); } } };
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  if (!gl) return { set() {}, style() {}, rest() {} };
  const sh = (type, src) => { const x = gl.createShader(type); gl.shaderSource(x, src); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(x)); return x; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(pr, 'p'), 2, gl.FLOAT, false, 0, 0);
  const U = Object.fromEntries(['r', 't', 's', 'e', 'h', 'k0'].map((n) => [n, gl.getUniformLocation(pr, n)]));
  let clock = 20, last = 0;
  function size() { const k = Math.min(devicePixelRatio || 1, 1.5) * 0.66; canvas.width = canvas.clientWidth * k; canvas.height = canvas.clientHeight * k; gl.viewport(0, 0, canvas.width, canvas.height); draw(); }
  function draw() { gl.uniform2f(U.r, canvas.width, canvas.height); gl.uniform1f(U.t, clock); gl.uniform1f(U.k0, mode); for (const n of ['s', 'e', 'h']) gl.uniform1f(U[n], now[n]); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  function tick(ms) {
    requestAnimationFrame(tick);
    if (document.hidden || resting || scrollY > canvas.clientHeight || ms - last < 30) return;
    const dt = Math.min(0.1, (ms - last) / 1000); last = ms;
    for (const n in now) now[n] += (aim[n] - now[n]) * Math.min(1, dt * 1.6);
    clock += dt * (0.35 + now.e * 1.5); draw();
  }
  new ResizeObserver(size).observe(canvas); size();
  if (!still) requestAnimationFrame(tick);
  return api;
}
