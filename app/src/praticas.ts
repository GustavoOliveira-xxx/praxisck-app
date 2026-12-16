// Desafios (content/desafios) e projetos guiados (content/projetos), empacotados
// pelo Vite como a Academy: offline e validados por cargo test conteudo_desafios
// e conteudo_projetos.
import type { Caso, NoFluxo } from "./academy";

/** O que o painel de prática precisa: serve para exercício, desafio e missão. */
export interface Pratica {
  id: string; // id estável usado no progresso (ex.: desafio.fizzbuzz, projeto.calculadora.m3)
  versao: number;
  titulo: string;
  enunciado: string;
  comparador: "exato" | "contem";
  casos: (Caso & { harness?: boolean })[];
  dicas: string[];
  solucaoComentario: string;
  inicial: string;
  solucao: string;
  /** classe de teste do pacote que chama os métodos do aluno */
  harness?: string | null;
}

export interface Desafio extends Pratica {
  slug: string;
  modulo: string;
  dificuldade: "facil" | "medio" | "desafio";
  competencias: string[];
  resumo: string;
  restricoes: string[];
}

export interface Missao extends Pratica {
  slug: string;
  numero: number;
  resumo: string;
  competencias: string[];
  introducao: string;
  fluxograma: NoFluxo[];
  checklist: string[];
}

export interface Projeto { id: string; versao: number; titulo: string; resumo: string; conclusao: string; missoes: Missao[] }

const arquivos = import.meta.glob("../../content/{desafios,projetos}/**/*.{json,md,java}", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const ler = (rel: string) => {
  const v = arquivos[`../../content/${rel}`];
  if (v === undefined) throw new Error(`Conteúdo ausente: ${rel}`);
  return v;
};

function carregarDesafios() {
  const man = JSON.parse(ler("desafios/manifest.json"));
  const lista: Desafio[] = man.desafios.map((slug: string) => {
    const j = JSON.parse(ler(`desafios/${slug}/desafio.json`));
    return {
      ...j,
      id: `desafio.${slug}`,
      slug,
      inicial: ler(`desafios/${slug}/inicial.java`),
      solucao: ler(`desafios/${slug}/solucao.java`),
      harness: j.harness ? ler(`desafios/${slug}/${j.harness}`) : null,
    };
  });
  return { versao: man.contentVersion as string, competencias: man.competencias as Record<string, string>, lista };
}

function carregarProjetos(): Projeto[] {
  const man = JSON.parse(ler("projetos/manifest.json"));
  return man.projetos.map((pid: string) => {
    const p = JSON.parse(ler(`projetos/${pid}/projeto.json`));
    return {
      ...p,
      missoes: p.missoes.map((mid: string, i: number): Missao => {
        const base = `projetos/${pid}/${mid}`;
        const j = JSON.parse(ler(`${base}/missao.json`));
        return {
          ...j,
          id: `projeto.${pid}.${mid}`,
          slug: mid,
          numero: i + 1,
          introducao: ler(`${base}/introducao.md`),
          inicial: ler(`${base}/inicial.java`),
          solucao: ler(`${base}/solucao.java`),
          harness: j.harness ? ler(`${base}/${j.harness}`) : null,
        };
      }),
    };
  });
}

export const DESAFIOS = carregarDesafios();
export const PROJETOS = carregarProjetos();
export const CALCULADORA = PROJETOS.find((p) => p.id === "calculadora")!;
