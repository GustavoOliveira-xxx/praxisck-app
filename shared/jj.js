// J.J, o mentor do Praxis CK: a cabeça 3D (totem sem o pedestal) flutuando
// dentro da engrenagem do emblema, recriada em 3D. Interativo: segue o cursor,
// reage a cutucões, pode ser girado com o mouse e muda de cor/ritmo por estado.
// O GLB é privado e vem de fora (pasta de dados do app); sem ele usa o emblema.
// Um único loop, FPS limitado, pausa fora da tela e respeita a qualidade global.

import { emblemaSVG } from "./emblema.js";
import { aoMudarQualidade, nitidez, texturasNitidas } from "./desempenho.js";
import { ESTADOS_TOTEM } from "./mascote.js";

const BASE = ["Base bevel", "Base steel plinth", "Green indicator ring", "Upper bevel", "Neck socket", "Amber socket seam"];

// cor de cada estado (anel, luzes) e ritmo da engrenagem
const COR = {
  repouso: "#8bea48", inicializacao: "#8bea48", saudacao: "#8bea48", explicando: "#8bea48", concorda: "#8bea48", acerto: "#a6ff5c", conclusao: "#a6ff5c",
  pensando: "#f5b84d", processando: "#f5b84d", varredura: "#7fe7c4", incentivo: "#ffcf5a", surpresa: "#7fe7ff", erro: "#ff5a4f", nega: "#ff8a4f",
};
const GIRO = { processando: 2.6, pensando: 0.9, varredura: 1.6, acerto: 3.2, conclusao: 3.2, erro: -0.6, incentivo: 1.4 };

