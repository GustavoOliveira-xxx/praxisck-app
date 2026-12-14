import { emblemaSVG } from "../shared/emblema.js";
import { montarMascote, assetsPrivados } from "../shared/mascote.js";
import { montarPersonagem } from "../shared/personagem.js";
import { preencherIcones, icone } from "../shared/icones.js";
import { montarFundo } from "../shared/fundo.js";

const BASE_PRIVADA = "../assets/private/mascot/";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const reduz = matchMedia("(prefers-reduced-motion: reduce)").matches;

$("[data-emblema]").innerHTML = emblemaSVG("tt", { raios: false });
preencherIcones();
const fundo = montarFundo($("[data-fundo]"), { forca: 0.75, escala: 0.5, fps: 30 });

/* ---------- código do editor ---------- */
const CODIGO = `import java.util.Scanner;

public class Calculadora {
    public static void main(String[] args) {
        Scanner entrada = new Scanner(System.in);
        int opcao;

        do {
            System.out.println("1) Somar  2) Subtrair  0) Sair");
            System.out.print("Opção: ");
            opcao = entrada.nextInt();

            // missão 3: repetir até escolher 0
            double a = entrada.`;
const TOKENS = /(\/\/.*$)|("[^"]*"?)|\b(public|static|void|class|import|new|if|else|return|for|while|do)\b|\b(String|int|double|Scanner|System)\b|\b(\d+)\b|\.(println|print|nextInt|nextDouble|out)\b/g;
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
const linhas = CODIGO.split("\n");
$("[data-codigo]").innerHTML = linhas.map((l, i) => `<div class="${i === linhas.length - 1 ? "l-atual" : ""}">${realca(l) || " "}${i === linhas.length - 1 ? '<span class="cursor"></span>' : ""}</div>`).join("");
$("[data-linhas]").innerHTML = linhas.map((_, i) => `<li class="${i === linhas.length - 1 ? "atual" : ""}"></li>`).join("");
$("[data-mapa]").innerHTML = Array.from({ length: 40 }, (_, i) => `<i class="${i % 7 === 2 ? "v" : i % 9 === 4 ? "a" : ""}" style="width:${30 + ((i * 37) % 60)}%"></i>`).join("");

// sugestões do LSP aparecem e somem em ciclo
const sug = $("[data-sugestao]");
async function cicloSugestao() {
  while (true) {
    await espera(1800); sug.classList.add("on");
    const itens = $$("li", sug);
    for (let k = 0; k < 3; k++) { await espera(700); itens.forEach((li, j) => li.classList.toggle("ativa", j === (k + 1) % itens.length)); }
    await espera(900); sug.classList.remove("on"); itens.forEach((li, j) => li.classList.toggle("ativa", j === 0));
    await espera(4000);
  }
}
if (!reduz) cicloSugestao(); else sug.classList.add("on");

/* ---------- mascote e modos ---------- */
const alvo = $("[data-mascote]"); const rotuloEstado = $("[data-estado-mascote]"); const palco = $(".palco-mascote");
let mascote = null; let manifesto = null;
const NOMES = { repouso: "repouso", inicializacao: "inicializando", saudacao: "saudação", pensando: "pensando", processando: "processando", explicando: "explicando", acerto: "acerto!", erro: "vamos ajustar", incentivo: "você consegue", surpresa: "surpresa", concorda: "concorda", nega: "hmm, não" };

function mostraEstado(nome) {
  rotuloEstado.textContent = NOMES[nome] || nome;
  rotuloEstado.className = "palco-mascote__estado" + (nome === "erro" ? " erro" : nome === "processando" || nome === "pensando" ? " ambar" : "");
  $$("[data-e]").forEach((b) => b.classList.toggle("on", b.dataset.e === nome));
}

