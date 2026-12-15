import { emblemaSVG } from "../shared/emblema.js";
import { preencherIcones, icone } from "../shared/icones.js";
import { montarFundo } from "../shared/fundo.js";
import { aoMudarQualidade, qualidade } from "../shared/desempenho.js";
import { montarMascote, assetsPrivados } from "../shared/mascote.js";
import { montarPersonagem } from "../shared/personagem.js";

const BASE_PRIVADA = "../assets/private/mascot/";
const forcarPublico = new URLSearchParams(location.search).has("publico");

const reduz = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- emblemas ---------- */
$$("[data-emblema]").forEach((el, i) => {
  el.innerHTML = emblemaSVG(`em${i}`, { raios: !["mini", "fundo"].includes(el.dataset.emblema) });
});
preencherIcones();

/* ---------- fundo WebGL ---------- */
const fundo = montarFundo($("[data-fundo]"), { forca: 1, escala: 0.5, fps: 40 });

/* ---------- título letra a letra ---------- */
$$(".hero__titulo [data-glitch]").forEach((parte, j) => {
  const txt = parte.textContent; parte.textContent = "";
  [...txt].forEach((ch, k) => { const s = document.createElement("span"); s.className = "letra"; s.style.setProperty("--k", k + j * 6); s.textContent = ch; parte.appendChild(s); });
});

/* ---------- boot ---------- */
const boot = $("[data-boot]");
const lerSessao = (k) => { try { return sessionStorage.getItem(k); } catch { return null; } };
if (boot && !reduz && !lerSessao("pck-boot")) {
  document.body.classList.add("carregando");
  setTimeout(() => {
    boot.classList.add("saiu");
    document.body.classList.remove("carregando");
    try { sessionStorage.setItem("pck-boot", "1"); } catch {}
    glitch();
  }, 1900);
} else if (boot) { boot.remove(); setTimeout(glitch, 300); }

/* ---------- glitch do título ---------- */
const titulo = $(".hero__titulo");
function glitch() {
  if (!titulo || reduz) return;
  titulo.classList.remove("glitch"); void titulo.offsetWidth; titulo.classList.add("glitch");
}
setInterval(glitch, 5200);

/* ---------- troca de palavra ---------- */
const troca = $("[data-troca]");
if (troca && !reduz) {
  const palavras = troca.dataset.troca.split("|"); let i = 0;
  setInterval(() => {
    troca.classList.add("trocando");
    setTimeout(() => { i = (i + 1) % palavras.length; troca.textContent = palavras[i]; troca.classList.remove("trocando"); }, 300);
  }, 2200);
}

/* ---------- topo, progresso, menu ---------- */
const topo = $("[data-topo]"); const barra = $("[data-progresso]");
let ultimoY = 0;
function aoRolar() {
  const y = scrollY; const max = document.documentElement.scrollHeight - innerHeight;
  barra.style.setProperty("--p", max > 0 ? (y / max).toFixed(4) : 0);
  topo.classList.toggle("rolado", y > 30);
  topo.classList.toggle("escondido", y > 400 && y > ultimoY && !$(".menu.aberto"));
  ultimoY = y;
  missoesProgresso();
}
addEventListener("scroll", () => requestAnimationFrame(aoRolar), { passive: true });

const menuBotao = $("[data-menu-botao]"); const menu = $("#menu");
menuBotao.addEventListener("click", () => {
  const aberto = menu.classList.toggle("aberto");
  menuBotao.setAttribute("aria-expanded", aberto);
});
$$("#menu a").forEach((a) => a.addEventListener("click", () => { menu.classList.remove("aberto"); menuBotao.setAttribute("aria-expanded", false); }));

// link ativo
const secoes = $$("main section[id]");
const obsAtivo = new IntersectionObserver((ents) => {
  ents.forEach((e) => { if (e.isIntersecting) $$("#menu a").forEach((a) => a.classList.toggle("ativo", a.hash === "#" + e.target.id)); });
}, { rootMargin: "-45% 0px -50% 0px" });
secoes.forEach((s) => obsAtivo.observe(s));

/* ---------- revelações e contadores ---------- */
const revelar = new IntersectionObserver((ents) => {
  ents.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add("visivel");
    $$("[data-conta]", e.target).forEach(conta);
    if (e.target.matches("[data-conta]")) conta(e.target);
    revelar.unobserve(e.target);
  });
}, { threshold: 0.15 });
// atraso escalonado entre irmãos
$$("[data-revela]").forEach((el) => {
  const irmaos = [...el.parentElement.children].filter((c) => c.hasAttribute("data-revela"));
  el.style.setProperty("--atraso", `${Math.min(irmaos.indexOf(el), 6) * 0.09}s`);
  revelar.observe(el);
});
$$(".modulo, [data-fluxo]").forEach((el) => revelar.observe(el));

