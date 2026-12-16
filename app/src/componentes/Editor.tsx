import { ponte } from "../ponte";
import { useEffect, useRef } from "react";
import { monaco, linguagemDe } from "../monaco";
import { Icone } from "./base";
import { registrarAcoes, registrarSugestoes } from "../sugestoes";
import { aplicarDicas } from "../dicas";
import { lspCobre, registrarLsp } from "../lsp";

export interface Aba { rel: string; texto: string; salvo: string; mtime: number | null }
export interface Diagnostico { arquivo: string; linha: number; coluna?: number | null; gravidade: "erro" | "aviso"; mensagem: string; explicacao: string | null }

interface Props {
  raiz: string;
  abas: Aba[];
  ativa: string | null;
  diagnosticos: Diagnostico[];
  fonte: number;
  rodando: boolean;
  aoAtivar: (rel: string) => void;
  aoFecharAba: (rel: string) => void;
  aoMudar: (rel: string, texto: string) => void;
  aoCursor: (l: number, c: number) => void;
  aoExecutar: () => void;
  aoCancelar: () => void;
  irPara: { rel: string; linha: number; n: number } | null;
  cabeca?: string | null;
}

const uri = (raiz: string, rel: string) => monaco.Uri.from({ scheme: "praxis", path: `/${raiz.replace(/\\/g, "/").replace(/^\/+/, "")}/${rel}` });

