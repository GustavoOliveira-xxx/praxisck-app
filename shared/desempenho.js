// Regulador de qualidade compartilhado: mede o tempo real entre quadros e,
// se a máquina não acompanhar, reduz a resolução e a taxa dos efeitos.
// Níveis: 2 alto, 1 médio, 0 econômico. Só desce (evita oscilar), salvo
// pedido explícito por ?qualidade=alta|media|baixa.

const ouvintes = new Set();
const pedido = new URLSearchParams(location.search).get("qualidade");
const fixo = { alta: 2, media: 1, baixa: 0 }[pedido];
let nivel = fixo ?? ((navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4 ? 1 : 2);

export const qualidade = () => nivel;
export function aoMudarQualidade(fn) { ouvintes.add(fn); fn(nivel); return () => ouvintes.delete(fn); }
function define(n) { if (n === nivel) return; nivel = n; ouvintes.forEach((fn) => fn(nivel)); document.documentElement.dataset.qualidade = nivel; }
document.documentElement.dataset.qualidade = nivel;

// amostragem: janelas de ~2,5 s; se o percentil 85 passar de 24 ms, desce um nível
if (fixo === undefined) {
  let ultimo = 0, amostras = [], inicio = 0, carencia = performance.now() + 2500;
  const medir = (t) => {
    requestAnimationFrame(medir);
    if (document.hidden) { ultimo = 0; return; }
    if (ultimo) amostras.push(t - ultimo);
    ultimo = t;
    if (!inicio) inicio = t;
    if (t - inicio < 2500) return;
    if (t > carencia && amostras.length > 20 && nivel > 0) {
      const ord = amostras.slice().sort((a, b) => a - b); const p85 = ord[Math.floor(ord.length * 0.85)];
      if (p85 > 24) { define(nivel - 1); carencia = t + 3000; }
    }
    amostras = []; inicio = t;
  };
  requestAnimationFrame(medir);
}

/**
 * Resolução do canvas 3D: telas pequenas (painel do Mentor) ganham
 * supersampling para o personagem não ficar serrilhado; telas grandes
 * respeitam um teto de pixels por nível de qualidade.
 */
export function nitidez(largura, altura, n = nivel) {
  const dpr = Math.max(1, window.devicePixelRatio || 1);
  const alvo = dpr * [1, 1.5, 2][n];
  const orcamento = [0.9e6, 1.8e6, 3.2e6][n];
  const px = Math.max(1, largura * altura);
  return Math.max(Math.min(dpr, 1.25), Math.min(alvo, Math.sqrt(orcamento / px), 3));
}

/** Texturas mais nítidas em ângulo (filtro anisotrópico) e mipmaps. */
export function texturasNitidas(raiz, renderer) {
  const max = renderer.capabilities.getMaxAnisotropy?.() || 1;
  raiz.traverse((o) => [].concat(o.material || []).forEach((m) => {
    for (const k of ["map", "normalMap", "emissiveMap", "roughnessMap", "metalnessMap"]) if (m[k]) { m[k].anisotropy = Math.min(8, max); m[k].needsUpdate = true; }
  }));
}
