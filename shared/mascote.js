// Componente de personagem 3D: carrega um GLB sob demanda, toca clips pelo
// manifesto e cai para um substituto (robô original ou emblema SVG).
// Pausa fora da tela/janela oculta; limita DPR e FPS; libera GPU ao destruir.

import { emblemaSVG } from "./emblema.js";
import { qualidade, nitidez, texturasNitidas } from "./desempenho.js";

// mapeamentos do ASSET_INTEGRATION.md
export const ESTADOS_TOTEM = {
  repouso: "01_Idle", inicializacao: "13_Boot_Up", saudacao: "03_Greeting", pensando: "04_Thinking",
  processando: "11_Processing", explicando: "05_Explain", acerto: "08_Success", conclusao: "08_Success", erro: "09_Error_Reaction",
  incentivo: "10_Encourage", concorda: "06_Nod_Yes", nega: "07_Shake_No", surpresa: "12_Surprised", encerramento: "14_Shutdown", varredura: "02_Scan",
};
export const ESTADOS_CORPO = {
  repouso: "01_Idle", inicializacao: "17_Boot_Up", saudacao: "03_Greeting_Wave", pensando: "04_Thinking",
  processando: "16_Processing", explicando: "05_Explain", acerto: "10_Success_Fist_Pump", conclusao: "11_Celebration", erro: "12_Error_Reaction",
  incentivo: "13_Encourage", concorda: "08_Nod_Yes", nega: "09_Shake_No", surpresa: "20_Surprised", encerramento: "18_Shutdown",
  varredura: "02_Scan", apontaEsq: "06_Point_Left", apontaDir: "07_Point_Right", ombros: "14_Shrug", bracosCruzados: "15_Arms_Crossed", andar: "19_Track_Move", punho: "21_Grip",
};

/**
 * @param host elemento que recebe o canvas
 * @param opts.glb caminho do GLB (null = substituto)
 * @param opts.manifesto lista {name, loop, durationSeconds}
 * @param opts.estados mapa estado → clip
 * Sem GLB (versão pública), mostra o emblema SVG.
 * @param opts.enquadre { margem, alvoY, rotacao } ajuste de câmera
 */