function conta(el) {
  if (el.dataset.contado) return; el.dataset.contado = 1;
  const alvo = +el.dataset.conta; const t0 = performance.now(); const dur = 1400;
  const passo = (t) => {
    const k = Math.min(1, (t - t0) / dur); const e = 1 - Math.pow(1 - k, 4);
    el.textContent = Math.round(alvo * e).toLocaleString("pt-BR");
    if (k < 1) requestAnimationFrame(passo);
  };
  reduz ? (el.textContent = alvo) : requestAnimationFrame(passo);
}

/* ---------- luz do cursor, magnetismo, inclinação ---------- */
const luz = $("[data-luz]");
const fino = matchMedia("(pointer: fine)").matches;
if (fino && !reduz) {
  addEventListener("pointermove", (e) => {
    luz.style.setProperty("--x", e.clientX + "px"); luz.style.setProperty("--y", e.clientY + "px");
  }, { passive: true });

  $$("[data-magnetico]").forEach((b) => {
    b.addEventListener("pointermove", (e) => {
      const r = b.getBoundingClientRect();
      b.style.setProperty("--bx", `${(e.clientX - r.left - r.width / 2) * 0.25}px`);
      b.style.setProperty("--by", `${(e.clientY - r.top - r.height / 2) * 0.35}px`);
    });
    b.addEventListener("pointerleave", () => { b.style.setProperty("--bx", "0px"); b.style.setProperty("--by", "0px"); });
  });

  $$("[data-inclina]").forEach((c) => {
    c.addEventListener("pointermove", (e) => {
      const r = c.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width; const y = (e.clientY - r.top) / r.height;
      c.style.setProperty("--mx", `${x * 100}%`); c.style.setProperty("--my", `${y * 100}%`);
      c.style.setProperty("--rx", `${(0.5 - y) * 8}deg`); c.style.setProperty("--ry", `${(x - 0.5) * 10}deg`);
      if (c.classList.contains("recurso")) c.style.transform = `perspective(900px) rotateX(${(0.5 - y) * 6}deg) rotateY(${(x - 0.5) * 8}deg)`;
    });
    c.addEventListener("pointerleave", () => { c.style.setProperty("--rx", "0deg"); c.style.setProperty("--ry", "0deg"); if (c.classList.contains("recurso")) c.style.transform = ""; });
  });

  const palco = $("[data-palco]"); const mira = $("[data-mira]");
  addEventListener("pointermove", (e) => {
    const x = e.clientX / innerWidth - 0.5; const y = e.clientY / innerHeight - 0.5;
    palco.style.transform = `translate3d(${x * -14}px, ${y * -10}px, 0)`;
    mira.style.setProperty("--x", e.clientX + "px"); mira.style.setProperty("--y", e.clientY + "px");
    mira.classList.toggle("sobre", !!e.target.closest("a, button, [data-inclina], .vitrine__alvo"));
  }, { passive: true });
  addEventListener("pointerdown", (e) => {
    for (let i = 0; i < 12; i++) {
      const f = document.createElement("i"); f.className = "faisca"; f.style.left = e.clientX + "px"; f.style.top = e.clientY + "px";
      const a = Math.random() * 6.28, d = 30 + Math.random() * 50; f.style.setProperty("--dx", Math.cos(a) * d + "px"); f.style.setProperty("--dy", Math.sin(a) * d + "px");
      if (i % 4 === 0) f.style.background = "var(--ambar)"; document.body.appendChild(f); setTimeout(() => f.remove(), 750);
    }
  });
}

