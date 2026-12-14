// Ícones originais do Praxis CK: grade 24×24, traço metálico de 1,7 px
// e um detalhe de energia (classe "e", verde) ou núcleo (classe "n", âmbar).
// Uso: icone("compilar") → string SVG; preencherIcones() troca [data-icone].

const P = {
  // fluxo
  estudar: `<path d="M3 5.5c3-1 6-1 9 1 3-2 6-2 9-1v13c-3-1-6-1-9 1-3-2-6-2-9-1z"/><path d="M12 6.5v13"/><path class="e" d="M6 9.5h3M6 12.5h3M15 9.5h3"/>`,
  escrever: `<path d="M8 6 3 12l5 6M16 6l5 6-5 6"/><rect class="e f" x="11" y="7" width="2" height="10" rx="1"/>`,
  compilar: `<path d="M12 2.8l1.6 2.3 2.7-.6.6 2.7 2.4 1.5-1.2 2.5 1.2 2.5-2.4 1.5-.6 2.7-2.7-.6L12 21.2l-1.6-2.3-2.7.6-.6-2.7-2.4-1.5L5.9 12 4.7 9.5l2.4-1.5.6-2.7 2.7.6z"/><path class="e" d="M9.5 12.2l1.8 1.8 3.3-3.6"/>`,
  executar: `<path d="M12 2.5l8.2 4.75v9.5L12 21.5l-8.2-4.75v-9.5z"/><path class="e f" d="M10 8.6l5.4 3.4-5.4 3.4z"/>`,
  testar: `<path d="M12 2.8l7.5 3v6c0 4.6-3.2 8-7.5 9.4C7.7 19.8 4.5 16.4 4.5 11.8v-6z"/><path class="e" d="M8.6 12.2l2.4 2.4 4.6-5"/>`,
  salvar: `<path d="M4.5 3.5h12l3 3v14h-15z"/><path d="M8 3.5v5h7v-5"/><rect class="n f" x="8" y="13" width="8" height="5" rx="1.2"/>`,
  // seções do app
  aprender: `<path d="M2.5 9 12 4.5 21.5 9 12 13.5z"/><path d="M6 11v4.5c3.5 2.6 8.5 2.6 12 0V11"/><path class="e" d="M21.5 9v5.5"/><circle class="e f" cx="21.5" cy="15.5" r="1.2"/>`,
  construir: `<path d="M14.5 3.5a4.5 4.5 0 0 0-4.3 5.8L3.5 16v4.5H8l6.7-6.7a4.5 4.5 0 0 0 5.8-4.3l-2.6 2.6-3-1-1-3z"/><circle class="n f" cx="6" cy="18" r="1.2"/>`,
  desafios: `<path d="M5 21V3.5"/><path d="M5 4.5c3-2 6 2 9 0s5-1 5-1v9s-2-1-5 1-6-2-9 0"/><path class="e" d="M9 7.5v5M13 6.5v5"/>`,
  notas: `<path d="M5 3.5h10l4 4v13H5z"/><path d="M15 3.5v4h4"/><path class="e" d="M8.5 12h7M8.5 15.5h7M8.5 8.5h3"/>`,
  progresso: `<path d="M3.5 20.5h17"/><path d="M6 17v-4M10.5 17V9M15 17v-6"/><path class="e" d="M4 10.5 9 6l4 3 6.5-5.5"/><circle class="n f" cx="19.5" cy="3.5" r="1.4"/>`,
  ajustes: `<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/><circle class="e f" cx="12" cy="12" r="1.1"/>`,
  // princípios
  escudo: `<path d="M12 2.8l7.5 3v6c0 4.6-3.2 8-7.5 9.4C7.7 19.8 4.5 16.4 4.5 11.8v-6z"/><rect class="e" x="9" y="10.5" width="6" height="5" rx="1"/><path class="e" d="M10 10.5V9a2 2 0 0 1 4 0v1.5"/>`,
  chave: `<circle cx="8" cy="15" r="4.5"/><path d="M11.3 11.7 20 3M16.5 6.5l2.5 2.5M14 9l2 2"/><circle class="n f" cx="8" cy="15" r="1.4"/>`,
  semRastro: `<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/><path class="e" d="M4 20 20 4"/>`,
  pasta: `<path d="M3 6.5a1.5 1.5 0 0 1 1.5-1.5H9l2 2.5h8.5A1.5 1.5 0 0 1 21 9v9.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z"/><path class="e" d="M7 14h4M7 16.5h7"/>`,
  // ações
  baixar: `<path d="M12 3.5v11"/><path class="e" d="M7.5 10.5 12 15l4.5-4.5"/><path d="M4 16.5v3h16v-3"/>`,
  codigo: `<path d="M9 3.5H5.5v17H9M15 3.5h3.5v17H15"/><path class="e" d="M10 15l4-6"/>`,
  seta: `<path d="M4 12h15"/><path class="e" d="M13.5 6.5 19 12l-5.5 5.5"/>`,
  play: `<path class="e f" d="M8 5.5l11 6.5-11 6.5z"/>`,
  pausa: `<rect class="f" x="6.5" y="5" width="3.6" height="14" rx="1"/><rect class="f" x="13.9" y="5" width="3.6" height="14" rx="1"/>`,
  parar: `<rect class="f" x="6" y="6" width="12" height="12" rx="2"/>`,
  buscar: `<circle cx="10.5" cy="10.5" r="6"/><path class="e" d="M15 15l5.5 5.5"/>`,
  estrela: `<path class="n f" d="M12 3.2l2.6 5.5 6 .8-4.4 4.1 1.1 5.9L12 16.6l-5.3 2.9 1.1-5.9-4.4-4.1 6-.8z"/>`,
  livro: `<path d="M4.5 4.5A1.5 1.5 0 0 1 6 3h13.5v15H6a1.5 1.5 0 0 0-1.5 1.5z"/><path d="M4.5 19.5A1.5 1.5 0 0 0 6 21h13.5v-3"/><path class="e" d="M9 7.5h6M9 10.5h4"/>`,
  check: `<path class="e" d="M5 12.5l4.5 4.5L19 7.5"/>`,
  xis: `<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>`,
  copiar: `<rect x="8.5" y="8.5" width="12" height="12" rx="2"/><path d="M15.5 8.5v-3a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3"/>`,
  offline: `<path d="M5 13.5a10 10 0 0 1 14 0"/><path d="M8 16.5a6 6 0 0 1 8 0"/><circle class="e f" cx="12" cy="19.5" r="1.3"/><path class="n" d="M3 3l18 18"/>`,
  // estados do mentor
  acenar: `<path d="M8.5 13V5.5a1.5 1.5 0 0 1 3 0V11M11.5 10V4a1.5 1.5 0 0 1 3 0v7M14.5 10.5v-5a1.5 1.5 0 0 1 3 0V14c0 4-2.5 6.5-6 6.5-2.5 0-4-1.2-5.5-3.5L4 13.5a1.5 1.5 0 0 1 2.4-1.8L8.5 14"/><path class="e" d="M19.5 3.5c1 1 1.5 2 1.5 3.5M3 4.5C2.2 5.6 2 6.6 2 8"/>`,
  pensar: `<path d="M6 13.5A6.5 6.5 0 1 1 18.5 11c0 1.8-.8 3-2 4.2V18H9v-2.5A6.3 6.3 0 0 1 6 13.5z"/><path d="M9.5 21h5"/><circle class="e f" cx="9.5" cy="10.5" r="1"/><circle class="e f" cx="12.5" cy="10.5" r="1"/><circle class="e f" cx="15.5" cy="10.5" r="1"/>`,
  falar: `<path d="M4 5.5h16v10H11l-4.5 4v-4H4z"/><path class="e" d="M8 9.5h8M8 12h5"/>`,
  foguete: `<path d="M12 2.5c3.2 2.2 4.6 5.6 4.3 10l-1.8 3h-5l-1.8-3C7.4 8.1 8.8 4.7 12 2.5z"/><circle cx="12" cy="9" r="1.8"/><path d="M7.7 12.5 5 15.5l.5 2.5 3-1.5M16.3 12.5l2.7 3-.5 2.5-3-1.5"/><path class="n f" d="M10.2 16.5h3.6L12 21.5z"/>`,
  chama: `<path d="M12 21.5c-3.9 0-6.5-2.7-6.5-6.2 0-3.8 3.4-5.7 3.9-10.8 2.6 1.6 4 4 3.8 6.6 1-.6 1.7-1.6 2-2.9 2 2 3.3 4.4 3.3 7.1 0 3.5-2.6 6.2-6.5 6.2z"/><path class="n f" d="M12 21.5c-1.7 0-2.9-1.2-2.9-2.8 0-1.8 1.5-2.6 2.2-4.7 1.9 1 3.6 2.6 3.6 4.7 0 1.6-1.2 2.8-2.9 2.8z"/>`,
  orbita: `<ellipse cx="12" cy="12" rx="9.5" ry="4" transform="rotate(-25 12 12)"/><circle cx="12" cy="12" r="3"/><circle class="e f" cx="19.6" cy="7.6" r="1.6"/>`,
  pouso: `<path d="M3 20.5h18"/><path d="M12 3v9M8.5 8.5 12 12l3.5-3.5"/><path class="e" d="M6 17.5c1.8-1.3 3.8-2 6-2s4.2.7 6 2"/>`,
  esfera: `<circle cx="12" cy="12" r="8.5"/><circle class="e f" cx="12" cy="12" r="3.4"/><path class="e" d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22"/>`,
  raio: `<path class="n f" d="M13.5 2.5 5 13.5h6l-1 8 8.5-11h-6z"/>`,
  alerta: `<path d="M12 3 2.5 20h19z"/><path class="n" d="M12 9.5v5"/><circle class="n f" cx="12" cy="17" r="1"/>`,
  concordar: `<circle cx="12" cy="12" r="9"/><path class="e" d="M8 12.2l2.8 2.8L16 9.5"/>`,
  erro: `<circle cx="12" cy="12" r="9"/><path class="n" d="M9 9l6 6M15 9l-6 6"/>`,
  trofeu: `<path d="M7 3.5h10v5a5 5 0 0 1-10 0z"/><path d="M7 5.5H4v1.5A3.5 3.5 0 0 0 7.5 10.5M17 5.5h3v1.5a3.5 3.5 0 0 1-3.5 3.5"/><path d="M12 13.5V17M8 20.5h8M9.5 17h5v3.5h-5z"/><path class="n f" d="M12 5.5l.9 1.8 2 .3-1.4 1.4.3 2L12 10l-1.8 1 .3-2-1.4-1.4 2-.3z"/>`,
  radar: `<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path class="e" d="M12 12 18.5 5.5"/><circle class="e f" cx="16" cy="9" r="1.2"/>`,
  mapa: `<path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z"/><path d="M9 4v13.5M15 6.5V20"/><circle class="n f" cx="12" cy="11" r="1.5"/>`,
  lampada: `<path d="M9 17.5h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9V16h7v-2.1A6 6 0 0 0 12 3z"/><path class="e" d="M12 7v4M10.5 9.5h3"/>`,
  java: `<path d="M5 13h12v2.5a4.5 4.5 0 0 1-4.5 4.5h-3A4.5 4.5 0 0 1 5 15.5z"/><path d="M17 14h1.5a2 2 0 0 1 0 4H16.5"/><path class="n" d="M9 3.5c-1 1.5 1 2.5 0 4M12.5 2.5c-1 1.5 1 2.5 0 4.5"/>`,
  markdown: `<rect x="2.5" y="5.5" width="19" height="13" rx="2"/><path d="M6 15.5v-7l2.5 3 2.5-3v7"/><path class="e" d="M16.5 8.5v6.5M14 12.5l2.5 2.5 2.5-2.5"/>`,
  github: `<path d="M9 19.5c-4 1.3-4-2-5.5-2.5m11 4.5v-3.4a3 3 0 0 0-.8-2.3c2.7-.3 5.5-1.3 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.3 4.3 0 0 0-.1-3.2s-1-.3-3.4 1.3a11.6 11.6 0 0 0-6 0C6 2.6 5 2.9 5 2.9a4.3 4.3 0 0 0-.1 3.2 4.6 4.6 0 0 0-1.3 3.2c0 4.6 2.8 5.7 5.5 6a3 3 0 0 0-.8 2.3v3.4"/>`,
  terminal: `<rect x="2.5" y="4" width="19" height="16" rx="2"/><path class="e" d="M6.5 9.5l3 2.5-3 2.5"/><path d="M12 15h5"/>`,
  janela: `<rect x="2.5" y="4" width="19" height="16" rx="2"/><path d="M2.5 8.5h19"/><circle class="e f" cx="5.5" cy="6.3" r=".9"/>`,
};

export function icone(nome, classe = "") {
  const corpo = P[nome] || P.janela;
  return `<svg class="ic ${classe}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${corpo}</svg>`;
}

export function preencherIcones(raiz = document) {
  raiz.querySelectorAll("[data-icone]").forEach((el) => { el.innerHTML = icone(el.dataset.icone, el.dataset.iconeClasse || ""); });
}

export const NOMES_ICONES = Object.keys(P);