export async function montarMascote(host, { glb, manifesto, estados = ESTADOS_TOTEM, fps = 45, aoMudar, substituto = "emblema", enquadre = {}, segueMouse = true, inicial } = {}) {
  const reduz = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const usarSubstituto = async () => {
    host.innerHTML = `<div class="mascote-fallback">${emblemaSVG("masc" + Math.random().toString(36).slice(2, 6))}</div>`;
    return { modo: "svg", estado(n) { aoMudar?.(n); }, pausar() {}, destruir() { host.innerHTML = ""; } };
  };
  if (!glb) return usarSubstituto();

  let THREE, GLTFLoader;
  try { THREE = await import("three"); ({ GLTFLoader } = await import("./vendor/loaders/GLTFLoader.js")); }
  catch { return usarSubstituto(); }

  let gltf;
  try { gltf = await new GLTFLoader().loadAsync(glb); } catch { return usarSubstituto(); }

  const canvas = document.createElement("canvas"); canvas.className = "mascote-canvas"; host.innerHTML = ""; host.appendChild(canvas);
  let r;
  try { r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" }); }
  catch { return usarSubstituto(); }
  r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.2;

  const cena = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(28, 1, 0.05, 200);
  cena.add(new THREE.HemisphereLight("#e4e9ff", "#1a1724", 1.3));
  const chave = new THREE.DirectionalLight("#ffffff", 2.4); chave.position.set(2.5, 4, 5); cena.add(chave);
  const contra = new THREE.DirectionalLight("#8bea48", 2.2); contra.position.set(-3, 2, -4); cena.add(contra);
  const verde = new THREE.PointLight("#8bea48", 8, 10); verde.position.set(-1.6, 0.6, 1.6); cena.add(verde);
  const ambar = new THREE.PointLight("#f5b84d", 4, 8); ambar.position.set(1.6, -0.4, 1.4); cena.add(ambar);

  const pivo = new THREE.Group(); cena.add(pivo);
  const modelo = gltf.scene; pivo.add(modelo); texturasNitidas(modelo, r);
  modelo.rotation.y = enquadre.rotacao || 0;

  const caixa = new THREE.Box3().setFromObject(modelo); const centro = caixa.getCenter(new THREE.Vector3()); const tam = caixa.getSize(new THREE.Vector3());
  modelo.position.sub(centro); modelo.position.y += enquadre.alvoY || 0;
  const margem = enquadre.margem || 1.15;
  function enquadrar() {
    const aspecto = cam.aspect || 1;
    const altura = tam.y * margem, largura = Math.max(tam.x, tam.z) * margem;
    const dv = altura / (2 * Math.tan((cam.fov * Math.PI) / 360));
    const dh = largura / (2 * Math.tan((cam.fov * Math.PI) / 360) * aspecto);
    const dist = Math.max(dv, dh);
    cam.position.set(0, tam.y * 0.04, dist); cam.lookAt(0, 0, 0);
  }

  const mixer = new THREE.AnimationMixer(modelo);
  const clips = Object.fromEntries(gltf.animations.map((c) => [c.name, c]));
  const loops = Object.fromEntries((manifesto || []).map((m) => [m.name, m.loop]));
  let acaoAtual = null, nomeAtual = "", estadoAtual = "";
  const repouso = estados.repouso;

  function tocar(nome) {
    const clip = clips[nome]; if (!clip) return false;
    const acao = mixer.clipAction(clip);
    const loop = loops[nome] ?? /Idle|Thinking|Explain|Processing|Scan|Arms|Track/.test(nome);
    acao.reset(); acao.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); acao.clampWhenFinished = !loop;
    if (acaoAtual && acaoAtual !== acao) acao.crossFadeFrom(acaoAtual, 0.3, false);
    acao.play(); acaoAtual = acao; nomeAtual = nome; return true;
  }
  mixer.addEventListener("finished", (e) => {
    if (e.action !== acaoAtual) return;
    if (nomeAtual === estados.encerramento) return;
    tocar(repouso); estadoAtual = "repouso"; aoMudar?.("repouso");
  });

  function ajusta() { const w = host.clientWidth || 300, h = host.clientHeight || 300; r.setPixelRatio(nitidez(w, h, qualidade())); r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); enquadrar(); }
  ajusta(); const ro = new ResizeObserver(ajusta); ro.observe(host);

  let visivel = true, ativo = true, ultimo = 0, rodando = false; const relogio = new THREE.Clock();
  const io = new IntersectionObserver(([e]) => { visivel = e.isIntersecting; liga(); }); io.observe(host);
  const vis = () => liga(); document.addEventListener("visibilitychange", vis);
  let mx = 0, my = 0; const mov = (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; };
  if (segueMouse) addEventListener("pointermove", mov, { passive: true });
  let giroExtra = 0;

  function quadro(t) {
    if (!visivel || document.hidden || !ativo) { rodando = false; relogio.stop(); return; }
    requestAnimationFrame(quadro);
    if (t - ultimo < 1000 / fps) return; ultimo = t;
    mixer.update(Math.min(relogio.getDelta(), 0.1));
    if (!reduz) {
      pivo.rotation.y += ((mx * 0.6 + giroExtra) - pivo.rotation.y) * 0.05;
      pivo.rotation.x += ((my * 0.12) - pivo.rotation.x) * 0.05;
      verde.intensity = 7 + Math.sin(t / 500) * 2;
    }
    r.render(cena, cam);
  }
  function liga() { if (!rodando && visivel && !document.hidden && ativo) { rodando = true; relogio.start(); requestAnimationFrame(quadro); } }

  const primeiro = inicial || (reduz ? "repouso" : "inicializacao");
  if (!tocar(estados[primeiro] || repouso)) tocar(repouso);
  estadoAtual = primeiro; aoMudar?.(primeiro);
  liga();

  return {
    modo: "3d",
    clips: Object.keys(clips), _mixer: mixer, _modelo: modelo,
    get estadoAtual() { return estadoAtual; },
    estado(nome) { const clip = estados[nome] || nome; if (tocar(clip)) { estadoAtual = nome; aoMudar?.(nome); } },
    girar(rad) { giroExtra = rad; },
    pausar(p) { ativo = !p; liga(); },
    destruir() {
      ativo = false; io.disconnect(); ro.disconnect(); document.removeEventListener("visibilitychange", vis); removeEventListener("pointermove", mov);
      mixer.stopAllAction(); modelo.traverse((o) => { o.geometry?.dispose(); [].concat(o.material || []).forEach((m) => { m.map?.dispose(); m.dispose(); }); });
      r.dispose(); host.innerHTML = "";
    },
  };
}

// procura os assets privados; se não estiverem presentes (build público), devolve null
export async function assetsPrivados(base) {
  try {
    const [corpo, totem] = await Promise.all([
      fetch(base + "body_animations.json").then((r) => (r.ok ? r.json() : null)),
      fetch(base + "totem_animations.json").then((r) => (r.ok ? r.json() : null)),
    ]);
    if (!corpo || !totem) return null;
    return {
      corpo: { glb: base + "PraxisCK_Mascot.glb", manifesto: corpo, estados: ESTADOS_CORPO },
      totem: { glb: base + "PraxisCK_Totem.glb", manifesto: totem, estados: ESTADOS_TOTEM },
    };
  } catch { return null; }
}
