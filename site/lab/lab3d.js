// Praxis CK Lab, rodada 2: utilidades comuns.
// O J.J é arte original do autor e fica em assets/jj (público). Se o modelo
// não carregar (WebGL indisponível, arquivo ausente), cada componente cai
// sozinho no emblema do Praxis CK.

import { assetsPrivados } from "../../shared/mascote.js";

export const BASE_PRIVADA = new URL("../../assets/jj/", import.meta.url).href;
export const reduz = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

let cache;
/** {corpo, totem, cabeca:{glb}} ou null quando o J.J não está disponível */
export function jj() {
  return (cache ??= assetsPrivados(BASE_PRIVADA).then((p) => (p ? { ...p, cabeca: { glb: p.totem.glb, manifesto: p.totem.manifesto }, svg: BASE_PRIVADA + "PraxisCK_Head.svg", visor: BASE_PRIVADA + "PraxisCK_Visor.svg" } : null)));
}

const PAGINAS = [["index.html", "Lab"], ["../index.html", "Atual"], ["hangar.html", "Hangar"], ["console.html", "Console vivo"], ["elenco.html", "Elenco"], ["orbita.html", "Órbita"], ["tradutor.html", "Tradutor"], ["revista.html", "Revista"], ["conversa.html", "Conversa"], ["vitrine.html", "Vitrine"]];
/** barra inferior para navegar entre as propostas */
export function barraLab(atual) {
  const nav = document.createElement("nav");
  nav.className = "labbar"; nav.setAttribute("aria-label", "Propostas do laboratório");
  nav.innerHTML = "<b>Praxis CK Lab</b>" + PAGINAS.map(([h, n]) => `<a href="${h}"${n === atual ? ' aria-current="page"' : ""}>${n}</a>`).join("");
  document.body.appendChild(nav);
}

/** mostra o progresso do download do GLB (são arquivos grandes) */
export function aviso(palco, texto = "carregando o J.J") {
  const el = document.createElement("p"); el.className = "carregando"; el.innerHTML = `<b>●</b> ${texto}…`;
  palco.appendChild(el);
  return () => { el.style.opacity = 0; setTimeout(() => el.remove(), 500); };
}

/** monta só quando o elemento chega perto da tela */
export function quandoVisivel(el, fn, margem = "250px") {
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); fn(); } }, { rootMargin: margem });
  io.observe(el);
}