export function Editor(p: Props) {
  const host = useRef<HTMLDivElement>(null);
  const ed = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const cb = useRef(p);
  cb.current = p;

  useEffect(() => {
    const e = monaco.editor.create(host.current!, {
      theme: "praxis", automaticLayout: true, fontFamily: "JetBrains Mono, Consolas, monospace", fontSize: p.fonte, fontLigatures: true,
      minimap: { enabled: true, scale: 1, renderCharacters: false }, smoothScrolling: true, cursorBlinking: "smooth", cursorSmoothCaretAnimation: "on",
      padding: { top: 14 }, scrollBeyondLastLine: false, renderLineHighlight: "all", bracketPairColorization: { enabled: true }, tabSize: 4, wordBasedSuggestions: "currentDocument",
      "semanticHighlighting.enabled": false, guides: { indentation: true, bracketPairs: true },
      inlineSuggest: { enabled: true, mode: "subwordSmart" }, quickSuggestions: { other: true, comments: false, strings: false }, suggestOnTriggerCharacters: true,
      suggest: { showWords: false, preview: true, selectionMode: "always", localityBonus: true }, parameterHints: { enabled: true }, lightbulb: { enabled: "on" },
      snippetSuggestions: "inline", quickSuggestionsDelay: 0, tabCompletion: "on", acceptSuggestionOnEnter: "on",
    } as monaco.editor.IStandaloneEditorConstructionOptions);
    registrarSugestoes();
    registrarLsp();
    registrarAcoes(e);
    let tDicas = 0;
    const dicas = () => { clearTimeout(tDicas); tDicas = window.setTimeout(() => { const m = e.getModel(); if (m) aplicarDicas(m); }, 350); };
    e.onDidChangeModel(dicas);
    e.onDidChangeModelContent(() => {
      dicas();
      const m = e.getModel(); if (!m) return;
      const rel = (m as unknown as { praxisRel?: string }).praxisRel; if (rel) cb.current.aoMudar(rel, m.getValue());
    });
    e.onDidChangeCursorPosition((ev) => cb.current.aoCursor(ev.position.lineNumber, ev.position.column));
    e.addCommand(monaco.KeyCode.F5, () => cb.current.aoExecutar());
    e.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => cb.current.aoExecutar());
    ed.current = e;
    ponte.editor = e;
    return () => { e.dispose(); };
  }, []);

  useEffect(() => { ed.current?.updateOptions({ fontSize: p.fonte }); }, [p.fonte]);

  // modelos: um por aba, criados sob demanda; descartados ao fechar
  useEffect(() => {
    const vivos = new Set(p.abas.map((a) => uri(p.raiz, a.rel).toString()));
    for (const m of monaco.editor.getModels()) if (m.uri.scheme === "praxis" && !vivos.has(m.uri.toString())) m.dispose();
    for (const a of p.abas) {
      const u = uri(p.raiz, a.rel);
      let m = monaco.editor.getModel(u);
      if (!m) { m = monaco.editor.createModel(a.texto, linguagemDe(a.rel), u); (m as unknown as { praxisRel: string }).praxisRel = a.rel; }
      else if (m.getValue() !== a.texto && ed.current?.getModel() !== m) m.setValue(a.texto);
    }
    const alvo = p.ativa ? monaco.editor.getModel(uri(p.raiz, p.ativa)) : null;
    if (ed.current && ed.current.getModel() !== alvo) { ed.current.setModel(alvo); ed.current.focus(); }
  }, [p.abas, p.ativa, p.raiz]);

  // texto recarregado de fora (conflito resolvido) entra no modelo ativo
  useEffect(() => {
    const a = p.abas.find((x) => x.rel === p.ativa); const m = ed.current?.getModel();
    if (a && m && m.getValue() !== a.texto) m.pushEditOperations([], [{ range: m.getFullModelRange(), text: a.texto }], () => null);
  }, [p.abas, p.ativa]);

  // marcadores do javac
  useEffect(() => {
    for (const a of p.abas) {
      const m = monaco.editor.getModel(uri(p.raiz, a.rel)); if (!m) continue;
      // com a análise avançada, os erros do editor vêm dela (ao vivo, sem salvar)
      if (lspCobre(m)) { monaco.editor.setModelMarkers(m, "javac", []); continue; }
      const ds = p.diagnosticos.filter((d) => d.arquivo === a.rel || d.arquivo.endsWith("/" + a.rel));
      monaco.editor.setModelMarkers(m, "javac", ds.map((d) => {
        const linha = Math.min(d.linha, m.getLineCount());
        const fimLinha = m.getLineMaxColumn(linha);
        let ini = 1, fim = fimLinha;
        if (d.coluna) {
          ini = Math.min(d.coluna, fimLinha);
          const w = m.getWordAtPosition({ lineNumber: linha, column: ini });
          fim = w && w.startColumn === ini ? w.endColumn : Math.min(ini + 1, fimLinha);
          if (fim <= ini) { ini = Math.max(1, ini - 1); fim = ini + 1; }
        }
        return {
          severity: d.gravidade === "erro" ? monaco.MarkerSeverity.Error : monaco.MarkerSeverity.Warning,
          message: d.explicacao ? `${d.mensagem}\n\nJ.J: ${d.explicacao}` : d.mensagem,
          startLineNumber: linha, endLineNumber: linha, startColumn: ini, endColumn: fim, source: "javac",
        };
      }));
    }
  }, [p.diagnosticos, p.abas, p.raiz]);

  useEffect(() => {
    if (!p.irPara || !ed.current) return;
    const e = ed.current; e.setPosition({ lineNumber: p.irPara.linha, column: 1 }); e.revealLineInCenter(p.irPara.linha); e.setScrollLeft(0); e.focus();
  }, [p.irPara]);

  const nome = (rel: string) => rel.split("/").pop();
  return (
    <>
      <div className="abas" role="tablist">
        {p.abas.map((a) => (
          <div key={a.rel} role="tab" aria-selected={a.rel === p.ativa} className={`aba ${a.rel === p.ativa ? "aba--ativa" : ""}`} onClick={() => p.aoAtivar(a.rel)}
            onAuxClick={(e) => e.button === 1 && p.aoFecharAba(a.rel)} title={a.rel}>
            <i className={`ic-arq ${a.rel.endsWith(".java") ? "ic-java" : a.rel.endsWith(".md") ? "ic-md" : "ic-txt"}`} />
            {nome(a.rel)}
            {a.texto !== a.salvo ? <b className="pt-mod" title="Não salvo" /> : null}
            <button className="aba__fechar" aria-label={`Fechar ${nome(a.rel)}`} onClick={(e) => { e.stopPropagation(); p.aoFecharAba(a.rel); }}>×</button>
          </div>
        ))}
        <span className="abas__espaco" />
        {p.rodando
          ? <button className="exec exec--parar" onClick={p.aoCancelar}><Icone nome="parar" /> Parar</button>
          : <button className="exec" onClick={p.aoExecutar} title="Executar (F5 ou Ctrl+Enter)"><Icone nome="play" /> Executar</button>}
      </div>
      <div className="editor-monaco">
        <div ref={host} className="editor-monaco__host" />
        {!p.ativa && (
          <div className="editor-vazio">
            {p.cabeca && <img className="editor-vazio__jj" src={p.cabeca} alt="" />}
            <p>Abra um arquivo no explorador ou crie um novo.</p>
            <p><kbd>F5</kbd> executa · <kbd>Ctrl S</kbd> salva · <kbd>Ctrl P</kbd> busca arquivo</p>
          </div>
        )}
      </div>
    </>
  );
}