let priv = null, corpo = null, cenaVista = false;
async function montar(modo) {
  mascote?.destruir(); mascote = null; corpo?.destruir(); corpo = null;
  $("[data-app]").classList.toggle("publica", modo === "publica");
  $$("[data-modo]").forEach((b) => b.setAttribute("aria-checked", b.dataset.modo === modo));
  try { localStorage.setItem("pck-previa-modo", modo); } catch {}
  rotuloEstado.textContent = "carregando 3D…";
  if (modo === "pessoal" && !priv) priv = await assetsPrivados(BASE_PRIVADA);
  const fonte = modo === "pessoal" && priv ? priv.totem : { glb: null };
  mascote = await montarMascote(alvo, { ...fonte, aoMudar: mostraEstado, fps: 40, segueMouse: true, enquadre: { margem: fonte.glb ? 1.22 : 0.95 } });
  if (!cenaVista) { cenaVista = true; abrirCena("boas-vindas"); }
}
$$("[data-modo]").forEach((b) => b.addEventListener("click", () => montar(b.dataset.modo)));
const pedido = new URLSearchParams(location.search).get("modo");
montar(pedido === "publica" || pedido === "pessoal" ? pedido : (() => { try { return localStorage.getItem("pck-previa-modo"); } catch { return null; } })() || "pessoal");

let pausado = false;
$("[data-pausa]").addEventListener("click", (e) => { pausado = !pausado; mascote?.pausar?.(pausado); e.currentTarget.innerHTML = icone(pausado ? "play" : "pausa"); });

const FALAS = {
  saudacao: "Bom te ver de volta! Você parou na <b>Missão 3</b>: falta repetir o menu até a opção <code>0</code>.",
  pensando: "Deixa eu olhar esse <code>do-while</code>… a condição de saída está no lugar certo?",
  explicando: "O <code>do-while</code> roda o bloco pelo menos uma vez, e só depois testa a condição. Perfeito para menus.",
  acerto: "Todos os testes passaram! A <b>Missão 3</b> está concluída.",
  erro: "Sem problema: um teste falhou. Leia a diferença entre esperado e recebido, com calma.",
  incentivo: "Você já fez a parte difícil. Falta só tratar a opção inválida.",
  surpresa: "Opa! Esse programa entrou em loop infinito? Use <b>Cancelar</b> quando quiser.",
  concorda: "Isso mesmo: <code>nextInt()</code> lê um número inteiro.",
};
function fala(nome) { const f = $("[data-fala]"); if (!FALAS[nome]) return; f.innerHTML = FALAS[nome]; f.style.animation = "none"; void f.offsetWidth; f.style.animation = ""; }
function estado(nome) {
  if (mascote?.modo === "3d") mascote.estado(nome); else mostraEstado(nome);
  fala(nome);
  if (nome === "acerto") { palco.classList.remove("pulso"); void palco.offsetWidth; palco.classList.add("pulso"); confete(); }
  if (nome === "erro") { palco.classList.remove("pulso-erro"); void palco.offsetWidth; palco.classList.add("pulso-erro"); }
}
$$("[data-e]").forEach((b) => b.addEventListener("click", () => estado(b.dataset.e)));

/* ---------- execução e testes simulados ---------- */
const saida = $("[data-saida]"), est = $("[data-estado]"), statusExec = $("[data-status-exec]");
const bExec = $("[data-executar]"), bTestar = $("[data-testar]"), bCancelar = $("[data-cancelar]"), stdin = $("[data-stdin]");
let execToken = 0, aguardando = null;
function escreve(tipo, txt) { const s = document.createElement("span"); s.className = "t-" + tipo; s.textContent = txt; saida.appendChild(s); saida.scrollTop = saida.scrollHeight; }
function setEst(txt, cls) { est.textContent = txt; est.className = "terminal__estado " + (cls || ""); }
function ocupado(sim) { bExec.disabled = bTestar.disabled = sim; bCancelar.disabled = !sim; statusExec.textContent = sim ? "executando" : "parado"; }