/* ---------- fundo de circuito ---------- */
// Linhas e pontos fixos são desenhados uma vez numa camada própria; a cada
// quadro só os pulsos (sprite pronto) e o piscar de poucas estrelas mudam.
(function circuito() {
  const cv = $("[data-circuito]"); if (!cv) return;
  const ctx = cv.getContext("2d");
  let dpr = 1, W, H, linhas = [], pulsos = [], estrelas = [], base = null, nivelC = 2, sprite = null;
  function monta() {
    dpr = Math.min(devicePixelRatio || 1, nivelC === 2 ? 1.25 : 1);
    W = cv.width = Math.round(innerWidth * dpr); H = cv.height = Math.round(innerHeight * dpr);
    cv.style.width = innerWidth + "px"; cv.style.height = innerHeight + "px";
    const passo = 46 * dpr; linhas = [];
    for (let k = 0; k < 26; k++) {
      let x = Math.round(Math.random() * W / passo) * passo, y = Math.round(Math.random() * H / passo) * passo;
      const pts = [[x, y]];
      for (let s = 0; s < 5; s++) {
        if (Math.random() < 0.5) x += (Math.random() < 0.5 ? -1 : 1) * passo * (1 + (Math.random() * 3 | 0));
        else y += (Math.random() < 0.5 ? -1 : 1) * passo * (1 + (Math.random() * 3 | 0));
        pts.push([x, y]);
      }
      // comprimentos pré-calculados para posicionar o pulso sem refazer contas
      const seg = []; let tot = 0;
      for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); tot += d; }
      linhas.push({ pts, seg, tot });
    }
    estrelas = Array.from({ length: 90 }, () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.3 * dpr + .2, f: Math.random() * 6.28, c: Math.random() < .15 ? "245,184,77" : Math.random() < .5 ? "139,234,72" : "200,206,215" }));
    pulsos = linhas.map((l) => ({ l, t: Math.random(), v: 0.0024 + Math.random() * 0.004 }));
    // camada estática: linhas, terminais e estrelas em brilho médio
    base = document.createElement("canvas"); base.width = W; base.height = H;
    const b = base.getContext("2d");
    b.lineWidth = dpr; b.strokeStyle = "rgba(139,234,72,0.07)"; b.fillStyle = "rgba(139,234,72,0.18)";
    linhas.forEach(({ pts }) => { b.beginPath(); pts.forEach(([x, y], i) => (i ? b.lineTo(x, y) : b.moveTo(x, y))); b.stroke(); const [ex, ey] = pts[pts.length - 1]; b.fillRect(ex - 2 * dpr, ey - 2 * dpr, 4 * dpr, 4 * dpr); });
    estrelas.forEach((s) => { b.fillStyle = `rgba(${s.c},0.3)`; b.beginPath(); b.arc(s.x, s.y, s.r, 0, 6.28); b.fill(); });
    // sprite do pulso
    const R = Math.ceil(10 * dpr); sprite = document.createElement("canvas"); sprite.width = sprite.height = R * 2;
    const sg = sprite.getContext("2d"); const g = sg.createRadialGradient(R, R, 0, R, R, R);
    g.addColorStop(0, "rgba(200,255,150,0.9)"); g.addColorStop(1, "rgba(139,234,72,0)"); sg.fillStyle = g; sg.fillRect(0, 0, R * 2, R * 2);
    desenha(performance.now());
  }
  function ponto({ pts, seg, tot }, t) {
    let alvo = t * tot;
    for (let i = 0; i < seg.length; i++) {
      if (alvo <= seg[i]) { const k = alvo / seg[i]; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k]; }
      alvo -= seg[i];
    }
    return pts[pts.length - 1];
  }
  let rolY = 0, rodando = false, ultimo = 0;
  addEventListener("scroll", () => { rolY = scrollY; }, { passive: true });
  function desenha(t) {
    ctx.clearRect(0, 0, W, H);
    const desloc = (rolY * 0.15 * dpr) % H, R = sprite.width / 2;
    for (let rep = 0; rep < 2; rep++) {
      const oy = rep * H - desloc;
      if (oy > H || oy + H < 0) continue;
      ctx.drawImage(base, 0, oy);
      if (nivelC > 0) for (let k = 0; k < estrelas.length; k += 3) { const s = estrelas[k]; const a = 0.35 * Math.max(0, Math.sin(t / 900 + s.f)); if (a < 0.05) continue; ctx.fillStyle = `rgba(${s.c},${a})`; ctx.fillRect(s.x - s.r, s.y + oy - s.r, s.r * 2, s.r * 2); }
      for (const p of pulsos) { const [x, y] = ponto(p.l, p.t); ctx.drawImage(sprite, x - R, y + oy - R); }
    }
  }
  function quadro(t) {
    if (document.hidden || reduz || nivelC === 0) { rodando = false; return; }
    requestAnimationFrame(quadro);
    if (t - ultimo < 1000 / 30) return;
    const passo = ultimo ? Math.min(3, (t - ultimo) / 33.3) : 1; ultimo = t;
    pulsos.forEach((p) => { p.t += p.v * passo; if (p.t > 1) p.t = 0; });
    desenha(t);
  }
  const liga = () => { if (!rodando && !document.hidden && !reduz && nivelC > 0) { rodando = true; ultimo = 0; requestAnimationFrame(quadro); } };
  document.addEventListener("visibilitychange", liga);
  aoMudarQualidade((n) => { const antes = nivelC; nivelC = n; if (!W || (antes === 2) !== (n === 2)) monta(); liga(); });
  addEventListener("resize", monta);
  if (!W) monta();
  liga();
})();

