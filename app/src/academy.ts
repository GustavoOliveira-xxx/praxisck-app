// Conteúdo da Academy (content/academy), empacotado no app pelo Vite: funciona
// offline e cada versão do app leva exatamente o conteúdo que foi testado
// (cargo test conteudo_academy).

export interface Caso { entrada: string; saida: string; oculto?: boolean }
export interface Exercicio {
  id: string; // id completo: modulo.assunto.exN
  local: string; // exN
  versao: number;
  dificuldade: "facil" | "medio" | "desafio";
  titulo: string;
  enunciado: string;
  comparador: "exato" | "contem";
  casos: Caso[];
  dicas: string[];
  solucaoComentario: string;
  inicial: string;
  solucao: string;
}
export interface NoFluxo { tipo: "inicio" | "acao" | "decisao" | "fim"; texto: string; sim?: string; nao?: string }
export interface ErroComum { titulo: string; codigo: string; porque: string; correcao: string }
export interface Topico {
  id: string; // modulo.assunto
  slug: string;
  modulo: string;
  versao: number;
  titulo: string;
  resumo: string;
  minutos: number;
  prereq: string[];
  teoria: string;
  analogiaJs: { texto: string; js: string; java: string };
  fluxograma: NoFluxo[];
  erros: ErroComum[];
  exemplo: string;
  exemploEntrada?: string;
  exercicios: Exercicio[];
}
export interface Modulo { id: string; titulo: string; resumo: string; topicos: Topico[] }

const arquivos = import.meta.glob("../../content/academy/**/*.{json,md,java}", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const ler = (rel: string) => {
  const v = arquivos[`../../content/academy/${rel}`];
  if (v === undefined) throw new Error(`Conteúdo ausente: ${rel}`);
  return v;
};

function carregar(): { versao: string; modulos: Modulo[] } {
  const man = JSON.parse(ler("manifest.json"));
  const modulos: Modulo[] = man.modules.map((m: { id: string; titulo: string; resumo: string; topicos: string[] }) => ({
    id: m.id,
    titulo: m.titulo,
    resumo: m.resumo,
    topicos: m.topicos.map((slug): Topico => {
      const base = `${m.id}/${slug}`;
      const j = JSON.parse(ler(`${base}/topico.json`));
      const id = `${m.id}.${slug}`;
      return {
        ...j,
        id,
        slug,
        modulo: m.id,
        teoria: ler(`${base}/teoria.md`),
        exemplo: ler(`${base}/exemplo.java`),
        exercicios: j.exercicios.map((e: Omit<Exercicio, "id" | "local" | "inicial" | "solucao"> & { id: string }) => ({
          ...e,
          id: `${id}.${e.id}`,
          local: e.id,
          inicial: ler(`${base}/${e.id}.inicial.java`),
          solucao: ler(`${base}/${e.id}.solucao.java`),
        })),
      };
    }),
  }));
  return { versao: man.contentVersion, modulos };
}

export const ACADEMY = carregar();
export const TOPICOS: Topico[] = ACADEMY.modulos.flatMap((m) => m.topicos);
export const topicoPorId = (id: string) => TOPICOS.find((t) => t.id === id) ?? null;
export const NOME_DIFICULDADE = { facil: "fácil", medio: "médio", desafio: "desafio" } as const;

const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
/** Busca em título, resumo, teoria, erros e exercícios; título pesa mais. */
export function buscar(q: string): Topico[] {
  const termos = semAcento(q).split(/\s+/).filter(Boolean);
  if (!termos.length) return TOPICOS;
  return TOPICOS.map((t) => {
    const titulo = semAcento(t.titulo + " " + t.resumo);
    const corpo = semAcento([t.teoria, ...t.erros.map((e) => e.titulo + " " + e.porque), ...t.exercicios.map((e) => e.titulo + " " + e.enunciado)].join(" "));
    let pontos = 0;
    for (const x of termos) {
      if (titulo.includes(x)) pontos += 3;
      else if (corpo.includes(x)) pontos += 1;
      else return { t, pontos: 0 };
    }
    return { t, pontos };
  }).filter((r) => r.pontos > 0).sort((a, b) => b.pontos - a.pontos).map((r) => r.t);
}

// ---------- Markdown simples (o conteúdo é nosso, mas tudo é escapado) ----------

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
function inline(s: string) {
  // código inline primeiro (o que está dentro dele não vira negrito)
  return s.split(/(`[^`]+`)/g).map((p) => (p.startsWith("`") && p.endsWith("`") && p.length > 1
    ? `<code>${esc(p.slice(1, -1))}</code>`
    : esc(p).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/(^|[\s(])_(.+?)_(?=[\s).,:;!?]|$)/g, "$1<i>$2</i>"))).join("");
}

/** Markdown → HTML: títulos, parágrafos, listas, tabelas, citações e blocos de código. */
export function markdown(md: string): string {
  const linhas = md.replace(/\r/g, "").split("\n");
  const out: string[] = [];
  let i = 0;
  while (i < linhas.length) {
    const l = linhas[i];
    if (!l.trim()) { i++; continue; }
    const cerca = l.match(/^```(\w*)/);
    if (cerca) {
      const bloco: string[] = [];
      i++;
      while (i < linhas.length && !linhas[i].startsWith("```")) bloco.push(linhas[i++]);
      i++;
      out.push(`<pre class="md-codigo" data-lang="${esc(cerca[1] || "texto")}"><code>${esc(bloco.join("\n"))}</code></pre>`);
      continue;
    }
    const h = l.match(/^(#{1,4})\s+(.*)/);
    if (h) { const n = Math.min(4, h[1].length + 1); out.push(`<h${n}>${inline(h[2])}</h${n}>`); i++; continue; }
    if (/^\|.*\|\s*$/.test(l)) {
      const rows: string[][] = [];
      while (i < linhas.length && /^\|.*\|\s*$/.test(linhas[i])) {
        const cel = linhas[i].trim().slice(1, -1).split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, "|")); // \| é uma barra dentro da célula
        if (!cel.every((c) => /^:?-{2,}:?$/.test(c))) rows.push(cel);
        i++;
      }
      const [cab, ...corpo] = rows;
      out.push(`<div class="md-tabela"><table><thead><tr>${cab.map((c) => `<th>${inline(c)}</th>`).join("")}</tr></thead><tbody>${corpo.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
      continue;
    }
    if (/^\s*([-*]|\d+\.)\s+/.test(l)) {
      const ordenada = /^\s*\d+\./.test(l);
      const itens: string[] = [];
      while (i < linhas.length && /^\s*([-*]|\d+\.)\s+/.test(linhas[i])) itens.push(linhas[i++].replace(/^\s*([-*]|\d+\.)\s+/, ""));
      const tag = ordenada ? "ol" : "ul";
      out.push(`<${tag}>${itens.map((x) => `<li>${inline(x)}</li>`).join("")}</${tag}>`);
      continue;
    }
    if (l.startsWith(">")) {
      const q: string[] = [];
      while (i < linhas.length && linhas[i].startsWith(">")) q.push(linhas[i++].replace(/^>\s?/, ""));
      out.push(`<blockquote>${inline(q.join(" "))}</blockquote>`);
      continue;
    }
    const par: string[] = [];
    while (i < linhas.length && linhas[i].trim() && !/^(```|#{1,4}\s|\||\s*([-*]|\d+\.)\s|>)/.test(linhas[i])) par.push(linhas[i++]);
    if (!par.length) { out.push(`<p>${inline(l)}</p>`); i++; continue; }
    out.push(`<p>${inline(par.join(" "))}</p>`);
  }
  return out.join("\n");
}