async function executar() {
  const t = ++execToken; fundo.pulso(); saida.innerHTML = ""; ocupado(true); estado("processando");
  setEst("compilando…", "executando"); escreve("meta", "$ javac -d build src/*.java\n"); await espera(700); if (t !== execToken) return;
  escreve("ok", "✓ compilado em 0,8 s\n"); escreve("meta", "$ java -cp build Calculadora\n"); setEst("executando", "executando");
  escreve("out", "1) Somar  2) Subtrair  0) Sair\nOpção: ");
  stdin.focus(); stdin.placeholder = "o programa está esperando: digite 1 e Enter";
  const valor = await new Promise((res) => { aguardando = res; setTimeout(() => aguardando === res && res("1"), 4500); });
  aguardando = null; if (t !== execToken) return;
  escreve("in", valor + "\n"); await espera(300);
  escreve("out", "Primeiro número: "); await espera(400); escreve("in", "8\n"); escreve("out", "Segundo número: "); await espera(400); escreve("in", "5\n");
  escreve("out", "Resultado: 13.0\n1) Somar  2) Subtrair  0) Sair\nOpção: "); await espera(500); escreve("in", "0\n"); escreve("out", "Até logo!\n");
  escreve("meta", "\nprocesso encerrado · código 0 · 6,2 s\n"); setEst("concluído", "ok"); ocupado(false); stdin.placeholder = "digite a entrada do programa";
  estado("concorda");
}
async function testar() {
  const t = ++execToken; saida.innerHTML = ""; ocupado(true); estado("pensando"); setEst("testando…", "executando");
  escreve("meta", "$ praxis testar missao-3  (entradas pré-definidas, timeout 15 s)\n\n");
  const casos = [["menu aparece", true], ["opção 1 soma", true], ["repete até 0", true], ["opção 9 é inválida", true]];
  for (const [nome, ok] of casos) { await espera(550); if (t !== execToken) return; escreve(ok ? "ok" : "err", `${ok ? "✓" : "✗"} ${nome}\n`); }
  await espera(300); escreve("ok", "\n4/4 testes passaram · primeira conclusão registrada\n"); setEst("aprovado", "ok"); ocupado(false);
  estado("acerto"); fundo.pulso();
  setTimeout(() => abrirCena("festa"), 1400);
  $$(".checklist li").forEach((li, i) => setTimeout(() => li.classList.add("ok"), i * 180));
  $(".missao-card .barra i").style.setProperty("--v", 1);
  const chip = $(".missao-card .chip"); chip.textContent = "concluída"; chip.style.color = "var(--verde)"; chip.style.background = "rgba(139,234,72,.12)"; chip.style.boxShadow = "0 0 0 1px rgba(139,234,72,.35) inset";
}
bExec.addEventListener("click", executar);
bTestar.addEventListener("click", testar);
bCancelar.addEventListener("click", () => { execToken++; aguardando?.("") ; escreve("err", "\n■ execução cancelada pelo usuário · árvore de processos encerrada\n"); setEst("cancelado", "erro"); ocupado(false); estado("incentivo"); });
stdin.addEventListener("keydown", (e) => { if (e.key === "Enter" && aguardando) { aguardando(stdin.value || "1"); stdin.value = ""; } });

/* ---------- autosave ---------- */
const salvo = $("[data-salvo]");
setInterval(() => { salvo.classList.add("salvando"); salvo.textContent = "salvando…"; setTimeout(() => { salvo.classList.remove("salvando"); salvo.textContent = "salvo"; }, 900); }, 9000);

/* ---------- confete ---------- */
function confete() {
  if (reduz) return; const host = $("[data-confete]"); const r = palco.getBoundingClientRect();
  const cores = ["#8bea48", "#a8ff5c", "#f5b84d", "#e9edf2", "#8a80a8"];
  for (let i = 0; i < 46; i++) {
    const c = document.createElement("i"); c.style.left = r.left + r.width / 2 + "px"; c.style.top = r.top + r.height * 0.4 + "px";
    c.style.background = cores[i % cores.length];
    c.style.setProperty("--dx", `${(Math.random() - 0.5) * 520}px`); c.style.setProperty("--dy", `${Math.random() * 420 - 120}px`); c.style.setProperty("--r", `${Math.random() * 720}deg`);
    c.style.animationDelay = `${Math.random() * 0.15}s`; host.appendChild(c); setTimeout(() => c.remove(), 1900);
  }
}