/* ---------- núcleo 3D atrás do emblema (three.js, sob demanda) ---------- */
(async function nucleo() {
  const cv = $("[data-nucleo-3d]"); if (!cv || reduz) return;
  let THREE;
  try { THREE = await import("three"); } catch { return; }
  const r = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, powerPreference: "low-power" });
  const cena = new THREE.Scene(); const cam = new THREE.PerspectiveCamera(40, 1, 0.1, 100); cam.position.z = 9;
  const grupo = new THREE.Group(); cena.add(grupo);

  // anel de partículas em órbita
  const N = 1400; const pos = new Float32Array(N * 3); const cor = new Float32Array(N * 3);
  const verde = new THREE.Color("#8bea48"), ambar = new THREE.Color("#f5b84d"), metal = new THREE.Color("#a9b2bf");
  for (let i = 0; i < N; i++) {
    const a = Math.random() * Math.PI * 2; const raio = 3.3 + (Math.random() - 0.5) * 0.9 + (i % 7 === 0 ? 0.9 : 0);
    pos[i * 3] = Math.cos(a) * raio; pos[i * 3 + 1] = (Math.random() - 0.5) * 0.25; pos[i * 3 + 2] = Math.sin(a) * raio;
    const c = i % 11 === 0 ? ambar : i % 3 === 0 ? metal : verde; cor.set([c.r, c.g, c.b], i * 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(cor, 3));
  const pontos = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.04, vertexColors: true, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  pontos.rotation.x = 0.42; grupo.add(pontos);

  // icosaedro aramado e toro de engrenagem
  const ico = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(2.6, 1)), new THREE.LineBasicMaterial({ color: "#8a80a8", transparent: true, opacity: 0.22 }));
  grupo.add(ico);
  const toro = new THREE.Mesh(new THREE.TorusGeometry(3.9, 0.012, 6, 160), new THREE.MeshBasicMaterial({ color: "#f5b84d", transparent: true, opacity: 0.5 }));
  toro.rotation.x = 1.2; grupo.add(toro);

  function ajusta() { const w = cv.clientWidth, h = cv.clientHeight; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  let nivelN = 2, visivel = true, mx = 0, my = 0, rodando = false, ultimo = 0;
  const liga = () => { if (!rodando && visivel && !document.hidden && nivelN > 0) { rodando = true; requestAnimationFrame(quadro); } };
  aoMudarQualidade((n) => { nivelN = n; r.setPixelRatio(Math.min(devicePixelRatio, [0.75, 1, 1.5][n])); ajusta(); liga(); });
  addEventListener("resize", ajusta);
  new IntersectionObserver(([e]) => { visivel = e.isIntersecting; liga(); }).observe(cv);
  document.addEventListener("visibilitychange", liga);
  addEventListener("pointermove", (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });
  function quadro(t) {
    if (!visivel || document.hidden || nivelN === 0) { rodando = false; return; }
    requestAnimationFrame(quadro);
    if (t - ultimo < 1000 / 30) return; ultimo = t;
    pontos.rotation.y = t * 0.00012; ico.rotation.y = -t * 0.0002; ico.rotation.x = t * 0.0001; toro.rotation.z = t * 0.0003;
    grupo.rotation.y += (mx * 0.5 - grupo.rotation.y) * 0.04; grupo.rotation.x += (my * 0.3 - grupo.rotation.x) * 0.04;
    r.render(cena, cam);
  }
  liga();
})();

/* ---------- fluxo: acende nós em sequência ---------- */
(function fluxo() {
  const f = $("[data-fluxo]"); if (!f) return; const nos = $$(".fluxo__no", f); let i = 0;
  setInterval(() => { if (!f.classList.contains("visivel")) return; nos.forEach((n, k) => n.classList.toggle("aceso", k === i)); i = (i + 1) % nos.length; }, 800);
})();

/* ---------- missões: progresso pela rolagem ---------- */
const lista = $("[data-missoes]"); const missoes = $$(".missao");
function missoesProgresso() {
  if (!lista) return;
  const r = lista.getBoundingClientRect(); const k = Math.max(0, Math.min(1, (innerHeight * 0.75 - r.top) / r.height));
  lista.style.setProperty("--feito", k.toFixed(3));
  missoes.forEach((m, i) => m.classList.toggle("feita", k >= (i + 0.6) / missoes.length));
}
missoesProgresso();

/* ---------- demo simulada ---------- */
const ROTEIROS = {
  ola: {
    arquivo: "Main.java",
    codigo: `public class Main {
    public static void main(String[] args) {
        // primeiro programa no Praxis CK
        String nome = "Praxis";
        System.out.println("Olá, " + nome + "!");
    }
}`,
    execucao: [
      ["meta", "$ javac Main.java\n"], ["ok", "✓ compilado em 0,6 s\n"], ["meta", "$ java Main\n"],
      ["out", "Olá, Praxis!\n"], ["meta", "\nprocesso encerrado · código 0 · 0,3 s\n"],
    ],
    fim: "ok",
  },
  calc: {
    arquivo: "Calculadora.java",
    codigo: `import java.util.Scanner;

public class Calculadora {
    public static void main(String[] args) {
        Scanner entrada = new Scanner(System.in);
        System.out.print("Primeiro número: ");
        double a = entrada.nextDouble();
        System.out.print("Segundo número: ");
        double b = entrada.nextDouble();
        System.out.println("Soma: " + (a + b));
    }
}`,
    execucao: [
      ["meta", "$ javac Calculadora.java\n"], ["ok", "✓ compilado em 0,7 s\n"], ["meta", "$ java Calculadora\n"],
      ["out", "Primeiro número: "], ["in", "12\n", 500], ["out", "Segundo número: "], ["in", "30\n", 500],
      ["out", "Soma: 42.0\n"], ["meta", "\nprocesso encerrado · código 0 · 4,1 s (aguardando você)\n"],
    ],
    fim: "ok",
  },
  erro: {
    arquivo: "Main.java",
    codigo: `public class Main {
    public static void main(String[] args) {
        int idade = 17
        if (idade >= 18) {
            System.out.println("pode votar");
        }
    }
}`,
    linhaErro: 3,
    execucao: [
      ["meta", "$ javac Main.java\n"],
      ["err", "Main.java:3: error: ';' expected\n        int idade = 17\n                      ^\n1 error\n"],
      ["didatica", "Erro de compilação: faltou o ponto e vírgula no fim da linha 3. Em Java, toda instrução termina com ';'. Como a compilação falhou, nada foi executado."],
    ],
    fim: "erro",
  },
};

