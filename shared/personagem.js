// Personagem Praxis CK em corpo inteiro com coreografia própria.
// O GLB tem esqueleto articulado (ombro, cotovelo, punho, dedos, quadril,
// joelho, tornozelo). Cada estado define uma pose-alvo no tempo; molas
// criticamente amortecidas levam cada junta até ela, o que dá movimento
// fluido e encadeado. Efeitos: fogo dos propulsores (partículas + chamas +
// luz), esfera de energia, onda de choque e brilho do chão.

import * as THREE from "three";
import { GLTFLoader } from "./vendor/loaders/GLTFLoader.js";
import { emblemaSVG } from "./emblema.js";
import { aoMudarQualidade, nitidez, texturasNitidas } from "./desempenho.js";

const ARTIC = ["TORSO", "HEAD", "SHOULDER_L", "ELBOW_L", "WRIST_L", "SHOULDER_R", "ELBOW_R", "WRIST_R", "HIP_L", "KNEE_L", "ANKLE_L", "HIP_R", "KNEE_R", "ANKLE_R",
  ...[0, 1, 2, 3].flatMap((i) => [`FINGER_L_${i}`, `TIP_L_${i}`, `FINGER_R_${i}`, `TIP_R_${i}`]), "THUMB_L", "THUMB_R"];

const sen = Math.sin, cos = Math.cos, PI = Math.PI;
const lim = (x) => Math.min(1, Math.max(0, x));
const suave = (x) => { x = lim(x); return x * x * (3 - 2 * x); };
const saida = (x) => 1 - Math.pow(1 - lim(x), 3);
const entrada = (x) => Math.pow(lim(x), 2.2);
const sino = (x, a, b) => suave((x - a) / ((b - a) * 0.35)) * (1 - suave((x - (b - (b - a) * 0.35)) / ((b - a) * 0.35)));

/* ---------- poses ---------- */
function base(t) {
  const r = sen(t * 1.3);
  const p = {
    TORSO: [0.02 * r, 0.05 * sen(t * 0.4), 0.015 * sen(t * 0.5)], HEAD: [0.03, 0, 0],
    SHOULDER_L: [0.04 * sen(t * 0.6), 0, -0.11 - 0.025 * r], ELBOW_L: [-0.2 - 0.05 * sen(t * 0.6), 0, 0], WRIST_L: [0, 0, 0],
    SHOULDER_R: [0.04 * sen(t * 0.6 + 1), 0, 0.11 + 0.025 * r], ELBOW_R: [-0.2 - 0.05 * sen(t * 0.6 + 1), 0, 0], WRIST_R: [0, 0, 0],
    HIP_L: [0, 0, 0], KNEE_L: [0, 0, 0], ANKLE_L: [0, 0, 0], HIP_R: [0, 0, 0], KNEE_R: [0, 0, 0], ANKLE_R: [0, 0, 0],
    raiz: { p: [0, 0, 0], r: [0, 0, 0] }, fogo: 0, energia: 0, nucleo: 0.6,
  };
  mao(p, "L", 0.3 + 0.08 * sen(t * 0.9)); mao(p, "R", 0.3 + 0.08 * sen(t * 0.9 + 2));
  return p;
}
function mao(p, l, k) { // k: 0 aberta → 1 punho
  for (let i = 0; i < 4; i++) { p[`FINGER_${l}_${i}`] = [-1.35 * k - 0.05, 0, 0]; p[`TIP_${l}_${i}`] = [-1.25 * k - 0.05, 0, 0]; }
  p[`THUMB_${l}`] = [-0.5 * k, 0, (l === "L" ? 1 : -1) * 0.35 * k];
}
const lado = (p, j, v) => (p[j] = v);
function pernasVoo(p, t, abre = 0.07, dobra = 0.35) {
  const b = sen(t * 1.8);
  lado(p, "HIP_L", [0.12 + 0.04 * b, 0, -abre]); lado(p, "KNEE_L", [dobra + 0.06 * b, 0, 0]); lado(p, "ANKLE_L", [-0.12, 0, 0.04]);
  lado(p, "HIP_R", [0.12 - 0.04 * b, 0, abre]); lado(p, "KNEE_R", [dobra - 0.06 * b, 0, 0]); lado(p, "ANKLE_R", [-0.12, 0, -0.04]);
}