/* ---------- cena do corpo inteiro (boas-vindas e comemoração) ---------- */
let fecharAuto = 0;
const cena = $("[data-cena]"), alvoCorpo = $("[data-corpo]");
const TEXTOS = {
  "boas-vindas": { rotulo: "BEM-VINDO DE VOLTA", titulo: "Pronto para a Missão 3?", sub: "Você parou em <b>Menu e repetição</b>, na calculadora. Faltam 2 de 4 itens.", ok: "Continuar de onde parei", festa: false },
  festa: { rotulo: "MISSÃO CONCLUÍDA", titulo: "Calculadora com menu: aprovada!", sub: "4 de 4 testes passaram. Próxima: <b>Missão 4 · métodos</b>.", ok: "Ir para a Missão 4", festa: true },
};
let roteiro = 0;
async function abrirCena(tipo) {
  const tx = TEXTOS[tipo]; clearTimeout(fecharAuto);
  $("[data-cena-rotulo]").textContent = tx.rotulo; $("[data-cena-titulo]").textContent = tx.titulo;
  $("[data-cena-sub]").innerHTML = tx.sub; $("[data-cena-ok-txt]").textContent = tx.ok;
  cena.classList.toggle("cena--festa", tx.festa);
  cena.classList.add("aberta"); $("[data-app]").classList.add("atras");
  const usarPriv = $("[data-app]").classList.contains("publica") ? null : priv;
  const novo = !corpo;
  if (novo) {
    corpo = await montarPersonagem(alvoCorpo, { glb: usarPriv ? usarPriv.corpo.glb : null, enquadre: { margem: 1.0, alturaVoo: 0.5 }, inicial: tx.festa ? "repouso" : "pousoHeroico", fps: 60 });
    alvoCorpo.addEventListener("impacto", () => fundo.pulso());
  }
  corpo.pausar?.(false);
  clearTimeout(roteiro);
  if (tx.festa) {
    corpo.estado("comemoracao"); confeteCena(); fundo.pulso();
    roteiro = setTimeout(() => corpo?.estado("vooHeroico"), 3700);
    fecharAuto = setTimeout(fecharCena, 8000);
  } else {
    if (!novo) corpo.estado("pousoHeroico");
    roteiro = setTimeout(() => corpo?.estado("saudacao"), 3500);
  }
  $("[data-cena-ok]").focus({ preventScroll: true });
}
function fecharCena() {
  clearTimeout(fecharAuto); cena.classList.remove("aberta"); $("[data-app]").classList.remove("atras");
  clearTimeout(roteiro); setTimeout(() => { corpo?.estado("repouso"); corpo?.pausar?.(true); }, 700);
  estado("saudacao");
}
$("[data-cena-ok]").addEventListener("click", fecharCena);
$("[data-cena-fechar]").addEventListener("click", fecharCena);
addEventListener("keydown", (e) => { if (e.key === "Escape" && cena.classList.contains("aberta")) fecharCena(); });
function confeteCena() {
  if (reduz) return; const host = $("[data-confete]"); const cores = ["#8bea48", "#a8ff5c", "#f5b84d", "#e9edf2", "#8a80a8"];
  for (let i = 0; i < 90; i++) {
    const c = document.createElement("i"); c.style.left = innerWidth * 0.3 + "px"; c.style.top = innerHeight * 0.45 + "px"; c.style.background = cores[i % cores.length];
    c.style.setProperty("--dx", `${(Math.random() - 0.5) * innerWidth}px`); c.style.setProperty("--dy", `${(Math.random() - 0.3) * innerHeight}px`); c.style.setProperty("--r", `${Math.random() * 900}deg`);
    c.style.animationDelay = `${Math.random() * 0.3}s`; c.style.animationDuration = `${1.6 + Math.random()}s`; host.appendChild(c); setTimeout(() => c.remove(), 3000);
  }
}