// realce em uma passada só: cada token vira um span, sem reprocessar o HTML gerado
const TOKENS = /(\/\/.*$)|("[^"]*"?)|\b(public|static|void|class|import|new|if|else|return|for|while)\b|\b(String|int|double|Scanner|System)\b|\b(\d+)\b|\.(println|print|nextDouble|out)\b/g;
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
function realca(linha) {
  let html = "", ult = 0;
  linha.replace(TOKENS, (m, com, str, kw, tipo, num, met, pos) => {
    html += esc(linha.slice(ult, pos));
    if (com) html += `<span class="tk-c">${esc(com)}</span>`;
    else if (str) html += `<span class="tk-s">${esc(str)}</span>`;
    else if (kw) html += `<span class="tk-k">${kw}</span>`;
    else if (tipo) html += `<span class="tk-t">${tipo}</span>`;
    else if (num) html += `<span class="tk-n">${num}</span>`;
    else if (met) html += `.<span class="tk-m">${met}</span>`;
    ult = pos + m.length; return m;
  });
  return html + esc(linha.slice(ult));
}

const demo = $("[data-demo]");
if (demo) {
  const codigoEl = $("[data-codigo]", demo), linhasEl = $("[data-linhas]", demo), saida = $("[data-saida]", demo);
  const estado = $("[data-estado]", demo), botao = $("[data-executar]", demo), abaNome = $("[data-aba-nome]", demo);
  let atual = "ola", token = 0, iniciou = false;

  async function digita(nome) {
    const t = ++token; const r = ROTEIROS[nome];
    abaNome.textContent = r.arquivo; $(".janela__titulo", demo).textContent = "Praxis CK · " + r.arquivo; saida.innerHTML = ""; setEstado("pronto", "");
    const linhas = r.codigo.split("\n"); codigoEl.innerHTML = ""; linhasEl.innerHTML = "";
    for (let i = 0; i < linhas.length; i++) {
      linhasEl.insertAdjacentHTML("beforeend", "<li></li>");
      const div = document.createElement("div"); codigoEl.appendChild(div);
      if (r.linhaErro === i + 1) div.className = "linha-erro";
      const l = linhas[i];
      if (reduz) { div.innerHTML = realca(l) || " "; continue; }
      for (let c = 1; c <= l.length; c += 3) { if (t !== token) return; div.innerHTML = realca(l.slice(0, c)); await espera(12); }
      div.innerHTML = realca(l) || " "; await espera(40);
    }
    return t === token;
  }
  function setEstado(txt, cls) { estado.textContent = txt; estado.className = "terminal__estado " + cls; }
  async function executa() {
    const t = token; const r = ROTEIROS[atual]; botao.disabled = true; saida.innerHTML = "";
    setEstado("compilando…", "executando");
    for (const [tipo, txt, pausa] of r.execucao) {
      if (t !== token) return;
      await espera(pausa || (tipo === "meta" ? 380 : 260));
      if (tipo === "ok" || tipo === "out") setEstado("executando", "executando");
      const span = document.createElement("span"); span.className = "t-" + tipo;
      if (tipo === "in") { for (const ch of txt) { span.textContent += ch; await espera(90); } }
      else span.textContent = txt;
      saida.appendChild(span); saida.scrollTop = saida.scrollHeight;
    }
    setEstado(r.fim === "ok" ? "concluído" : "erro de compilação", r.fim === "ok" ? "ok" : "erro");
    if (r.fim === "ok") fundo.pulso();
    botao.disabled = false;
  }
  async function roteiro(nome) {
    atual = nome;
    $$("[data-roteiro]", demo).forEach((b) => b.setAttribute("aria-selected", b.dataset.roteiro === nome));
    if (await digita(nome)) executa();
  }
  $$("[data-roteiro]", demo).forEach((b) => b.addEventListener("click", () => roteiro(b.dataset.roteiro)));
  botao.addEventListener("click", () => { token++; executa(); });
  new IntersectionObserver(([e]) => { if (e.isIntersecting && !iniciou) { iniciou = true; roteiro("ola"); } }, { threshold: 0.3 }).observe(demo);
}

