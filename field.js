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
// Live: a real photo that the look works on. A and B are the photo before and the photo now, mx how far the change has come.
uniform sampler2D A,B;uniform vec3 c1,c2,bg;uniform float mx,ha,hb,w,tt;uniform vec2 tp;
float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
float warp(vec2 p){vec2 q=p;for(int i=0;i<4;i++){float f=float(i);q+=vec2(sin(q.y*1.7+t*.16+f*1.9),cos(q.x*1.5-t*.13+f*2.3))*.55;}return .5+.5*sin(q.x*1.2+q.y*1.5);}
vec2 place(vec2 f){if(r.x<r.y*1.15){float side=max(r.y*.94,r.x);return vec2((f.x*r.x-(r.x-side)*.5)/side,f.y*r.y/side);}
float side=max(r.y*1.16,r.x*.6);return vec2((f.x*r.x-(r.x-side))/side,f.y*r.y/side+.03);}
vec3 wash(float n,vec2 f){return mix(mix(bg*1.5,c2*.75,smoothstep(.35,.9,n)),c1*.9,smoothstep(.78,1.,n)*.8);}
vec3 pic(vec2 u,float m,vec3 base){u=clamp(u,.002,.998);vec3 a=mix(base,texture2D(A,u).rgb,ha),b=mix(base,texture2D(B,u).rgb,hb);return mix(a,b,m);}
vec3 live(){vec2 f=vec2(gl_FragCoord.x/r.x,1.-gl_FragCoord.y/r.y);float s1=min(r.x,r.y);vec2 p=(f-.5)*r/s1;float n=warp(p);bool wide=r.x>=r.y*1.15;
float m=smoothstep(n-.14,n+.14,mx*1.28-.14);vec2 d=p-tp;float rr=length(d);vec2 o=d/max(rr,.001)*sin(rr*24.-tt*10.)*exp(-rr*3.2)*exp(-tt*1.7)*.07*smoothstep(0.,.1,tt);
o+=(vec2(n)-.5)*.16*m*(1.-m)*4.;vec2 u=place(f);float low=smoothstep(.25,.95,f.y),beat=1.+e;vec3 base=wash(n,f),c;
if(w<.5){o+=vec2(sin(u.y*24.+t*1.1+n*3.),cos(u.x*20.-t*.9+n*3.))*(.0025+.011*low)*beat;c=pic(u+o,m,base);float l=lum(c);c=mix(c,mix(bg,mix(c1,vec3(1.),l*l),smoothstep(0.,.8,l)),.38);float k=abs(sin(n*9.+u.x*5.+t*.3));c+=c1*pow(1.-k,7.)*(.14+.5*low)*beat;}
else if(w<1.5){float N=wide?34.:13.,fx=fract(f.x*N);float g=.3+.7*smoothstep(.05,.5,abs(f.x-(wide?.72:.5)))+low*.5;o.x+=(fx-.5)*.085*g;c=pic(u+o,m,base);float l=lum(c);c=mix(c,mix(bg*.8,mix(c2*vec3(1.,.55,.9),c1,smoothstep(.3,.75,l)),smoothstep(.02,.6,l)),.5);c*=.82+.34*fx;c+=mix(c1,c2,fx)*pow(fx,9.)*(.16+.3*n)*beat;}
else if(w<2.5){float k=max(4.,r.x/(wide?190.:84.));mat2 q=mat2(.913,-.407,.407,.913);vec2 g=q*gl_FragCoord.xy/k;vec2 id=(floor(g)+.5)*k;vec2 ce=id*q;vec2 cf=vec2(ce.x/r.x,1.-ce.y/r.y);vec3 a=pic(place(cf)+o,m,base);float l=pow(lum(a),.82)*(1.05+.1*sin(t*1.3+n*6.)*beat);float dd=smoothstep(.72*sqrt(l)+.07,.72*sqrt(l)-.07,length(fract(g)-.5));c=mix(bg*1.15,mix(c2,mix(c1,vec3(1.),.25),smoothstep(.3,.62,l)),dd);}
else if(w<3.5){c=pic(u+o,m,base);float l=lum(c)+.035*sin(u.x*9.+u.y*7.+t*.7+n*5.)*beat;float a1=smoothstep(.13,.145,l),a2=smoothstep(.29,.305,l),a3=smoothstep(.5,.515,l),a4=smoothstep(.74,.755,l);c=mix(mix(bg,mix(bg,c2,.55),a1),c2,a2);c=mix(mix(c,c1,a3),vec3(1.,1.,.96),a4);}
else if(w<4.5){c=pic(u+o,m,base);float l=lum(c);c=mix(c,mix(bg,mix(c1,vec3(1.),l),l),.2);float k=pow(.5+.5*sin(n*6.+p.x*2.4-p.y*1.1+t*.35),7.),k2=pow(.5+.5*sin(n*5.-p.x*3.1-p.y*.8-t*.27+2.),9.);float veil=.35+.65*smoothstep(.1,.45,abs(f.x-(wide?.7:.5))+abs(f.y-.42)*.6);c=1.-(1.-c)*(1.-c2*k*.72*veil*beat)*(1.-c1*k2*.72*veil*beat);}
else{float N=wide?15.:7.;vec2 g=f*vec2(N,N*r.y/r.x),id=floor(g),fr=fract(g)-.5;float z=fract(sin(dot(id,vec2(12.9,78.2)))*43758.5);float away=smoothstep(.16,.5,length((f-vec2(wide?.7:.5,.4))*vec2(1.,.9)));o+=vec2(cos(z*40.+t*.3),sin(z*50.-t*.25))*.05*away*z+fr*.02;c=pic(u+o,m,base);float l=lum(c);c=mix(c,mix(bg,mix(c2,vec3(1.),l*.7),smoothstep(0.,.85,l)),.36);float tw=pow(.5+.5*sin(t*(.6+z)+z*60.),14.);c+=mix(c1,c2,step(.5,z))*tw*.75*(.25+away)*beat;c*=.93+.14*(fr.x-fr.y);}
c+=mix(c1,c2,n)*m*(1.-m)*1.9;if(wide){float g=smoothstep(.16,.62,f.x);c=mix(mix(bg,base,.5*(1.-low)),c,g);}
c=mix(c,bg,.94*(1.-smoothstep(.09,.36,f.y)));c=mix(c,bg,smoothstep(.44,.84,f.y)*.72);c=mix(c,bg,smoothstep(.78,.985,f.y));return c;}
void main(){vec3 o=k0>3.5?live():k0<.5?liquid():k0<1.5?dial():k0<2.5?day():dots();gl_FragColor=vec4(o,1.);}`;
export function startField(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, powerPreference: 'low-power' });
  const aim = { s: 0.31, e: 0, h: 0.48 }, now = { ...aim };
  let mode = 0, look = { w: 0, c1: [0.4, 0.9, 0.8], c2: [1, 0.5, 0.4], bg: [0.05, 0.06, 0.08] }, shown = '', next = null, mx = 1, ha = 0, hb = 0, tt = 9, tp = [0, 0];
  let resting = false;
  const api = { rest: (v) => { resting = v; }, style: (n) => { mode = Math.max(0, ['liquid', 'dial', 'daylight', 'dots', 'live'].indexOf(n)); size(); },
    // The colors and the way of working on the photo that belong to a look.
    world: (n, c1, c2, bg) => { look = { w: n, c1, c2, bg }; if (still) draw(); },
    // The next photo flows over the one before it. Only the last one asked for is shown when several come at once.
    photo: (url) => { if (url === shown) return; shown = url; const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => { if (shown === url) { next = i; if (still) { take(); mx = 1; draw(); } } }; i.src = url; },
    touch: (x, y) => { const b = canvas.getBoundingClientRect(), m = Math.min(b.width, b.height); tp = [(x - b.left - b.width / 2) / m, (y - b.top - b.height / 2) / m]; tt = 0; }, set: (v) => { Object.assign(aim, v); if (still) { Object.assign(now, aim); draw(); } } };
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const none = { off: true, set() {}, style() {}, rest() {}, world() {}, photo() {}, touch() {} };
  if (!gl) return none;
  const sh = (type, src) => { const x = gl.createShader(type); gl.shaderSource(x, src); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(x)); return x; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return none; gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(pr, 'p'), 2, gl.FLOAT, false, 0, 0);
  const U = Object.fromEntries(['r', 't', 's', 'e', 'h', 'k0', 'A', 'B', 'c1', 'c2', 'bg', 'mx', 'ha', 'hb', 'w', 'tt', 'tp'].map((n) => [n, gl.getUniformLocation(pr, n)]));
  let clock = 20, last = 0, texA = null, texB = null;
  const blank = () => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([20, 20, 30])); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return x; };
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); texA = blank(); texB = blank();
  const take = () => { [texA, texB] = [texB, texA]; ha = hb; gl.bindTexture(gl.TEXTURE_2D, texB); try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, next); hb = 1; } catch { hb = 0; } next = null; mx = 0; };
  function size() { const k = mode === 4 ? Math.min(devicePixelRatio || 1, 2) * (innerWidth < 700 ? 0.75 : 0.85) : Math.min(devicePixelRatio || 1, 1.5) * 0.66; canvas.width = canvas.clientWidth * k; canvas.height = canvas.clientHeight * k; gl.viewport(0, 0, canvas.width, canvas.height); draw(); }
  function draw() { gl.uniform2f(U.r, canvas.width, canvas.height); gl.uniform1f(U.t, clock); gl.uniform1f(U.k0, mode); if (mode === 4) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texA); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texB); gl.uniform1i(U.A, 0); gl.uniform1i(U.B, 1); gl.uniform3fv(U.c1, look.c1); gl.uniform3fv(U.c2, look.c2); gl.uniform3fv(U.bg, look.bg); gl.uniform1f(U.mx, mx); gl.uniform1f(U.ha, ha); gl.uniform1f(U.hb, hb); gl.uniform1f(U.w, look.w); gl.uniform1f(U.tt, tt); gl.uniform2fv(U.tp, tp); } for (const n of ['s', 'e', 'h']) gl.uniform1f(U[n], now[n]); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  function tick(ms) {
    requestAnimationFrame(tick);
    if (document.hidden || resting || scrollY > canvas.clientHeight || ms - last < 30) return;
    const dt = Math.min(0.1, (ms - last) / 1000); last = ms;
    for (const n in now) now[n] += (aim[n] - now[n]) * Math.min(1, dt * 1.6);
    if (next && mx >= 1) take(); mx = Math.min(1, mx + dt / (next ? 0.35 : 0.95)); tt = Math.min(9, tt + dt);
    clock += dt * (0.35 + now.e * 1.5); draw();
  }
  new ResizeObserver(size).observe(canvas); size();
  if (!still) requestAnimationFrame(tick);
  return api;
}