// cada estado: (t, H) → pose. dur = one-shot; prox = estado seguinte; ar = no ar
const ESTADOS = {
  repouso: { f(t, H) {
    const p = base(t); p.HEAD = [0.04 * sen(t * 0.7) + 0.03, 0.32 * sen(t * 0.33) * sen(t * 0.11 + 1), 0.04 * sen(t * 0.5)];
    p.raiz.p = [0.006 * H * sen(t * 0.5), -0.003 * H * (1 + sen(t * 1.3)), 0]; p.raiz.r = [0, 0, 0.012 * sen(t * 0.5)];
    p.HIP_L = [0, 0, -0.02 * sen(t * 0.5)]; p.HIP_R = [0, 0, -0.02 * sen(t * 0.5)];
    return p; } },

  saudacao: { dur: 3.4, f(t) {
    const p = base(t), a = suave(t / 0.5) * (1 - suave((t - 2.8) / 0.6)), w = sen(t * 8.5);
    p.SHOULDER_R = [-0.25 * a, -0.1 * a, 0.11 + 1.4 * a]; p.ELBOW_R = [-0.25 * a, 0, 1.2 * a + 0.32 * a * w]; p.WRIST_R = [0, 0.2 * a, 0.25 * a * sen(t * 8.5 + 0.7)];
    mao(p, "R", 0.3 - 0.28 * a); p.HEAD = [0.02, -0.18 * a, 0.12 * a]; p.TORSO = [0, -0.1 * a, -0.07 * a];
    p.SHOULDER_L[2] -= 0.08 * a; return p; } },

  pensando: { f(t) {
    const p = base(t), a = suave(t / 0.6);
    p.SHOULDER_R = [-1.15 * a, 0.35 * a, 0.12]; p.ELBOW_R = [-2.05 * a, 0, 0]; p.WRIST_R = [0.35 * a, 0, 0]; mao(p, "R", 0.75 * a + 0.3 * (1 - a));
    p.TIP_R_1 = [-1.25 * 0.75 - 0.35 * Math.abs(sen(t * 5)) * a, 0, 0];
    p.SHOULDER_L = [-0.55 * a, 0.55 * a, -0.08]; p.ELBOW_L = [-1.55 * a - 0.2, 0, 0]; mao(p, "L", 0.6);
    p.HEAD = [0.14 * a, -0.2 * a + 0.05 * sen(t * 0.6), 0.14 * a + 0.03 * sen(t)]; p.TORSO = [0.06 * a, 0.05 * sen(t * 0.4), 0.03 * a]; return p; } },

  explicando: { f(t) {
    const p = base(t), a = suave(t / 0.5), g = t * 1.7;
    p.SHOULDER_L = [(-0.65 + 0.25 * sen(g)) * a, 0.25 * a, -0.25 * a - 0.1]; p.ELBOW_L = [(-1.05 - 0.25 * sen(g + 0.6)) * a - 0.2, 0, 0]; p.WRIST_L = [0, 0.45 * sen(g) * a, 0];
    p.SHOULDER_R = [(-0.65 + 0.25 * sen(g + PI)) * a, -0.25 * a, 0.25 * a + 0.1]; p.ELBOW_R = [(-1.05 - 0.25 * sen(g + PI + 0.6)) * a - 0.2, 0, 0]; p.WRIST_R = [0, -0.45 * sen(g + PI) * a, 0];
    mao(p, "L", 0.12); mao(p, "R", 0.12);
    p.HEAD = [0.05 * sen(t * 3.4) * a, 0.14 * sen(t * 0.8), 0.03 * sen(t * 1.6)]; p.TORSO = [0.03, 0.13 * sen(t * 0.8) * a, 0]; return p; } },

  energia: { ar: false, f(t, H) {
    const p = base(t), a = suave(t / 0.7), tr = 0.03 * sen(t * 40) * a;
    p.SHOULDER_L = [-0.95 * a, 0.55 * a, -0.1]; p.ELBOW_L = [-0.25 * a + tr, 0, 0]; p.WRIST_L = [0, 0.75 * a, 0];
    p.SHOULDER_R = [-0.95 * a, -0.55 * a, 0.1]; p.ELBOW_R = [-0.25 * a - tr, 0, 0]; p.WRIST_R = [0, -0.75 * a, 0];
    mao(p, "L", 0.1 + 0.08 * sen(t * 9)); mao(p, "R", 0.1 + 0.08 * sen(t * 9 + 1));
    p.TORSO = [0.1 * a, 0, 0]; p.HEAD = [0.12 * a, 0, 0];
    pernasVoo(p, t, 0.09, 0.2 * a);
    p.raiz.p = [0, (0.06 + 0.01 * sen(t * 2.2)) * H * a, 0]; p.fogo = 0.45 * a; p.energia = a; p.nucleo = 0.6 + 0.4 * a; return p; } },

  decolagem: { dur: 2.0, prox: "voo", ar: true, f(t, H) {
    const p = base(t);
    const cr = saida(t / 0.55) * (1 - suave((t - 0.6) / 0.3));
    const l = saida((t - 0.55) / 0.9);
    ["L", "R"].forEach((s, i) => { const z = i ? 0.08 : -0.08;
      p[`HIP_${s}`] = [-0.95 * cr + 0.12 * l, 0, z]; p[`KNEE_${s}`] = [1.65 * cr + 0.35 * l, 0, 0]; p[`ANKLE_${s}`] = [-0.7 * cr - 0.12 * l, 0, 0]; });
    p.TORSO = [0.42 * cr + 0.05 * l, 0, 0]; p.HEAD = [-0.32 * cr, 0, 0];
    p.SHOULDER_L = [0.75 * cr + 0.2 * l, 0, -0.3 * cr - 0.45 * l]; p.ELBOW_L = [-0.3 * cr - 0.3 * l, 0, 0];
    p.SHOULDER_R = [0.75 * cr - 3.0 * l * (1 - suave((t - 1.4) / 0.6)) + 0.2 * l * suave((t - 1.4) / 0.6), 0, 0.3 * cr + 0.1 * l + 0.35 * l * suave((t - 1.4) / 0.6)];
    p.ELBOW_R = [-0.3 * cr - 0.3 * suave((t - 1.4) / 0.6), 0, 0]; mao(p, "L", 0.8); mao(p, "R", 1);
    p.raiz.p = [0, -0.12 * H * cr + 0.3 * H * l, 0];
    p.fogo = suave((t - 0.3) / 0.25) * (1 + 0.8 * sino(t, 0.5, 1.1)); p.nucleo = 0.6 + 0.4 * cr; p.rigidez = 140; return p; } },

  voo: { ar: true, f(t, H) {
    const p = base(t); pernasVoo(p, t);
    p.SHOULDER_L = [0.15 + 0.05 * sen(t * 1.2), 0, -0.55 - 0.07 * sen(t * 1.2)]; p.ELBOW_L = [-0.35 - 0.06 * sen(t * 1.2 + 1), 0, 0]; p.WRIST_L = [0.1, 0, 0.2];
    p.SHOULDER_R = [0.15 + 0.05 * sen(t * 1.2 + 1), 0, 0.55 + 0.07 * sen(t * 1.2 + 0.5)]; p.ELBOW_R = [-0.35 - 0.06 * sen(t * 1.2 + 2), 0, 0]; p.WRIST_R = [0.1, 0, -0.2];
    mao(p, "L", 0.2); mao(p, "R", 0.2);
    p.TORSO = [0.07 + 0.03 * sen(t * 1.8), 0.08 * sen(t * 0.6), 0.04 * sen(t * 0.9)]; p.HEAD = [-0.04, 0.28 * sen(t * 0.4), 0.03 * sen(t * 0.7)];
    p.raiz.p = [0.04 * H * sen(t * 0.45), (0.3 + 0.022 * sen(t * 1.8)) * H, 0]; p.raiz.r = [0.04 * sen(t * 0.9), 0.15 * sen(t * 0.3), 0.05 * sen(t * 0.45 + 0.5)];
    p.fogo = 0.88 + 0.12 * sen(t * 11); return p; } },

  vooHeroico: { ar: true, f(t, H) {
    const p = base(t), a = suave(t / 0.9), b = sen(t * 1.6);
    p.SHOULDER_R = [-2.85 * a, 0, 0.12]; p.ELBOW_R = [-0.08, 0, 0]; p.WRIST_R = [0, 0, 0]; mao(p, "R", 1);
    p.SHOULDER_L = [0.4 * a, 0, -0.2 - 0.05 * b]; p.ELBOW_L = [-0.18, 0, 0]; mao(p, "L", 0.7);
    ["L", "R"].forEach((s, i) => { const z = i ? 0.05 : -0.05, f = i ? 0.06 * b : -0.06 * b;
      p[`HIP_${s}`] = [0.38 * a + f, 0, z]; p[`KNEE_${s}`] = [0.5 * a - f, 0, 0]; p[`ANKLE_${s}`] = [0.45 * a, 0, 0]; });
    p.TORSO = [-0.06 * a, 0, 0]; p.HEAD = [-0.42 * a, 0, 0.04 * b];
    p.raiz.p = [0, (0.26 + 0.025 * b) * H, 0]; p.raiz.r = [0.38 * a, 0.62 * a + 0.08 * sen(t * 0.5), -0.12 * a + 0.05 * sen(t * 0.7)];
    p.fogo = 1 + 0.1 * sen(t * 13); return p; } },

  vooOrbital: { ar: true, f(t, H) {
    const p = base(t), a = suave(t / 1.2), w = t * 0.95, R = 0.2 * H * a;
    p.SHOULDER_L = [0.05, 0, -1.25 * a - 0.1]; p.ELBOW_L = [-0.15, 0, 0]; p.WRIST_L = [0, 0, 0.15 * sen(t * 2)];
    p.SHOULDER_R = [0.05, 0, 1.25 * a + 0.1]; p.ELBOW_R = [-0.15, 0, 0]; p.WRIST_R = [0, 0, -0.15 * sen(t * 2)];
    mao(p, "L", 0.15); mao(p, "R", 0.15);
    ["L", "R"].forEach((s, i) => { const z = i ? 0.05 : -0.05; p[`HIP_${s}`] = [0.35 * a, 0, z]; p[`KNEE_${s}`] = [0.45 * a, 0, 0]; p[`ANKLE_${s}`] = [0.4 * a, 0, 0]; });
    p.HEAD = [-0.3 * a, 0.25 * a, 0];
    p.raiz.p = [R * sen(w), (0.28 + 0.04 * sen(w * 2)) * H, R * cos(w) * 0.45 - 0.08 * H * a];
    p.raiz.r = [0.3 * a, w * a + PI / 2 * a, -0.32 * a];
    p.fogo = 1; p.rigidez = 90; return p; } },

  pouso: { dur: 2.4, prox: "repouso", f(t, H) {
    const p = base(t), d = saida(t / 1.25), imp = sino(t, 1.1, 1.9);
    pernasVoo(p, t, 0.07, 0.35 * (1 - d));
    ["L", "R"].forEach((s) => { p[`HIP_${s}`][0] += -0.75 * imp; p[`KNEE_${s}`][0] += 1.3 * imp; p[`ANKLE_${s}`][0] += -0.55 * imp; });
    p.SHOULDER_L = [0.1, 0, -0.55 * (1 - d) - 0.35 * imp - 0.1]; p.SHOULDER_R = [0.1, 0, 0.55 * (1 - d) + 0.35 * imp + 0.1];
    p.TORSO = [0.3 * imp, 0, 0]; p.HEAD = [-0.2 * imp, 0, 0];
    p.raiz.p = [0, 0.3 * H * (1 - d) - 0.1 * H * imp, 0];
    p.fogo = (1 + 0.5 * sino(t, 0.5, 1.2)) * (1 - suave((t - 1.05) / 0.3)); p.impacto = t > 1.2 && t < 1.3; return p; } },

  pousoHeroico: { dur: 3.6, prox: "repouso", f(t, H) {
    const p = base(t);
    const queda = 0.55, k = suave((t - queda) / 0.12) * (1 - suave((t - 2.3) / 0.9));
    const ar = 1 - entrada(t / queda);
    // no ar: corpo encolhido, punho armado
    ["L", "R"].forEach((s, i) => { const z = i ? 0.22 : -0.22;
      p[`HIP_${s}`] = [-0.5 * ar - 1.15 * k, 0, z * k]; p[`KNEE_${s}`] = [0.9 * ar + 2.0 * k, 0, 0]; p[`ANKLE_${s}`] = [-0.3 * ar - 0.85 * k, 0, 0]; });
    p.SHOULDER_R = [-2.6 * ar * (1 - k) - 0.55 * k, 0, 0.2 + 0.25 * k]; p.ELBOW_R = [-1.4 * ar * (1 - k) - 0.05 * k, 0, 0]; mao(p, "R", 1);
    p.SHOULDER_L = [0.3 * ar + 1.05 * k, 0, -0.4 * ar - 0.75 * k]; p.ELBOW_L = [-0.5 * k - 0.4 * ar, 0, 0]; mao(p, "L", 0.5);
    const olha = suave((t - 1.1) / 0.6);
    p.TORSO = [0.15 * ar + 0.85 * k, 0, 0.05 * k]; p.HEAD = [-0.35 * k - 0.35 * olha * k, -0.1 * olha * k, 0];
    p.raiz.p = [0, 0.95 * H * ar - 0.16 * H * k + 0.004 * H * sen(t * 2) * k, 0]; p.raiz.r = [0, -0.25 * k, 0];
    p.fogo = 0.9 * ar * (t < queda ? 1 : 0); p.nucleo = 0.6 + 0.4 * k; p.rigidez = t < queda + 0.15 ? 260 : 80;
    p.impacto = t > queda && t < queda + 0.08; return p; } },

  comemoracao: { dur: 3.6, prox: "repouso", f(t, H) {
    const p = base(t), a = suave(t / 0.35) * (1 - suave((t - 3.0) / 0.6)), pu = (k) => Math.max(0, sen(t * 7.5 + k));
    p.SHOULDER_L = [-2.85 * a + 0.4 * pu(0) * a, 0, -0.3 * a - 0.11]; p.ELBOW_L = [-0.55 * pu(0) * a, 0, 0];
    p.SHOULDER_R = [-2.85 * a + 0.4 * pu(PI) * a, 0, 0.3 * a + 0.11]; p.ELBOW_R = [-0.55 * pu(PI) * a, 0, 0];
    mao(p, "L", 1); mao(p, "R", 1);
    const salto = Math.abs(sen(t * PI / 1.1)) * a;
    pernasVoo(p, t, 0.1, 0.3 * salto);
    p.HEAD = [-0.28 * a, 0.15 * sen(t * 3), 0.12 * sen(t * 4)]; p.TORSO = [-0.12 * a, 0.18 * sen(t * 3), 0];
    p.raiz.p = [0, 0.13 * H * salto, 0]; p.raiz.r = [0, 0.3 * sen(t * 1.8) * a, 0];
    p.fogo = 0.95 * salto; p.nucleo = 1; return p; } },

  acerto: { dur: 2.0, prox: "repouso", f(t) {
    const p = base(t), a = suave(t / 0.3) * (1 - suave((t - 1.5) / 0.5)), pump = sino(t, 0.35, 1.0);
    p.SHOULDER_R = [-0.55 * a + 0.25 * pump, 0, 0.35 * a + 0.11]; p.ELBOW_R = [-2.0 * a - 0.35 * pump, 0, 0]; mao(p, "R", 1);
    p.TORSO = [0.14 * pump, -0.12 * a, 0]; p.HEAD = [0.18 * pump - 0.1 * a, -0.15 * a, 0];
    p.KNEE_L = [0.15 * pump, 0, 0]; p.KNEE_R = [0.15 * pump, 0, 0]; p.nucleo = 0.6 + 0.4 * a; return p; } },

  erro: { dur: 2.6, prox: "repouso", f(t) {
    const p = base(t), a = suave(t / 0.4) * (1 - suave((t - 2.0) / 0.6)), ombro = sino(t, 0.3, 1.3);
    p.SHOULDER_L = [-0.25 * a, 0.1 * a, -0.5 * a - 0.11]; p.ELBOW_L = [-1.45 * a, 0, 0]; p.WRIST_L = [0, -1.0 * a, 0];
    p.SHOULDER_R = [-0.25 * a, -0.1 * a, 0.5 * a + 0.11]; p.ELBOW_R = [-1.45 * a, 0, 0]; p.WRIST_R = [0, 1.0 * a, 0];
    mao(p, "L", 0.05); mao(p, "R", 0.05);
    p.TORSO = [-0.05 * ombro, 0, 0.07 * a]; p.HEAD = [0.18 * a, 0.1 * a, -0.22 * a]; return p; } },

  incentivo: { dur: 2.4, prox: "repouso", f(t) {
    const p = base(t), a = suave(t / 0.35) * (1 - suave((t - 1.9) / 0.5));
    p.SHOULDER_R = [-0.95 * a, -0.15 * a, 0.2 * a + 0.11]; p.ELBOW_R = [-1.65 * a, 0, 0]; p.WRIST_R = [0, 0.3 * a, 0]; mao(p, "R", 1);
    p.HEAD = [0.15 * sen(t * 6) * a, -0.1 * a, 0.08 * a]; p.TORSO = [0, -0.12 * a, 0]; p.nucleo = 0.6 + 0.4 * a; return p; } },

  surpresa: { dur: 1.8, prox: "repouso", f(t, H) {
    const p = base(t), a = suave(t / 0.18) * (1 - suave((t - 1.2) / 0.6));
    p.SHOULDER_L = [-0.45 * a, 0, -0.85 * a - 0.11]; p.ELBOW_L = [-1.25 * a, 0, 0]; p.SHOULDER_R = [-0.45 * a, 0, 0.85 * a + 0.11]; p.ELBOW_R = [-1.25 * a, 0, 0];
    mao(p, "L", 0); mao(p, "R", 0); p.HEAD = [-0.22 * a, 0, 0]; p.TORSO = [-0.14 * a, 0, 0];
    p.raiz.p = [0, 0.05 * H * sino(t, 0, 0.6), -0.04 * H * a]; p.fogo = 0.5 * sino(t, 0, 0.6); p.rigidez = 160; return p; } },

  varredura: { f(t) {
    const p = base(t), a = suave(t / 0.6), s = sen(t * 0.75);
    p.SHOULDER_R = [-2.0 * a, -0.65 * a, 0.25 * a]; p.ELBOW_R = [-1.75 * a, 0, 0]; p.WRIST_R = [0.3 * a, 0, 0]; mao(p, "R", 0.1);
    p.HEAD = [0.05, 0.62 * s * a, 0]; p.TORSO = [0.04, 0.28 * sen(t * 0.75 - 0.4) * a, 0]; return p; } },

  concorda: { dur: 1.6, prox: "repouso", f(t) { const p = base(t), a = sino(t, 0, 1.6); p.HEAD = [0.24 * sen(t * 9) * a + 0.05, 0, 0]; p.TORSO[0] += 0.04 * sen(t * 9) * a; return p; } },
  nega: { dur: 1.7, prox: "repouso", f(t) { const p = base(t), a = sino(t, 0, 1.7); p.HEAD = [0.05, 0.38 * sen(t * 8) * a, 0]; p.TORSO[1] += 0.06 * sen(t * 8) * a; return p; } },

  inicializacao: { dur: 2.6, prox: "repouso", f(t, H) {
    const p = base(t), d = 1 - saida((t - 0.4) / 1.8);
    p.TORSO = [0.55 * d, 0, 0]; p.HEAD = [0.6 * d, 0, 0]; p.SHOULDER_L = [0.2 * d, 0, -0.11]; p.SHOULDER_R = [0.2 * d, 0, 0.11];
    ["L", "R"].forEach((s) => { p[`HIP_${s}`] = [-0.5 * d, 0, 0]; p[`KNEE_${s}`] = [0.9 * d, 0, 0]; p[`ANKLE_${s}`] = [-0.4 * d, 0, 0]; });
    p.raiz.p = [0, -0.07 * H * d, 0]; p.nucleo = 0.1 + 0.9 * suave((t - 0.3) / 1.6); p.fogo = 0.6 * sino(t, 1.4, 2.3); return p; } },

  encerramento: { dur: 2.4, prox: null, f(t, H) {
    const p = base(t), d = saida(t / 1.6);
    p.TORSO = [0.55 * d, 0, 0]; p.HEAD = [0.6 * d, 0, 0];
    ["L", "R"].forEach((s) => { p[`HIP_${s}`] = [-0.5 * d, 0, 0]; p[`KNEE_${s}`] = [0.9 * d, 0, 0]; p[`ANKLE_${s}`] = [-0.4 * d, 0, 0]; });
    p.raiz.p = [0, -0.07 * H * d, 0]; p.nucleo = 0.6 * (1 - d) + 0.05; return p; } },
};
// sinônimos usados pelo app (estados de eventos reais)
const ALIAS = { acertoFinal: "comemoracao", conclusao: "comemoracao", processando: "energia", explicacao: "explicando" };
export const COREOGRAFIAS = Object.keys(ESTADOS);