/* ---------- mentor ---------- */
const CONVERSAS = {
  professor: [["eu", "Por que meu programa não compila?"], ["mentor", "Vamos por partes. A mensagem aponta a <code>linha 3</code>. Leia a linha em voz alta: o que vem logo depois de <code>17</code>?"], ["eu", "Nada… ah, falta o ponto e vírgula!"], ["mentor", "Isso. Corrija e rode de novo. Quer um exercício curto sobre o fim de instruções?"]],
  explicador: [["eu", "O que é o Scanner?"], ["mentor", "Pense no <code>prompt()</code> do navegador: ele espera alguém digitar. O <code>Scanner</code> faz isso no terminal, lendo o que você escreve."], ["mentor", "A diferença: em Java você escolhe o tipo da leitura, como <code>nextInt()</code> ou <code>nextDouble()</code>."]],
  revisor: [["eu", "Pode revisar minha calculadora?"], ["mentor", "Funciona para os casos comuns. Dois pontos para pensar: o que acontece se o segundo número for <code>0</code> na divisão?"], ["mentor", "E se a pessoa digitar uma letra? Não vou dar a resposta ainda: tente tratar um caso de cada vez."]],
  criador: [["eu", "Cria um desafio de loops pra mim?"], ["mentor", "Desafio médio: leia números até o usuário digitar <code>0</code> e mostre a soma e a média. Restrição: use <code>do-while</code>."], ["mentor", "Casos públicos: <code>4 6 0 → soma 10, média 5.0</code>. Quer dicas graduais?"]],
  guia: [["eu", "O que estudo depois de if/else?"], ["mentor", "Você concluiu Entrada e decisão. O próximo passo natural é <code>switch</code>, e depois o módulo Repetição."], ["mentor", "Sua missão 3 da calculadora usa exatamente esses dois. Quer abri-la?"]],
};
const PROMPT = `Contexto (selecionado por você):
Arquivo: Main.java, linhas 1 a 8
Erro do compilador: Main.java:3: error: ';' expected

Papel: <mark>{papel}</mark>
Regras: explique em português, para iniciante, com
analogia em JavaScript se ajudar. Não entregue a
solução completa; dê dicas graduais.
Chave de API: <mark>[removida da prévia]</mark>`;

const conversa = $("[data-conversa]"); const avatar = $(".mentor__avatar"); let avatar3d = null; const prompt = $("[data-prompt]");
let tokMentor = 0;
async function mentor(papel) {
  const t = ++tokMentor; conversa.innerHTML = "";
  prompt.innerHTML = PROMPT.replace("{papel}", $(`[data-papel="${papel}"]`).textContent);
  for (const [quem, txt] of CONVERSAS[papel]) {
    if (t !== tokMentor) return;
    if (quem === "mentor") {
      const d = document.createElement("div"); d.className = "digitando"; d.innerHTML = "<i></i><i></i><i></i>";
      conversa.appendChild(d); avatar3d?.estado("pensando"); await espera(reduz ? 0 : 900); d.remove(); avatar3d?.estado("explicando");
    } else await espera(reduz ? 0 : 500);
    if (t !== tokMentor) return;
    conversa.insertAdjacentHTML("beforeend", `<div class="balao ${quem === "eu" ? "balao--eu" : ""}">${txt}</div>`);
  }
  setTimeout(() => t === tokMentor && avatar3d?.estado("concorda"), 1600);
}
$$("[data-papel]").forEach((b) => b.addEventListener("click", () => {
  $$("[data-papel]").forEach((x) => x.classList.toggle("papel--ativo", x === b)); mentor(b.dataset.papel);
}));
new IntersectionObserver(([e], o) => { if (e.isIntersecting) { mentor("professor"); o.disconnect(); } }, { threshold: 0.3 }).observe($(".mentor__cena"));
$("[data-copiar]").addEventListener("click", async (e) => {
  const rotulo = $("b", e.currentTarget);
  try { await navigator.clipboard.writeText(prompt.textContent); rotulo.textContent = "Copiado"; } catch { rotulo.textContent = "Selecione e copie"; }
  setTimeout(() => (rotulo.textContent = "Copiar prompt"), 1800);
});

/* ---------- pausa de animações CSS fora da tela ---------- */
const pausar = new IntersectionObserver((ents) => ents.forEach((e) => e.target.classList.toggle("fora", !e.isIntersecting)));
$$(".faixa, .hero__palco, .metas, .download__cartao, .vitrine, .divisor").forEach((el) => pausar.observe(el));

aoRolar();

/* ============================================================
   v2: personagens, vitrine, divisores, estilhaços, embaralhar
   ============================================================ */
