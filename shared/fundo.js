// Fundo animado do Praxis CK em WebGL puro (um único quad + shader).
// Aurora metálica verde/violeta, grade hexagonal com ondas de energia
// que seguem o cursor, varredura e faíscas. Resolução reduzida e FPS
// limitado; pausa com a aba oculta; estático com reduced-motion.

const FRAG = `
precision mediump float;
uniform vec2 uRes; uniform float uT; uniform vec2 uMouse; uniform float uScroll; uniform float uForca; uniform float uPulso;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float ruido(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),u.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),u.x),u.y); }
float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<5;i++){ v+=a*ruido(p); p*=2.03; a*=.5; } return v; }
// distância até a borda de um hexágono
vec4 hexCoord(vec2 uv){ vec2 r=vec2(1.,1.732); vec2 h=r*.5;
  vec2 a=mod(uv,r)-h, b=mod(uv-h,r)-h; vec2 gv=dot(a,a)<dot(b,b)?a:b;
  vec2 id=uv-gv; float x=atan(gv.x,gv.y); vec2 q=abs(gv); float d=max(dot(q,normalize(vec2(1.,1.732))),q.x);
  return vec4(d,x,id); }
void main(){
  vec2 uv=gl_FragCoord.xy/uRes; vec2 p=(gl_FragCoord.xy-.5*uRes)/uRes.y;
  float t=uT*.06;
  vec3 col=vec3(.027,.035,.047);
  // aurora
  vec2 q=p*1.4+vec2(0.,uScroll*.15);
  float n=fbm(q+vec2(t*1.2,-t*.8)+fbm(q*1.7-t)*1.4);
  float faixa=smoothstep(.35,.95,n)*smoothstep(1.2,-.2,abs(p.y+.15*sin(p.x*2.+t*3.)));
  col+=vec3(.30,.62,.16)*faixa*.55*uForca;
  float n2=fbm(q*1.3-vec2(t*.7,t*.4)+3.);
  col+=vec3(.36,.32,.52)*smoothstep(.45,1.,n2)*.42*uForca;
  // grade hexagonal
  vec4 hx=hexCoord(p*9.+vec2(0.,uScroll*1.2));
  float borda=smoothstep(.5,.47,hx.x)-smoothstep(.47,.44,hx.x);
  float linha=1.-smoothstep(.0,.035,.5-hx.x);
  vec2 m=(uMouse-.5*uRes)/uRes.y;
  float dm=length(p-m);
  float onda=sin(dm*18.-uT*3.)*.5+.5;
  float perto=exp(-dm*2.6);
  float acende=h21(hx.zw)>.93? (sin(uT*1.5+h21(hx.zw+3.)*40.)*.5+.5):0.;
  col+=vec3(.55,.92,.28)*linha*(.05+perto*.35*onda+acende*.25)*uForca;
  col+=vec3(.55,.92,.28)*acende*.06*(1.-hx.x*2.)*uForca;
  // pulso global (eventos: execução, acerto)
  float anel=exp(-abs(length(p)-uPulso*2.2)*14.)*(1.-uPulso);
  col+=vec3(.6,1.,.35)*anel*.6;
  // varredura horizontal
  float sy=fract(uv.y-uT*.035); col+=vec3(.5,.9,.3)*smoothstep(.006,0.,abs(sy-.5))*.10*uForca;
  // faíscas
  vec2 g=floor(gl_FragCoord.xy/3.); float s=h21(g+floor(uT*2.));
  col+=vec3(.9,1.,.8)*step(.9993,s)*.7;
  // vinheta e grão
  col*=1.-.55*dot(uv-.5,uv-.5)*2.;
  col+=(h21(gl_FragCoord.xy+uT)-.5)*.018;
  gl_FragColor=vec4(col,1.);
}`;
const VERT = `attribute vec2 a; void main(){ gl_Position=vec4(a,0.,1.); }`;

import { aoMudarQualidade } from "./desempenho.js";

export function montarFundo(canvas, { forca = 1, escala: escalaBase = 0.6, fps: fpsBase = 40 } = {}) {
  let escala = escalaBase, fps = fpsBase;
  const reduz = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
  if (!gl) { canvas.style.background = "radial-gradient(900px 600px at 70% 20%, #1a2a10, #07090c)"; return { pulso() {}, destruir() {} }; }
  const sh = (tipo, src) => { const s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(s)); return s; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr); gl.useProgram(pr);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, "a"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = (n) => gl.getUniformLocation(pr, n);
  const uRes = U("uRes"), uT = U("uT"), uMouse = U("uMouse"), uScroll = U("uScroll"), uForca = U("uForca"), uPulso = U("uPulso");
  let W = 1, H = 1, mx = 0, my = 0, alvoX = 0, alvoY = 0, pulso = 1, rodando = false, ultimo = 0;
  function ajusta() {
    const k = Math.min(devicePixelRatio || 1, 1.5) * escala;
    W = Math.max(1, Math.round(canvas.clientWidth * k)); H = Math.max(1, Math.round(canvas.clientHeight * k));
    canvas.width = W; canvas.height = H; gl.viewport(0, 0, W, H); mx = alvoX = W * 0.7; my = alvoY = H * 0.6;
  }
  ajusta(); const ro = new ResizeObserver(ajusta); ro.observe(canvas);
  const solta = aoMudarQualidade((n) => { escala = escalaBase * [0.5, 0.72, 1][n]; fps = [24, 30, fpsBase][n]; ajusta(); });
  const mov = (e) => { const r = canvas.getBoundingClientRect(); alvoX = ((e.clientX - r.left) / r.width) * W; alvoY = (1 - (e.clientY - r.top) / r.height) * H; };
  addEventListener("pointermove", mov, { passive: true });
  const t0 = performance.now();
  function quadro(agora) {
    if (document.hidden) { rodando = false; return; }
    if (!reduz) requestAnimationFrame(quadro); else rodando = false;
    if (agora - ultimo < 1000 / fps) return; ultimo = agora;
    mx += (alvoX - mx) * 0.08; my += (alvoY - my) * 0.08; pulso = Math.min(1, pulso + 0.012);
    gl.uniform2f(uRes, W, H); gl.uniform1f(uT, (agora - t0) / 1000); gl.uniform2f(uMouse, mx, my);
    gl.uniform1f(uScroll, scrollY / Math.max(1, innerHeight)); gl.uniform1f(uForca, forca); gl.uniform1f(uPulso, pulso);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function liga() { if (!rodando && !document.hidden) { rodando = true; requestAnimationFrame(quadro); } }
  const vis = () => liga(); document.addEventListener("visibilitychange", vis);
  liga();
  return {
    pulso() { pulso = 0; liga(); },
    destruir() { solta(); ro.disconnect(); removeEventListener("pointermove", mov); document.removeEventListener("visibilitychange", vis); gl.getExtension("WEBGL_lose_context")?.loseContext(); },
  };
}