export async function montarJJ(host, { glb, manifesto, fps = 30, inicial = "inicializacao", aoCutucar, aoMudar } = {}) {
  const reduz = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const svg = () => {
    host.innerHTML = `<div class="mascote-fallback">${emblemaSVG("jj" + Math.random().toString(36).slice(2, 6))}</div>`;
    return { modo: "svg", estado(n) { aoMudar?.(n); }, falar() {}, olhar() {}, pausar() {}, destruir() { host.innerHTML = ""; } };
  };
  if (!glb) return svg();

  let THREE, GLTFLoader, gltf, r;
  try { THREE = await import("three"); ({ GLTFLoader } = await import("./vendor/loaders/GLTFLoader.js")); gltf = await new GLTFLoader().loadAsync(glb); }
  catch { return svg(); }

  const canvas = document.createElement("canvas"); canvas.className = "mascote-canvas jj-canvas";
  try { r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" }); }
  catch { return svg(); }
  host.innerHTML = ""; host.appendChild(canvas);
  r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15;

  const cena = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(26, 1, 0.05, 200);
  cena.add(new THREE.HemisphereLight("#e4e9ff", "#1a1724", 1.25));
  const chave = new THREE.DirectionalLight("#ffffff", 2.3); chave.position.set(2.2, 3.5, 5); cena.add(chave);
  const contra = new THREE.DirectionalLight("#8bea48", 2.4); contra.position.set(-3, 2, -4); cena.add(contra);
  const luzEstado = new THREE.PointLight("#8bea48", 6, 12); cena.add(luzEstado);
  const ambar = new THREE.PointLight("#f5b84d", 3, 8); cena.add(ambar);

  // ---------- cabeça ----------
  const modelo = gltf.scene;
  texturasNitidas(modelo, r);
  modelo.traverse((o) => { if (BASE.includes(o.name.replace(/_/g, " "))) o.visible = false; });
  const pivoCabeca = modelo.getObjectByName("HEAD_PIVOT") || modelo;
  modelo.updateMatrixWorld(true);
  const caixa = new THREE.Box3();
  pivoCabeca.traverse((o) => { if (o.isMesh) caixa.expandByObject(o); });
  const tam = caixa.getSize(new THREE.Vector3()), centro = caixa.getCenter(new THREE.Vector3());
  const H = Math.max(tam.y, tam.x * 0.8);

  const giro = new THREE.Group();      // olhar / arrastar
  const flutua = new THREE.Group();    // respiração, pulo, tremor
  cena.add(flutua); flutua.add(giro); giro.add(modelo);
  modelo.position.sub(centro);

  const malhas = []; let visor = null;
  modelo.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    malhas.push(o);
    [].concat(o.material).forEach((m) => {
      if (m.name === "Visor and reactor reference") { visor = m; if (m.map) { m.emissiveMap = m.map; m.emissive = new THREE.Color("#ffffff"); } m.emissiveIntensity = 0.45; }
    });
  });

  luzEstado.position.set(-H * 0.9, H * 0.2, H * 1.1);
  ambar.position.set(H * 0.9, -H * 0.3, H);

  // ---------- engrenagem do emblema, em 3D ----------
  const R = H * 0.74;
  const anel = new THREE.Group(); anel.position.z = -H * 0.42; cena.add(anel);
  const metal = new THREE.MeshStandardMaterial({ color: "#b9c1cc", metalness: 0.9, roughness: 0.32 });
  const escuro = new THREE.MeshStandardMaterial({ color: "#2a2f3a", metalness: 0.7, roughness: 0.5 });
  const aro = new THREE.Mesh(new THREE.TorusGeometry(R, R * 0.045, 12, 96), metal); anel.add(aro);
  const aroInt = new THREE.Mesh(new THREE.TorusGeometry(R * 0.82, R * 0.02, 8, 96), escuro); anel.add(aroInt);
  // 16 dentes (girando com o aro)
  const dentes = new THREE.InstancedMesh(new THREE.BoxGeometry(R * 0.11, R * 0.12, R * 0.07), metal, 16);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eixoZ = new THREE.Vector3(0, 0, 1), v = new THREE.Vector3(), um = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; q.setFromAxisAngle(eixoZ, a); v.set(Math.sin(a) * R * 1.07, Math.cos(a) * R * 1.07, 0); m4.compose(v, q.setFromAxisAngle(eixoZ, -a), um); dentes.setMatrixAt(i, m4); }
  anel.add(dentes);
  // 48 marcas luminosas (a "perseguição" de luz quando processa)
  const N = 48;
  const marcas = new THREE.InstancedMesh(new THREE.BoxGeometry(R * 0.018, R * 0.075, R * 0.01), new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false }), N);
  for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2, l = i % 4 === 0 ? 1.25 : 1; v.set(Math.sin(a) * R * 0.91, Math.cos(a) * R * 0.91, R * 0.03); m4.compose(v, q.setFromAxisAngle(eixoZ, -a), new THREE.Vector3(1, l, 1)); marcas.setMatrixAt(i, m4); marcas.setColorAt(i, new THREE.Color("#8bea48")); }
  const giroMarcas = new THREE.Group(); giroMarcas.add(marcas); anel.add(giroMarcas);
  // 8 raios verdes (como no emblema), num aro externo que gira ao contrário
  const raios = new THREE.Group(); anel.add(raios);
  const matRaio = new THREE.MeshBasicMaterial({ color: "#8bea48", transparent: true, opacity: 0.9, toneMapped: false });
  const geoRaio = new THREE.ConeGeometry(R * 0.045, R * 0.2, 4);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; const c = new THREE.Mesh(geoRaio, matRaio); c.position.set(Math.sin(a) * R * 1.28, Math.cos(a) * R * 1.28, 0); c.rotation.z = -a; raios.add(c); }
  // halo luminoso atrás
  const halo = new THREE.Mesh(new THREE.CircleGeometry(R * 1.5, 64), new THREE.MeshBasicMaterial({ map: texturaHalo(THREE), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: "#8bea48", opacity: 0.55, toneMapped: false }));
  halo.position.z = -H * 0.08; anel.add(halo);

  // ---------- faíscas ----------
  const NF = 90;
  const posF = new Float32Array(NF * 3), velF = new Float32Array(NF * 3), vidaF = new Float32Array(NF);
  const geoF = new THREE.BufferGeometry(); geoF.setAttribute("position", new THREE.BufferAttribute(posF, 3));
  const matF = new THREE.PointsMaterial({ size: H * 0.05, map: texturaHalo(THREE), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: "#a6ff5c", toneMapped: false });
  const faiscas = new THREE.Points(geoF, matF); faiscas.frustumCulled = false; cena.add(faiscas);
  for (let i = 0; i < NF; i++) posF[i * 3 + 2] = 999;
  function explodir(qtd, cor, forca = 1) {
    if (qualidadeAtual === 0 || reduz) return;
    matF.color.set(cor); let n = 0;
    for (let i = 0; i < NF && n < qtd; i++) {
      if (vidaF[i] > 0) continue; n++;
      const a = Math.random() * Math.PI * 2, s = (0.6 + Math.random() * 0.8) * H * forca;
      posF.set([Math.sin(a) * R * 0.95, Math.cos(a) * R * 0.95, -H * 0.3], i * 3);
      velF.set([Math.sin(a) * s, Math.cos(a) * s, (Math.random() - 0.3) * H], i * 3);
      vidaF[i] = 0.7 + Math.random() * 0.6;
    }
  }

  // ---------- animações do modelo ----------
  const mixer = new THREE.AnimationMixer(modelo);
  const clips = Object.fromEntries(gltf.animations.map((c) => [c.name, c]));
  const loops = Object.fromEntries((manifesto || []).map((m) => [m.name, m.loop]));
  let acaoAtual = null, estadoAtual = "";
  function tocar(nome) {
    const clip = clips[nome]; if (!clip) return false;
    const acao = mixer.clipAction(clip);
    const loop = loops[nome] ?? /Idle|Thinking|Explain|Processing|Scan/.test(nome);
    acao.reset(); acao.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); acao.clampWhenFinished = !loop;
    if (acaoAtual && acaoAtual !== acao) acao.crossFadeFrom(acaoAtual, 0.28, false);
    acao.play(); acaoAtual = acao; return true;
  }
  // fim de uma reação: volta à pose de repouso, mas a cor/estado seguem o app
  mixer.addEventListener("finished", (e) => { if (e.action === acaoAtual) tocar(ESTADOS_TOTEM.repouso); });

  // ---------- estado visual ----------
  const corAlvo = new THREE.Color(COR.repouso), corAtual = new THREE.Color(COR.repouso), tmp = new THREE.Color();
  let giroAlvo = 0.35, giroVel = 0.35, pulo = 0, tremor = 0, susto = 0, montagem = reduz ? 1 : 0, fala = 0, piscaEm = 2.5, olharAlvo = null, olharAte = 0;
  let ultimoEstado = 0;
  function estado(nome) {
    const agora = performance.now();
    if (nome === estadoAtual && agora - ultimoEstado < 300) return; // o app ecoa o estado de um cutucão
    ultimoEstado = agora; estadoAtual = nome; aoMudar?.(nome);
    corAlvo.set(COR[nome] || COR.repouso);
    if (["erro", "acerto", "conclusao", "surpresa", "nega"].includes(nome)) corAtual.copy(corAlvo); // flash imediato
    giroAlvo = GIRO[nome] ?? 0.35;
    tocar(ESTADOS_TOTEM[nome] || nome) || tocar(ESTADOS_TOTEM.repouso);
    if (nome === "acerto" || nome === "conclusao") { pulo = 1; explodir(70, "#a6ff5c", 1.2); }
    if (nome === "erro") { tremor = 1; explodir(26, "#ff5a4f", 0.6); }
    if (nome === "surpresa") { susto = 1; explodir(30, "#7fe7ff", 0.8); }
    if (nome === "incentivo") explodir(36, "#ffcf5a", 0.9);
    if (nome === "saudacao") pulo = 0.5;
    if (nome === "processando") olhar("terminal", 99);
    if (nome === "repouso" && olharAlvo === "terminal") olharAlvo = null;
  }
  function olhar(alvo, s = 1.6) { olharAlvo = alvo; olharAte = performance.now() + s * 1000; }

  // ---------- interação ----------
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  let mx = 0, my = 0, sobre = false, arrastando = false, arrasteX = 0, arrasteGiro = 0, girouMao = 0, velMao = 0, inicioX = 0, inicioY = 0, cutucoes = 0, ultimoCutucao = 0;
  const mov = (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; };
  addEventListener("pointermove", mov, { passive: true });
  function acerta(e) {
    const b = canvas.getBoundingClientRect();
    ptr.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
    ray.setFromCamera(ptr, cam); return ray.intersectObjects(malhas, false).length > 0;
  }
  const naTela = (e) => {
    if (arrastando) { const dx = e.clientX - arrasteX; arrasteX = e.clientX; velMao = dx * 0.012; girouMao += velMao; return; }
    const s = acerta(e); if (s !== sobre) { sobre = s; canvas.style.cursor = s ? "grab" : ""; }
  };
  const aperta = (e) => {
    if (!acerta(e)) return;
    arrastando = true; arrasteX = inicioX = e.clientX; inicioY = e.clientY; velMao = 0; arrasteGiro = girouMao;
    canvas.setPointerCapture(e.pointerId); canvas.style.cursor = "grabbing";
  };
  const solta = (e) => {
    if (!arrastando) return; arrastando = false; canvas.style.cursor = sobre ? "grab" : "";
    if (Math.hypot(e.clientX - inicioX, e.clientY - inicioY) < 5) cutucar();
  };
  function cutucar() {
    const agora = performance.now(); cutucoes = agora - ultimoCutucao < 1400 ? cutucoes + 1 : 1; ultimoCutucao = agora;
    susto = 0.8; pulo = Math.max(pulo, 0.35);
    const reacao = cutucoes >= 5 ? "nega" : cutucoes >= 3 ? "surpresa" : ["concorda", "saudacao", "surpresa"][Math.floor(Math.random() * 3)];
    estado(reacao); explodir(12 + cutucoes * 6, COR[reacao], 0.7);
    aoCutucar?.(cutucoes, reacao);
  }
  canvas.addEventListener("pointermove", naTela); canvas.addEventListener("pointerdown", aperta);
  canvas.addEventListener("pointerup", solta); canvas.addEventListener("pointercancel", solta);
  canvas.addEventListener("pointerleave", () => { if (!arrastando && sobre) { sobre = false; canvas.style.cursor = ""; } });

  // ---------- tamanho / qualidade ----------
  let qualidadeAtual = 2;
  const enquadrar = () => {
    const w = host.clientWidth || 300, h = host.clientHeight || 300;
    r.setPixelRatio(nitidez(w, h, qualidadeAtual));
    r.setSize(w, h, false); cam.aspect = w / h;
    const alvo = R * 3.05; const t = Math.tan((cam.fov * Math.PI) / 360);
    cam.position.set(0, 0, Math.max(alvo / (2 * t), alvo / (2 * t * cam.aspect)));
    cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
  };
  const soltaQ = aoMudarQualidade((n) => { qualidadeAtual = n; enquadrar(); });
  enquadrar(); const ro = new ResizeObserver(enquadrar); ro.observe(host);

  // ---------- loop ----------
  let visivel = true, ativo = true, rodando = false, ultimo = 0;
  const relogio = new THREE.Clock();
  const io = new IntersectionObserver(([e]) => { visivel = e.isIntersecting; liga(); }); io.observe(host);
  const vis = () => liga(); document.addEventListener("visibilitychange", vis);
  const amortece = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
  let t0 = 0;

  function quadro(t) {
    if (!visivel || document.hidden || !ativo) { rodando = false; relogio.stop(); return; }
    requestAnimationFrame(quadro);
    if (t - ultimo < 1000 / fps) return; ultimo = t;
    const dt = Math.min(relogio.getDelta(), 0.1); t0 += dt;
    mixer.update(dt);

    // montagem inicial: a engrenagem se forma e a cabeça sobe
    if (montagem < 1) montagem = Math.min(1, montagem + dt / 1.4);
    const e = 1 - Math.pow(1 - montagem, 3), elast = montagem < 1 ? 1 + Math.sin(montagem * Math.PI * 2.5) * (1 - montagem) * 0.25 : 1;
    anel.scale.setScalar(Math.max(0.001, e * elast));

    // cor do estado
    corAtual.lerp(corAlvo, 1 - Math.exp(-5 * dt));
    luzEstado.color.copy(corAtual); contra.color.copy(corAtual); matRaio.color.copy(corAtual); halo.material.color.copy(corAtual);
    luzEstado.intensity = 5 + Math.sin(t0 * 2) * 1.5 + (sobre ? 3 : 0);

    // engrenagem: aro gira, marcas fazem "perseguição" de luz
    giroVel = amortece(giroVel, giroAlvo + (sobre ? 0.5 : 0), 2.5, dt);
    if (!reduz) { aro.rotation.z -= giroVel * dt * 0.25; dentes.rotation.z -= giroVel * dt * 0.25; raios.rotation.z += giroVel * dt * 0.12; }
    const cabeca = (t0 * (2 + Math.abs(giroVel) * 3)) % 1, rapido = estadoAtual === "processando" || estadoAtual === "pensando" || estadoAtual === "varredura";
    for (let i = 0; i < N; i++) {
      const f = i / N; let d = (cabeca - f + 1) % 1;
      const brilho = rapido ? 0.25 + Math.pow(1 - d, 6) * 1.8 : 0.55 + 0.25 * Math.sin(t0 * 1.5 + f * Math.PI * 4) + (i % 4 === 0 ? 0.3 : 0);
      tmp.copy(corAtual).multiplyScalar(brilho * (0.4 + 0.6 * Math.min(1, montagem * N / (i + 1) * 0.6)));
      marcas.setColorAt(i, tmp);
    }
    marcas.instanceColor.needsUpdate = true;
    halo.material.opacity = 0.35 + 0.15 * Math.sin(t0 * 1.7) + (sobre ? 0.15 : 0) + pulo * 0.3;

    // olhar: cursor, ou um alvo (editor à esquerda, terminal embaixo)
    if (olharAlvo && performance.now() > olharAte) olharAlvo = null;
    let yaw = mx * 0.9, pitch = my * 0.35;
    if (olharAlvo === "editor") { yaw = -0.55; pitch = 0.12; } else if (olharAlvo === "terminal") { yaw = -0.4; pitch = 0.32; }
    if (reduz) { yaw *= 0.3; pitch *= 0.3; }
    if (!arrastando) { velMao *= Math.exp(-3 * dt); girouMao = amortece(girouMao + velMao, 0, 2.2, dt); }
    giro.rotation.y = amortece(giro.rotation.y, yaw + girouMao, 4, dt);
    giro.rotation.x = amortece(giro.rotation.x, pitch, 4, dt);
    anel.rotation.y = giro.rotation.y * 0.35; anel.rotation.x = giro.rotation.x * 0.35;

    // corpo: flutuar, pular, tremer, susto
    pulo = Math.max(0, pulo - dt * 1.4); tremor = Math.max(0, tremor - dt * 1.6); susto = Math.max(0, susto - dt * 2.2);
    const bob = reduz ? 0 : Math.sin(t0 * 1.4) * H * 0.025;
    flutua.position.y = bob + Math.sin((1 - pulo) * Math.PI) * pulo * H * 0.16 - H * 0.02 * montagem + H * 0.02;
    flutua.position.x = tremor > 0 ? Math.sin(t0 * 70) * tremor * H * 0.03 : 0;
    flutua.position.z = -susto * H * 0.12;
    flutua.rotation.z = reduz ? 0 : Math.sin(t0 * 0.9) * 0.025 + (tremor > 0 ? Math.sin(t0 * 55) * tremor * 0.05 : 0);
    const sq = 1 + Math.sin(pulo * Math.PI * 3) * pulo * 0.05;
    flutua.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq)).multiplyScalar(0.6 + 0.4 * e);

    // visor: piscada de tela, fala, falha no erro
    if (visor) {
      piscaEm -= dt; let k = 0.45 + (sobre ? 0.12 : 0);
      if (piscaEm < 0.12 && piscaEm > 0) k *= 0.25; if (piscaEm <= 0) piscaEm = 2.5 + Math.random() * 4;
      if (fala > 0) { fala -= dt; k += 0.25 * Math.abs(Math.sin(t0 * 17)) * Math.abs(Math.sin(t0 * 5.3)); }
      if (tremor > 0 && Math.random() < 0.4) k *= Math.random();
      visor.emissiveIntensity = k;
      visor.emissive?.copy(estadoAtual === "erro" ? tmp.set("#ff9a8a") : tmp.set("#ffffff"));
    }

    // faíscas
    if (qualidadeAtual > 0) {
      for (let i = 0; i < NF; i++) {
        if (vidaF[i] <= 0) continue; vidaF[i] -= dt;
        if (vidaF[i] <= 0) { posF[i * 3 + 2] = 999; continue; }
        velF[i * 3 + 1] -= H * 1.2 * dt;
        posF[i * 3] += velF[i * 3] * dt; posF[i * 3 + 1] += velF[i * 3 + 1] * dt; posF[i * 3 + 2] += velF[i * 3 + 2] * dt;
      }
      geoF.attributes.position.needsUpdate = true;
    }

    r.render(cena, cam);
  }
  function liga() { if (!rodando && visivel && !document.hidden && ativo) { rodando = true; relogio.start(); requestAnimationFrame(quadro); } }

  estado(reduz ? "repouso" : inicial);
  liga();

  return {
    modo: "3d",
    get estadoAtual() { return estadoAtual; },
    estado,
    falar(texto = "") { fala = Math.min(6, 0.6 + texto.length * 0.035); },
    olhar,
    pausar(p) { ativo = !p; liga(); },
    destruir() {
      ativo = false; io.disconnect(); ro.disconnect(); soltaQ(); document.removeEventListener("visibilitychange", vis); removeEventListener("pointermove", mov);
      mixer.stopAllAction();
      cena.traverse((o) => { o.geometry?.dispose(); [].concat(o.material || []).forEach((m) => { m.map?.dispose(); m.dispose(); }); });
      r.dispose(); host.innerHTML = "";
    },
  };
}

function texturaHalo(THREE) {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d"), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, "rgba(255,255,255,.55)"); gr.addColorStop(0.6, "rgba(255,255,255,.12)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