const ROTULOS = {
  decolagem: ["foguete", "Decolar"], voo: ["chama", "Voar"], vooHeroico: ["raio", "Voo heroico"], vooOrbital: ["orbita", "Órbita"],
  pouso: ["pouso", "Pousar"], pousoHeroico: ["estrela", "Pouso heroico"], energia: ["esfera", "Esfera de energia"], comemoracao: ["trofeu", "Comemoração"],
  saudacao: ["acenar", "Saudação"], pensando: ["pensar", "Pensando"], explicando: ["falar", "Explicando"], acerto: ["check", "Acerto"],
  erro: ["erro", "Erro"], incentivo: ["concordar", "Incentivo"], surpresa: ["alerta", "Surpresa"], concorda: ["concordar", "Concorda"],
  nega: ["xis", "Nega"], varredura: ["radar", "Varredura"], inicializacao: ["executar", "Inicializa"], encerramento: ["parar", "Desliga"],
};
const NOMES_HUD = { inicializacao: "inicializando", repouso: "em repouso", saudacao: "saudação", pensando: "pensando", explicando: "explicando", energia: "carregando energia",
  acerto: "acerto", comemoracao: "comemorando", erro: "reagindo ao erro", incentivo: "incentivando", surpresa: "surpreso", concorda: "concorda", nega: "nega", varredura: "varredura",
  decolagem: "decolando", voo: "voando", vooHeroico: "voo heroico", vooOrbital: "em órbita", pouso: "pousando", pousoHeroico: "pouso heroico", encerramento: "desligando" };
const VOOS = ["decolagem", "voo", "vooHeroico", "vooOrbital", "pouso", "pousoHeroico", "energia"];

(async function personagens() {
  const priv = forcarPublico ? null : await assetsPrivados(BASE_PRIVADA);
  const glbCorpo = priv ? priv.corpo.glb : null;
  const hudEstado = $("[data-estado-hero]");

  // herói: corpo inteiro com coreografia própria (sem o GLB local, só o emblema)
  const hostHero = $('[data-personagem="hero"]');
  const hero = await montarPersonagem(hostHero, {
    glb: glbCorpo, enquadre: { margem: 1.02, alturaVoo: 0.42 }, fps: 60, inicial: "pousoHeroico",
    aoMudar: (n) => { hudEstado.textContent = NOMES_HUD[n] || n; },
  });
  hostHero.addEventListener("impacto", () => fundo.pulso());
  if (!reduz && hero.modo === "3d") {
    const ciclo = [["saudacao", 4.2], ["decolagem", 2], ["voo", 5], ["vooHeroico", 5.5], ["vooOrbital", 7], ["pousoHeroico", 4.4], ["explicando", 5], ["energia", 4.5],
      ["pensando", 4.5], ["comemoracao", 4], ["decolagem", 2], ["voo", 4], ["pouso", 3], ["varredura", 4.5]];
    let i = -1;
    const passo = () => { if (!document.hidden) { i = (i + 1) % ciclo.length; hero.estado(ciclo[i][0]); } setTimeout(passo, ciclo[Math.max(i, 0)][1] * 1000); };
    setTimeout(passo, 4200);
  }

  // avatar do mentor: totem (privado) ou emblema
  const hostMentor = $('[data-personagem="mentor"]');
  new IntersectionObserver(async ([e], o) => { if (!e.isIntersecting) return; o.disconnect();
    avatar3d = await montarMascote(hostMentor, { ...(priv ? priv.totem : { glb: null }), segueMouse: false, inicial: "repouso", fps: 30, enquadre: { margem: 1.05 } }); }, { rootMargin: "300px" }).observe(hostMentor);

  // vitrine
  const alvo = $('[data-personagem="vitrine"]'); const lista = $("[data-animacoes]"); const clipEl = $("[data-vitrine-clip]");
  let vitrine = null;
  const montarVitrine = async () => {
    if (vitrine) return;
    vitrine = await montarPersonagem(alvo, { glb: glbCorpo, enquadre: { margem: 1.0, alturaVoo: 0.45 }, inicial: "repouso", segueMouse: false,
      aoMudar: (n) => { clipEl.textContent = "praxis." + n; $$(".anim", lista).forEach((b) => b.classList.toggle("on", b.dataset.estado === n && n !== "repouso")); } });
    alvo.addEventListener("impacto", () => fundo.pulso());
  };
  const DURS = { decolagem: 2, pouso: 2.4, pousoHeroico: 3.6, comemoracao: 3.6, saudacao: 3.4, acerto: 2, erro: 2.6, incentivo: 2.4, surpresa: 1.8, concorda: 1.6, nega: 1.7, inicializacao: 2.6, encerramento: 2.4 };
  lista.innerHTML = Object.keys(ROTULOS).map((e) => {
    const [ic, nome] = ROTULOS[e]; const dur = DURS[e] || 3;
    const tipo = VOOS.includes(e) ? "voo + propulsores" : DURS[e] ? "gesto" : "contínuo";
    return `<button class="anim${VOOS.includes(e) ? " anim--voo" : ""}" data-estado="${e}" style="--dur:${dur}s"><span data-icone="${ic}" data-icone-classe="ic--brilho"></span><span>${nome}<small>${tipo}</small></span></button>`;
  }).join("");
  preencherIcones(lista);
  $$(".anim", lista).forEach((b) => b.addEventListener("click", async () => { await montarVitrine(); vitrine.estado(b.dataset.estado); if (["acerto", "comemoracao"].includes(b.dataset.estado)) fundo.pulso(); }));
  let giro = 0;
  $$("[data-girar]").forEach((b) => b.addEventListener("click", () => { giro += +b.dataset.girar * 0.9; vitrine?.girar(giro); }));
  let arrasto = null;
  alvo.addEventListener("pointerdown", (e) => { arrasto = { x: e.clientX, g: giro }; alvo.setPointerCapture(e.pointerId); alvo.style.cursor = "grabbing"; });
  alvo.addEventListener("pointermove", (e) => { if (!arrasto) return; giro = arrasto.g + (e.clientX - arrasto.x) * 0.012; vitrine?.girar(giro); });
  alvo.addEventListener("pointerup", () => { arrasto = null; alvo.style.cursor = ""; });
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { montarVitrine().then(() => vitrine.estado("pousoHeroico")); o.disconnect(); } }, { rootMargin: "200px" }).observe(alvo);

  $("[data-nota-personagem]").textContent = priv
    ? "Personagem privado: aparece só na sua versão local e nunca vai para o repositório. Arraste para girar."
    : "Os arquivos do personagem ficam só na máquina do dono. Sem eles, a página mostra o emblema do Praxis CK.";
})();

