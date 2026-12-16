// Ponte entre o editor (Monaco) e o Mentor com IA, sem dependência circular:
// o Editor registra a instância; o App registra o "explicar este erro" e liga o
// fantasma com IA conforme os ajustes.
import type * as monaco from "monaco-editor";
import { api } from "./api";

export const ponte = {
  editor: null as monaco.editor.IStandaloneCodeEditor | null,
  explicarErro: null as null | ((d: { arquivo: string; linha: number; mensagem: string }) => void),
  /** sugestão fantasma com IA: ligada em Ajustes e com o envio liberado */
  fantasmaIA: false,
  /** parou por cota, chave ou rede: volta quando os ajustes mudarem */
  fantasmaPausado: false,
};

/** Trecho do arquivo em volta de uma linha (1-based), com a linha inicial. */
export function trechoEmVolta(texto: string, linha: number, raio = 40): { linha: number; texto: string } {
  const ls = texto.split("\n");
  if (ls.length <= raio * 2 + 10) return { linha: 1, texto };
  const ini = Math.max(0, linha - 1 - raio);
  return { linha: ini + 1, texto: ls.slice(ini, linha - 1 + raio).join("\n") };
}

/** Insere no cursor do editor ativo (desfaz com Ctrl+Z). Só por clique do aluno. */
export function inserirNoEditor(codigo: string): boolean {
  const e = ponte.editor;
  const sel = e?.getSelection();
  if (!e || !sel || !e.getModel()) return false;
  e.pushUndoStop();
  e.executeEdits("mentor", [{ range: sel, text: codigo, forceMoveMarkers: true }]);
  e.pushUndoStop();
  e.focus();
  return true;
}

let emVoo = false;
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Fantasma com IA: só quando as regras offline não acharam nada, depois de
 *  900 ms parado, uma por vez, cancelada se o aluno digitar. */
export async function fantasmaComIA(model: monaco.editor.ITextModel, pos: monaco.Position, cancelado: () => boolean): Promise<string | null> {
  if (!ponte.fantasmaIA || ponte.fantasmaPausado || emVoo) return null;
  const linha = model.getLineContent(pos.lineNumber);
  if (linha.slice(pos.column - 1).trim()) return null; // só no fim da linha
  if (!linha.trim() && pos.lineNumber > 1 && !model.getLineContent(pos.lineNumber - 1).trim()) return null; // duas linhas vazias: sem palpite
  await espera(900);
  if (cancelado() || emVoo) return null;
  const tudo = model.getValue();
  const off = model.getOffsetAt(pos);
  emVoo = true;
  try {
    const t = await api.mentorCompletar(tudo.slice(0, off), tudo.slice(off));
    return cancelado() || !t.trim() ? null : t;
  } catch (e) {
    const c = (e as { codigo?: string }).codigo ?? "";
    if (/mentor_(cota|chave|rede|consentimento|gratis|modelo|limite_dia)/.test(c)) ponte.fantasmaPausado = true;
    return null;
  } finally {
    emVoo = false;
  }
}