/* ---------- fogo: partículas ---------- */
function sistemaFogo(max = 900) {
  const pos = new Float32Array(max * 3), vel = new Float32Array(max * 3), idade = new Float32Array(max), vida = new Float32Array(max), tam = new Float32Array(max), tipo = new Float32Array(max);
  for (let i = 0; i < max; i++) idade[i] = 1;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("idade", new THREE.BufferAttribute(idade, 1));
  g.setAttribute("tam", new THREE.BufferAttribute(tam, 1)); g.setAttribute("tipo", new THREE.BufferAttribute(tipo, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uEscala: { value: 300 } },
    vertexShader: `attribute float idade; attribute float tam; attribute float tipo; uniform float uEscala; varying float vI; varying float vT;
      void main(){ vI=idade; vT=tipo; vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv;
      gl_PointSize = idade>=1. ? 0. : tam*(0.55+idade*1.9)*uEscala/(-mv.z); }`,
    fragmentShader: `varying float vI; varying float vT;
      void main(){ vec2 c=gl_PointCoord-.5; float d=length(c); if(d>.5) discard; float s=smoothstep(.5,0.,d);
      vec3 quente=vec3(1.,.97,.8), laranja=vec3(1.,.55,.12), brasa=vec3(.75,.16,.04), verde=vec3(.62,1.,.35);
      vec3 col = vI<.18 ? mix(quente,laranja,vI/.18) : mix(laranja,brasa,(vI-.18)/.82);
      if(vT>.5) col = mix(verde, vec3(1.,.85,.4), vI);
      float a = pow(1.-vI,1.6)*s*(vT>.5?1.2:.9);
      gl_FragColor=vec4(col*a,a); }`,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false;
  let cursor = 0;
  return {
    pts,
    emitir(o, dir, n, { vel: v0 = 9, abertura = 0.16, vidaMin = 0.28, vidaMax = 0.55, tamanho = 1.2, t = 0, espalhar = 0 } = {}) {
      for (let k = 0; k < n; k++) {
        const i = cursor; cursor = (cursor + 1) % max;
        const ax = (Math.random() - 0.5) * 2 * abertura, az = (Math.random() - 0.5) * 2 * abertura, vv = v0 * (0.75 + Math.random() * 0.5);
        pos[i * 3] = o.x + (Math.random() - 0.5) * espalhar; pos[i * 3 + 1] = o.y; pos[i * 3 + 2] = o.z + (Math.random() - 0.5) * espalhar;
        vel[i * 3] = (dir.x + ax) * vv; vel[i * 3 + 1] = (dir.y + (Math.random() - 0.5) * abertura) * vv; vel[i * 3 + 2] = (dir.z + az) * vv;
        idade[i] = 0; vida[i] = vidaMin + Math.random() * (vidaMax - vidaMin); tam[i] = tamanho * (0.7 + Math.random() * 0.6); tipo[i] = t;
      }
    },
    atualizar(dt, chao) {
      for (let i = 0; i < max; i++) {
        if (idade[i] >= 1) continue;
        idade[i] = Math.min(1, idade[i] + dt / vida[i]);
        vel[i * 3] *= 0.97; vel[i * 3 + 2] *= 0.97; vel[i * 3 + 1] = vel[i * 3 + 1] * 0.97 + (tipo[i] > 0.5 ? -4 : 2.2) * dt;
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        if (pos[i * 3 + 1] < chao) { // espalha no chão
          pos[i * 3 + 1] = chao; const vy = -vel[i * 3 + 1]; vel[i * 3 + 1] = vy * 0.15;
          const ang = Math.random() * PI * 2; vel[i * 3] += cos(ang) * vy * 0.55; vel[i * 3 + 2] += sen(ang) * vy * 0.55;
        }
      }
      g.attributes.position.needsUpdate = true; g.attributes.idade.needsUpdate = true; g.attributes.tam.needsUpdate = true; g.attributes.tipo.needsUpdate = true;
    },
    dispose() { g.dispose(); m.dispose(); },
  };
}

function texturaChama() {
  const c = document.createElement("canvas"); c.width = 64; c.height = 256; const g = c.getContext("2d");
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, "rgba(255,255,240,1)"); gr.addColorStop(0.15, "rgba(255,220,140,.95)"); gr.addColorStop(0.45, "rgba(255,130,30,.75)"); gr.addColorStop(1, "rgba(200,40,10,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 64, 256);
  const lat = g.createLinearGradient(0, 0, 64, 0); lat.addColorStop(0, "rgba(0,0,0,1)"); lat.addColorStop(0.5, "rgba(0,0,0,0)"); lat.addColorStop(1, "rgba(0,0,0,1)");
  g.globalCompositeOperation = "destination-out"; g.fillStyle = lat; g.fillRect(0, 0, 64, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* ---------- componente ---------- */
export async function montarPersonagem(host, { glb, fps = 60, aoMudar, enquadre = {}, inicial = "repouso", segueMouse = true } = {}) {
  const reduz = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fallback = () => { host.innerHTML = `<div class="mascote-fallback">${emblemaSVG("pf" + Math.random().toString(36).slice(2, 6))}</div>`; return { modo: "svg", estado(n) { aoMudar?.(n); }, girar() {}, pausar() {}, destruir() { host.innerHTML = ""; } }; };
  if (!glb) return fallback();
  let gltf; try { gltf = await new GLTFLoader().loadAsync(glb); } catch { return fallback(); }

  const canvas = document.createElement("canvas"); canvas.className = "mascote-canvas"; host.innerHTML = ""; host.appendChild(canvas);
  let r; try { r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" }); } catch { return fallback(); }
  let densidade = 1; r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15;

  const cena = new THREE.Scene(); const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 400);
  cena.add(new THREE.HemisphereLight("#e4e9ff", "#1a1724", 1.25));
  const chave = new THREE.DirectionalLight("#ffffff", 2.3); chave.position.set(4, 9, 10); cena.add(chave);
  const contra = new THREE.DirectionalLight("#8bea48", 2.4); contra.position.set(-6, 5, -8); cena.add(contra);
  const rimA = new THREE.DirectionalLight("#f5b84d", 1.2); rimA.position.set(7, 2, -5); cena.add(rimA);

  const pivo = new THREE.Group(); cena.add(pivo);
  const raiz = new THREE.Group(); pivo.add(raiz);
  const modelo = gltf.scene; raiz.add(modelo); texturasNitidas(modelo, r);
  let nivelQ = 2;
  modelo.updateMatrixWorld(true);
  const caixa = new THREE.Box3().setFromObject(modelo); const tam = caixa.getSize(new THREE.Vector3()); const centro = caixa.getCenter(new THREE.Vector3());
  const H = tam.y;
  modelo.position.set(-centro.x, -caixa.min.y - H * 0.5, -centro.z); // giro em torno do centro do corpo
  const J = {}; ARTIC.forEach((n) => (J[n] = modelo.getObjectByName(n)));
  const ok = J.SHOULDER_L && J.ELBOW_R && J.HIP_L && J.ANKLE_R;
  if (!ok) console.warn("Praxis: esqueleto incompleto no GLB");

  // bocais dos propulsores: base de cada tornozelo (esteiras)
  modelo.updateMatrixWorld(true);
  const bocais = ["L", "R"].map((s) => {
    const no = J[`ANKLE_${s}`]; const bx = new THREE.Box3().setFromObject(no); const c = bx.getCenter(new THREE.Vector3());
    const local = no.worldToLocal(new THREE.Vector3(c.x, bx.min.y + 0.05, c.z));
    const ponto = new THREE.Object3D(); ponto.position.copy(local); no.add(ponto);
    // chamas visíveis
    const tex = texturaChama();
    const chama = new THREE.Group(); ponto.add(chama);
    const cone = (rad, alt, op) => { const m = new THREE.Mesh(new THREE.ConeGeometry(rad, alt, 24, 1, true), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      m.rotation.x = PI; m.position.y = -alt / 2; chama.add(m); return m; };
    const nucleoChama = cone(0.18, 0.9, 1), externo = cone(0.34, 1.7, 0.75), aura = cone(0.55, 1.2, 0.3);
    const luz = new THREE.PointLight("#ff9a3c", 0, H * 0.9, 1.6); ponto.add(luz);
    return { ponto, chama, nucleoChama, externo, aura, luz, tex };
  });
  // luz do núcleo do peito
  const luzNucleo = new THREE.PointLight("#f5b84d", 3, H * 0.5, 2); luzNucleo.position.set(0, H * 0.13, H * 0.12); J.TORSO?.add(luzNucleo);

  // chão: brilho, anel de impacto
  const chaoG = new THREE.Group(); pivo.add(chaoG);
  const brilhoTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const brilhoChao = new THREE.Mesh(new THREE.PlaneGeometry(H * 0.9, H * 0.9), new THREE.MeshBasicMaterial({ map: brilhoTex, color: "#ff8a2a", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  brilhoChao.rotation.x = -PI / 2; brilhoChao.position.y = 0.02; chaoG.add(brilhoChao);
  const sombra = new THREE.Mesh(new THREE.PlaneGeometry(H * 0.55, H * 0.55), new THREE.MeshBasicMaterial({ map: brilhoTex, color: "#000000", transparent: true, opacity: 0.55, depthWrite: false }));
  sombra.rotation.x = -PI / 2; sombra.position.y = 0.01; chaoG.add(sombra);
  const onda = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 96), new THREE.MeshBasicMaterial({ color: "#a8ff5c", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  onda.rotation.x = -PI / 2; onda.position.y = 0.04; chaoG.add(onda);
  const onda2 = onda.clone(); onda2.material = onda.material.clone(); onda2.material.color.set("#f5b84d"); chaoG.add(onda2);
  let tOnda = 9;

  // esfera de energia
  const esfera = new THREE.Group(); cena.add(esfera);
  const esferaN = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.MeshBasicMaterial({ color: "#eaffd0", transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
  const esferaA = new THREE.Sprite(new THREE.SpriteMaterial({ map: brilhoTex, color: "#8bea48", transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  esfera.add(esferaN, esferaA); const luzEsfera = new THREE.PointLight("#8bea48", 0, H * 0.6, 1.6); esfera.add(luzEsfera);
  const aneisE = [0, 1].map((i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.05, 8, 64), new THREE.MeshBasicMaterial({ color: i ? "#f5b84d" : "#a8ff5c", transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })); esfera.add(m); return m; });

  const fogo = sistemaFogo(1100); cena.add(fogo.pts);

  // enquadramento: palco inclui espaço para voo
  const alturaVoo = enquadre.alturaVoo ?? 0.5, margem = enquadre.margem ?? 1.08;
  function ajusta() {
    const w = host.clientWidth || 300, h = host.clientHeight || 300; r.setPixelRatio(nitidez(w, h, nivelQ)); r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
    const altura = H * (1 + alturaVoo) * margem, largura = Math.max(tam.x * 1.25, H * 0.92) * margem, k = 2 * Math.tan((cam.fov * PI) / 360);
    const dist = Math.max(altura / k, largura / (k * cam.aspect));
    const alvoY = H * (1 + alturaVoo) * 0.5 - H * 0.04;
    cam.position.set(0, alvoY + H * 0.12, dist); cam.lookAt(0, alvoY, 0);
    fogo.pts.material.uniforms.uEscala.value = h * 1.15 / k / H * 2.2;
  }
  ajusta(); const ro = new ResizeObserver(ajusta); ro.observe(host);
  const soltaQ = aoMudarQualidade((n) => { nivelQ = n; densidade = [0.45, 0.7, 1][n]; ajusta(); });

  // molas por junta
  const est = {}; ARTIC.forEach((n) => (est[n] = { x: [0, 0, 0], v: [0, 0, 0] }));
  const raizE = { p: [0, 0, 0], vp: [0, 0, 0], r: [0, 0, 0], vr: [0, 0, 0] };
  let nucleoAtual = 0.6, fogoAtual = 0, energiaAtual = 0;
  const euler = new THREE.Euler();
  function mola(x, v, alvo, k, dt) { for (let i = 0; i < 3; i++) { const a = k * (alvo[i] - x[i]) - 2 * Math.sqrt(k) * v[i]; v[i] += a * dt; x[i] += v[i] * dt; } }

  let estado = "", tEstado = 0, fila = [];
  const noAr = () => raizE.p[1] > H * 0.12;
  function definir(nome) {
    nome = ALIAS[nome] || nome; if (!ESTADOS[nome]) return;
    const def = ESTADOS[nome];
    if (def.ar && !noAr() && nome !== "decolagem") { fila = [nome]; iniciar("decolagem"); return; }
    if (!def.ar && noAr() && !["pouso", "pousoHeroico", "comemoracao", "energia", "surpresa"].includes(nome)) { fila = [nome]; iniciar("pouso"); return; }
    fila = []; iniciar(nome);
  }
  function iniciar(nome) { estado = nome; tEstado = 0; aoMudar?.(nome); }
  iniciar(ESTADOS[inicial] ? inicial : "repouso");

  // interação
  let visivel = true, ativo = true, rodando = false, ultimo = 0, mx = 0, my = 0, giro = 0;
  const io = new IntersectionObserver(([e]) => { visivel = e.isIntersecting; liga(); }); io.observe(host);
  const vis = () => liga(); document.addEventListener("visibilitychange", vis);
  const mov = (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }; if (segueMouse) addEventListener("pointermove", mov, { passive: true });
  const relogio = new THREE.Clock();
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), quat = new THREE.Quaternion();
  let tGlobal = 0;

  function quadro(agora) {
    if (!visivel || document.hidden || !ativo) { rodando = false; relogio.stop(); return; }
    requestAnimationFrame(quadro);
    if (agora - ultimo < 1000 / fps - 2) return; ultimo = agora;
    const dt = Math.min(relogio.getDelta(), 1 / 20); tGlobal += dt; tEstado += dt;
    const def = ESTADOS[estado];
    if (def.dur && tEstado >= def.dur) { const prox = fila.shift() || def.prox; if (prox) { if (prox === def.prox || !fila.length) definir(prox); } else tEstado = def.dur; }
    const alvo = ESTADOS[estado].f(reduz ? 0 : tEstado + (def.dur ? 0 : tGlobal * 0), H);
    const k = alvo.rigidez || 70;

    // juntas
    for (const n of ARTIC) {
      const no = J[n]; if (!no) continue; const a = alvo[n] || [0, 0, 0];
      const kk = n.startsWith("FINGER") || n.startsWith("TIP") || n.startsWith("THUMB") ? k * 1.6 : n.startsWith("HIP") || n.startsWith("KNEE") || n.startsWith("ANKLE") ? k * 1.2 : k;
      mola(est[n].x, est[n].v, a, kk, dt); euler.set(est[n].x[0], est[n].x[1], est[n].x[2], "XYZ"); no.quaternion.setFromEuler(euler);
    }
    mola(raizE.p, raizE.vp, alvo.raiz.p, k * 0.55, dt); mola(raizE.r, raizE.vr, alvo.raiz.r, k * 0.5, dt);
    raiz.position.set(raizE.p[0], raizE.p[1] + H * 0.5, raizE.p[2]); raiz.rotation.set(raizE.r[0], raizE.r[1], raizE.r[2], "YXZ");
    fogoAtual += ((alvo.fogo || 0) - fogoAtual) * Math.min(1, dt * 10);
    energiaAtual += ((alvo.energia || 0) - energiaAtual) * Math.min(1, dt * 4);
    nucleoAtual += ((alvo.nucleo ?? 0.6) - nucleoAtual) * Math.min(1, dt * 5);

    if (!reduz) { pivo.rotation.y += ((mx * 0.55 + giro) - pivo.rotation.y) * 0.05; pivo.rotation.x += (my * 0.06 - pivo.rotation.x) * 0.05; }
    else pivo.rotation.y = giro;
    cena.updateMatrixWorld(true);

    // fogo dos propulsores
    const f = fogoAtual;
    bocais.forEach((b, i) => {
      const fl = 0.85 + 0.15 * sen(tGlobal * 37 + i * 2) + 0.1 * sen(tGlobal * 23 + i);
      b.chama.visible = f > 0.02; b.chama.scale.set(0.9 + 0.35 * f, f * fl * 1.7, 0.9 + 0.35 * f);
      b.nucleoChama.material.opacity = Math.min(1, f * 1.2); b.externo.material.opacity = 0.7 * f; b.aura.material.opacity = 0.3 * f;
      b.luz.intensity = f * 55 * fl;
      if (f > 0.03) {
        b.ponto.getWorldPosition(tmp); b.ponto.getWorldQuaternion(quat); tmp2.set(0, -1, 0).applyQuaternion(quat);
        fogo.emitir(tmp, tmp2, Math.round(f * 7 * densidade * (60 * dt)), { vel: 7 + 5 * f, abertura: 0.14, tamanho: 1.05 * (0.7 + 0.5 * f) });
        if (Math.random() < f * 0.5) fogo.emitir(tmp, tmp2, 1, { vel: 5, abertura: 0.35, vidaMin: 0.4, vidaMax: 0.8, tamanho: 0.35, t: 1 });
      }
    });
    // chão reage à proximidade do fogo
    const altura = Math.max(0, raizE.p[1]);
    brilhoChao.material.opacity = f * Math.max(0, 1 - altura / (H * 0.6)) * 0.9; brilhoChao.position.x = raizE.p[0]; brilhoChao.position.z = raizE.p[2];
    sombra.material.opacity = 0.55 * Math.max(0.15, 1 - altura / (H * 0.7)); sombra.position.x = raizE.p[0]; sombra.position.z = raizE.p[2];
    sombra.scale.setScalar(1 - Math.min(0.5, altura / H));
    // impacto
    if (alvo.impacto && tOnda > 0.5) {
      tOnda = 0; tmp.set(raizE.p[0], 0.05, raizE.p[2]); raiz.parent.localToWorld(tmp);
      for (let a = 0; a < 70; a++) { const ang = (a / 70) * PI * 2; tmp2.set(cos(ang), 0.25 + Math.random() * 0.3, sen(ang)); fogo.emitir(tmp, tmp2, 1, { vel: 8 + Math.random() * 6, abertura: 0.1, vidaMin: 0.35, vidaMax: 0.75, tamanho: 0.6, t: a % 3 ? 1 : 0 }); }
      host.dispatchEvent(new CustomEvent("impacto"));
    }
    tOnda += dt;
    const ko = Math.min(1, tOnda / 0.7);
    onda.material.opacity = (1 - ko) * 0.9; onda.scale.setScalar(0.2 + ko * H * 0.55); onda.position.set(raizE.p[0], 0.04, raizE.p[2]);
    onda2.material.opacity = (1 - Math.min(1, tOnda / 0.9)) * 0.7; onda2.scale.setScalar(0.1 + Math.min(1, tOnda / 0.9) * H * 0.38); onda2.position.copy(onda.position);
    // energia entre as mãos
    esfera.visible = energiaAtual > 0.02;
    if (esfera.visible && J.WRIST_L && J.WRIST_R) {
      J.WRIST_L.getWorldPosition(tmp); J.WRIST_R.getWorldPosition(tmp2); tmp.add(tmp2).multiplyScalar(0.5);
      raiz.getWorldQuaternion(quat); tmp2.set(0, 0, 0.09 * H).applyQuaternion(quat); esfera.position.copy(tmp).add(tmp2);
      const s = energiaAtual * H * 0.028 * (1 + 0.12 * sen(tGlobal * 14));
      esferaN.scale.setScalar(s); esferaA.scale.setScalar(s * 6); aneisE.forEach((m, i) => { m.scale.setScalar(s); m.rotation.set(tGlobal * (2 + i), tGlobal * (1.3 - i * 2.2), 0); });
      luzEsfera.intensity = energiaAtual * 14;
      if (Math.random() < energiaAtual * 0.6) { tmp2.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(); fogo.emitir(esfera.position, tmp2, 1, { vel: 3, abertura: 0.2, vidaMin: 0.3, vidaMax: 0.5, tamanho: 0.35, t: 1 }); }
    }
    luzNucleo.intensity = 2 + nucleoAtual * 10 * (0.85 + 0.15 * sen(tGlobal * 3));

    fogo.atualizar(dt, 0.05);
    r.render(cena, cam);
  }
  function liga() { if (!rodando && visivel && !document.hidden && ativo) { rodando = true; relogio.start(); requestAnimationFrame(quadro); } }
  liga();

  return {
    modo: "3d", estados: COREOGRAFIAS,
    get estadoAtual() { return estado; },
    estado: definir, girar(rad) { giro = rad; }, pausar(p) { ativo = !p; liga(); },
    destruir() {
      ativo = false; soltaQ(); io.disconnect(); ro.disconnect(); document.removeEventListener("visibilitychange", vis); removeEventListener("pointermove", mov);
      cena.traverse((o) => { o.geometry?.dispose(); [].concat(o.material || []).forEach((m) => { m.map?.dispose(); m.dispose(); }); });
      fogo.dispose(); r.dispose(); host.innerHTML = "";
    },
  };
}