/* divisores de circuito */
$$("main > section.secao").forEach((sec, i) => {
  const d = document.createElement("div"); d.className = "divisor"; d.setAttribute("aria-hidden", "true");
  const w = 1200, y = 35, j = (i % 2 ? -1 : 1) * 18;
  d.innerHTML = `<svg viewBox="0 0 ${w} 70" preserveAspectRatio="none">
    <path d="M0 ${y} H${w * .28} l18 ${j} H${w * .5} l14 ${-j} H${w}"/>
    <path class="d2" d="M${w * .18} ${y + 14} H${w * .38} l12 ${-j / 2} H${w * .66}"/>
    <circle cx="${w * .5}" cy="${y + j}" r="4"/><circle cx="${w * .66}" cy="${y + 14 - j / 2}" r="3"/></svg>`;
  sec.before(d);
  $$("path", d).forEach((p) => p.style.setProperty("--L", Math.ceil(p.getTotalLength ? p.getTotalLength() : 1400)));
  revelar.observe(d);
});

/* estilhaços hexagonais com paralaxe */
(function estilhacos() {
  const host = $("[data-estilhacos]"); if (!host || reduz) return;
  const itens = Array.from({ length: 16 }, (_, i) => {
    const e = document.createElement("i"); e.className = "estilhaco" + (i % 5 === 0 ? " estilhaco--ambar" : "");
    const s = 18 + Math.random() * 70; e.style.setProperty("--s", s + "px"); e.style.left = Math.random() * 100 + "%"; e.style.top = Math.random() * 100 + "%";
    e.style.setProperty("--r", Math.random() * 60 + "deg"); e.style.setProperty("--o", (0.25 + Math.random() * 0.5).toFixed(2));
    host.appendChild(e); return { e, k: 0.05 + Math.random() * 0.35, r: Math.random() * 60, v: (Math.random() - 0.5) * 0.04 };
  });
  const move = () => { const y = scrollY; itens.forEach((it) => { it.e.style.setProperty("--py", ((y * it.k) % (innerHeight * 1.4)).toFixed(1)); it.e.style.setProperty("--r", (it.r + y * it.v).toFixed(1) + "deg"); }); };
  addEventListener("scroll", () => requestAnimationFrame(move), { passive: true }); move();
})();

/* títulos embaralhados ao aparecer */
const GLIFOS = "01<>{}[]/=+;:#$*%&ABCDEFX";
const embaralhar = new IntersectionObserver((ents) => ents.forEach((e) => {
  if (!e.isIntersecting || reduz) return; embaralhar.unobserve(e.target);
  const nos = []; const w = document.createTreeWalker(e.target, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) nos.push([n, n.textContent]);
  const t0 = performance.now(), dur = 900;
  const passo = (t) => {
    const k = Math.min(1, (t - t0) / dur);
    nos.forEach(([no, orig]) => { const fixo = Math.floor(orig.length * k); no.textContent = orig.slice(0, fixo) + [...orig.slice(fixo)].map((c) => (c === " " ? " " : GLIFOS[(Math.random() * GLIFOS.length) | 0])).join(""); });
    if (k < 1) requestAnimationFrame(passo); else nos.forEach(([no, orig]) => (no.textContent = orig));
  };
  requestAnimationFrame(passo);
}), { threshold: 0.6 });
$$("[data-embaralha]").forEach((h) => embaralhar.observe(h));
