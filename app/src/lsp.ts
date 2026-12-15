// Cliente LSP mínimo para o Eclipse JDT Language Server ("análise avançada").
// O núcleo em Rust só sobe o processo e repassa as mensagens; aqui ficam o
// protocolo e a ponte com o Monaco: sugestões, assinatura, hover, erros ao
// vivo e correções rápidas. Quando ele está pronto, as sugestões por padrão
// (sugestoes.ts) ficam só com os atalhos e as dicas fantasma do J.J.

import { Channel, invoke } from "@tauri-apps/api/core";
import { monaco } from "./monaco";
import { api } from "./api";

export type EstadoLsp = "desligado" | "iniciando" | "carregando" | "pronto" | "erro";
export interface SituacaoLsp { instalado: boolean; versao: string; rodando: boolean; javaServidor: string | null }
type EventoLsp = { tipo: "mensagem"; json: string } | { tipo: "fim"; codigo: number | null };
type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export const apiLsp = {
  situacao: (jdkHome: string) => invoke<SituacaoLsp>("lsp_situacao", { jdkHome }),
  instalar: (progresso: (feito: number, total: number) => void) => {
    const canal = new Channel<[number, number]>(); canal.onmessage = ([a, b]) => progresso(a, b);
    return invoke<void>("lsp_instalar", { canal });
  },
  instalarArquivo: (caminho: string) => invoke<void>("lsp_instalar_arquivo", { caminho }),
  remover: () => invoke<void>("lsp_remover"),
};

// configurações mandadas ao servidor: nada de Maven/Gradle (não roda script
// do projeto nem baixa dependências); jars em lib/ e libs/ entram no classpath
const JAVA = {
  import: { maven: { enabled: false }, gradle: { enabled: false, wrapper: { enabled: false } }, exclusions: ["**/node_modules/**", "**/.git/**", "**/out/**", "**/bin/**", "**/build/**"] },
  project: { referencedLibraries: ["lib/**/*.jar", "libs/**/*.jar"] },
  configuration: { updateBuildConfiguration: "disabled" },
  autobuild: { enabled: true }, maxConcurrentBuilds: 1,
  completion: { enabled: true, postfix: { enabled: true }, importOrder: ["java", "javax", ""], favoriteStaticMembers: ["java.lang.Math.*"], guessMethodArguments: "insertParameterNames" },
  signatureHelp: { enabled: true, description: { enabled: true } },
  format: { enabled: false }, referencesCodeLens: { enabled: false }, implementationsCodeLens: { enabled: false },
  errors: { incompleteClasspath: { severity: "ignore" } },
  maven: { downloadSources: false }, eclipse: { downloadSources: false },
};

let estado: EstadoLsp = "desligado";
const ouvintes = new Set<(e: EstadoLsp) => void>();
const mudar = (e: EstadoLsp) => { estado = e; ouvintes.forEach((f) => f(e)); };
export const estadoLsp = () => estado;
export function aoMudarLsp(f: (e: EstadoLsp) => void) { ouvintes.add(f); f(estado); return () => { ouvintes.delete(f); }; }

let raiz = "";
let prefixo = ""; // caminho dos modelos do projeto: "/C:/Users/.../proj/"
let geracao = 0;
let seq = 1;
const pendentes = new Map<number, { ok: (v: unknown) => void; falha: (e: unknown) => void }>();
const versoes = new Map<string, number>();
const diagsLsp = new Map<string, Json[]>();
let ligacoes: monaco.IDisposable[] = [];
let arquivosConhecidos = new Set<string>();

// ---------- caminhos ----------
const normal = (p: string) => p.replace(/^\/([A-Za-z]):/, (_, d) => `/${d.toLowerCase()}:`);
const caminhoDaRaiz = (r: string) => "/" + r.replace(/\\/g, "/").replace(/^\/+/, "").replace(/\/+$/, "");
const paraArquivo = (path: string) => "file://" + path.split("/").map((s) => encodeURIComponent(s).replace(/%3A/gi, ":")).join("/");
const deArquivo = (uri: string) => normal(decodeURIComponent(uri.replace(/^file:\/\//, "")));
const doProjeto = (m: monaco.editor.ITextModel) => m.uri.scheme === "praxis" && !!prefixo && normal(m.uri.path).startsWith(normal(prefixo)) && m.uri.path.endsWith(".java");
const uriDe = (m: monaco.editor.ITextModel) => paraArquivo(m.uri.path);
function modeloDe(uri: string) {
  const alvo = deArquivo(uri);
  return monaco.editor.getModels().find((m) => m.uri.scheme === "praxis" && normal(m.uri.path) === alvo) ?? null;
}
/** O LSP cuida deste modelo agora? (sugestoes.ts usa para não duplicar) */
export const lspCobre = (m: monaco.editor.ITextModel) => estado === "pronto" && doProjeto(m);

// ---------- transporte ----------
let fila: Promise<unknown> = Promise.resolve();
function mandar(msg: Json) {
  const r = raiz; const json = JSON.stringify({ jsonrpc: "2.0", ...msg });
  // em ordem: a sugestão não pode chegar antes da última alteração do texto
  fila = fila.then(() => invoke("lsp_enviar", { raiz: r, json })).catch(() => {});
  return fila;
}
const notificar = (method: string, params: unknown) => mandar({ method, params });
function pedir<T = any>(method: string, params: unknown, token?: monaco.CancellationToken): Promise<T> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const id = seq++;
  const p = new Promise<T>((ok, falha) => pendentes.set(id, { ok: ok as (v: unknown) => void, falha }));
  token?.onCancellationRequested(() => { if (pendentes.has(id)) { notificar("$/cancelRequest", { id }); pendentes.get(id)!.falha("cancelado"); pendentes.delete(id); } });
  mandar({ id, method, params });
  return p;
}

function receber(json: string, g: number) {
  if (g !== geracao) return;
  let m: Json; try { m = JSON.parse(json); } catch { return; }
  if (m.id !== undefined && m.method === undefined) {
    const p = pendentes.get(m.id); if (!p) return; pendentes.delete(m.id);
    m.error ? p.falha(m.error) : p.ok(m.result);
    return;
  }
  if (m.id !== undefined && m.method) { responderPedido(m); return; }
  switch (m.method) {
    case "language/status":
      if (m.params?.type === "ServiceReady" || m.params?.type === "Started") pronto();
      else if (m.params?.type === "Error") mudar("erro");
      break;
    case "textDocument/publishDiagnostics": diagnosticos(m.params.uri, m.params.diagnostics || []); break;
  }
}

function responderPedido(m: Json) {
  let result: unknown = null;
  if (m.method === "workspace/configuration") result = (m.params?.items || []).map((i: Json) => (!i.section ? { java: JAVA } : i.section === "java" ? JAVA : i.section.startsWith("java.") ? i.section.slice(5).split(".").reduce((o: Json | undefined, k: string) => o?.[k], JAVA) ?? null : null));
  else if (m.method === "workspace/applyEdit") result = { applied: aplicarEdicao(m.params?.edit) };
  mandar({ id: m.id, result });
}

function pronto() {
  if (estado === "pronto") return;
  mudar("pronto");
  // os erros do javac continuam no painel Problemas; no editor valem os do LSP
  for (const m of monaco.editor.getModels()) if (doProjeto(m)) monaco.editor.setModelMarkers(m, "javac", []);
}

// ---------- ciclo de vida ----------
export async function iniciarLsp(novaRaiz: string, jdkHome: string) {
  if (raiz === novaRaiz && (estado === "iniciando" || estado === "carregando" || estado === "pronto")) return;
  pararLsp();
  const g = ++geracao;
  raiz = novaRaiz; prefixo = caminhoDaRaiz(novaRaiz) + "/";
  mudar("iniciando");
  const canal = new Channel<EventoLsp>();
  canal.onmessage = (ev) => {
    if (ev.tipo === "mensagem") receber(ev.json, g);
    else if (g === geracao) { limpar(); mudar("erro"); }
  };
  try {
    const pid = await invoke<number>("lsp_iniciar", { raiz: novaRaiz, jdkHome, canal });
    if (g !== geracao) return;
    mudar("carregando");
    const raizUri = paraArquivo(caminhoDaRaiz(novaRaiz));
    await pedir("initialize", {
      processId: pid, rootUri: raizUri, rootPath: novaRaiz, workspaceFolders: [{ uri: raizUri, name: novaRaiz.split(/[\\/]/).pop() }],
      capabilities: {
        workspace: { applyEdit: true, configuration: true, workspaceEdit: { documentChanges: true }, didChangeWatchedFiles: { dynamicRegistration: false } },
        textDocument: {
          synchronization: { didSave: true },
          completion: { contextSupport: true, completionItem: { snippetSupport: true, documentationFormat: ["markdown", "plaintext"], labelDetailsSupport: true, deprecatedSupport: true, resolveSupport: { properties: ["documentation", "detail", "additionalTextEdits"] } } },
          hover: { contentFormat: ["markdown", "plaintext"] },
          signatureHelp: { signatureInformation: { documentationFormat: ["markdown", "plaintext"], parameterInformation: { labelOffsetSupport: true }, activeParameterSupport: true } },
          codeAction: { codeActionLiteralSupport: { codeActionKind: { valueSet: ["quickfix", "source"] } }, resolveSupport: { properties: ["edit"] }, dataSupport: true },
          publishDiagnostics: { relatedInformation: false },
        },
      },
      initializationOptions: { settings: { java: JAVA }, extendedClientCapabilities: { progressReportProvider: false } },
    });
    if (g !== geracao) return;
    notificar("initialized", {});
    notificar("workspace/didChangeConfiguration", { settings: { java: JAVA } });
    for (const m of monaco.editor.getModels()) abrir(m);
    ligacoes.push(monaco.editor.onDidCreateModel(abrir), monaco.editor.onWillDisposeModel(fechar));
    setTimeout(() => { if (g === geracao && estado === "carregando") pronto(); }, 60000);
  } catch {
    if (g === geracao) { limpar(); mudar("erro"); }
  }
}

function limpar() {
  ligacoes.forEach((d) => d.dispose()); ligacoes = [];
  pendentes.forEach((p) => p.falha("parado")); pendentes.clear();
  for (const m of monaco.editor.getModels()) monaco.editor.setModelMarkers(m, "jdtls", []);
  versoes.clear(); diagsLsp.clear(); arquivosConhecidos = new Set();
}

export function pararLsp() {
  geracao++;
  if (raiz) invoke("lsp_parar").catch(() => {});
  limpar(); raiz = ""; prefixo = "";
  if (estado !== "desligado") mudar("desligado");
}

function abrir(m: monaco.editor.ITextModel) {
  if (!doProjeto(m) || versoes.has(m.uri.toString())) return;
  versoes.set(m.uri.toString(), 1);
  notificar("textDocument/didOpen", { textDocument: { uri: uriDe(m), languageId: "java", version: 1, text: m.getValue() } });
  const d = m.onDidChangeContent(() => {
    const v = (versoes.get(m.uri.toString()) ?? 1) + 1; versoes.set(m.uri.toString(), v);
    notificar("textDocument/didChange", { textDocument: { uri: uriDe(m), version: v }, contentChanges: [{ text: m.getValue() }] });
  });
  ligacoes.push(d);
}
function fechar(m: monaco.editor.ITextModel) {
  if (!versoes.delete(m.uri.toString())) return;
  notificar("textDocument/didClose", { textDocument: { uri: uriDe(m) } });
}

/** Depois de salvar no disco. */
export function lspSalvou(rel: string) {
  if (!prefixo || estado === "desligado") return;
  const uri = paraArquivo(prefixo + rel);
  const m = modeloDe(uri);
  if (m && versoes.has(m.uri.toString())) notificar("textDocument/didSave", { textDocument: { uri } });
  else notificar("workspace/didChangeWatchedFiles", { changes: [{ uri, type: 2 }] });
}
/** A árvore do projeto mudou: avisa arquivos .java criados e apagados. */
export function lspArquivos(rels: string[]) {
  const agora = new Set(rels.filter((r) => r.endsWith(".java")));
  if (prefixo && estado !== "desligado" && arquivosConhecidos.size) {
    const changes: Json[] = [];
    for (const r of agora) if (!arquivosConhecidos.has(r)) changes.push({ uri: paraArquivo(prefixo + r), type: 1 });
    for (const r of arquivosConhecidos) if (!agora.has(r)) changes.push({ uri: paraArquivo(prefixo + r), type: 3 });
    if (changes.length) notificar("workspace/didChangeWatchedFiles", { changes });
  }
  arquivosConhecidos = agora;
}

// ---------- erros ao vivo, com a voz do J.J ----------
const TRADUCOES: [RegExp, (...m: string[]) => string][] = [
  [/^Syntax error, insert "(.+?)" to complete/, (_, t) => `Falta ${t === ";" ? "um ;" : `"${t}"`} aqui.`],
  [/^Syntax error on token "(.+?)", delete this token/, (_, t) => `Sobrou "${t}" aqui: apague.`],
  [/^Syntax error on token "(.+?)", (.+?) expected/, (_, t, e) => `Depois de "${t}" o Java esperava ${e}.`],
  [/^Syntax error/, () => "Erro de digitação no código (sintaxe). Confira parênteses, chaves e ponto e vírgula."],
  [/^(\w+) cannot be resolved to a variable/, (_, n) => `Não existe variável "${n}" aqui. Confira o nome (maiúsculas contam) ou declare antes de usar.`],
  [/^(\w+) cannot be resolved to a type/, (_, n) => `O Java não conhece o tipo "${n}". Falta um import ou o nome está diferente (Ctrl+. sugere a correção).`],
  [/^(\w+) cannot be resolved/, (_, n) => `"${n}" não existe neste ponto do código.`],
  [/^The method (\w+)\((.*?)\) is undefined for the type (\w+)/, (_, m, a, t) => `${t} não tem um método ${m}(${a}). Veja os métodos que existem digitando o ponto de novo.`],
  [/^The method (\w+)\((.*?)\) in the type (\S+) is not applicable for the arguments \((.*?)\)/, (_, m, p, _t, a) => `${m} espera (${p}), mas recebeu (${a}).`],
  [/^Type mismatch: cannot convert from (.+?) to (.+)$/, (_, a, b) => `Tipos diferentes: você está colocando ${a} onde se espera ${b}.`],
  [/^The local variable (\w+) may not have been initialized/, (_, n) => `"${n}" pode estar sem valor aqui. Dê um valor inicial na declaração.`],
  [/^Duplicate local variable (\w+)/, (_, n) => `Já existe uma variável "${n}" neste bloco. Use outro nome.`],
  [/^This method must return a result of type (.+)$/, (_, t) => `Esse método promete devolver ${t}, mas falta um return em algum caminho.`],
  [/^Unreachable code/, () => "Esse código nunca roda: vem depois de um return, break ou throw."],
  [/^Unhandled exception type (\w+)/, (_, t) => `${t} precisa ser tratada: envolva em try/catch ou declare throws (Ctrl+. faz isso).`],
  [/^String literal is not properly closed/, () => "Faltou fechar as aspas da String."],
  [/^Cannot make a static reference to the non-static (?:method|field) (\w+)/, (_, n) => `"${n}" pertence a um objeto, e você está no main (static). Crie um objeto ou marque como static.`],
  [/^The value of the local variable (\w+) is not used/, (_, n) => `"${n}" foi criada mas nunca usada.`],
  [/^The import (.+) is never used/, (_, n) => `O import ${n} não é usado.`],
  [/^Resource leak: '(\w+)' is never closed/, (_, n) => `"${n}" nunca é fechado. Em exercícios tudo bem; em sistemas reais chame ${n}.close() no fim.`],
  [/^The public type (\w+) must be defined in its own file/, (_, n) => `A classe pública ${n} precisa ficar no arquivo ${n}.java.`],
  [/^Void methods cannot return a value/, () => "Método void não devolve valor: tire o valor do return ou mude o tipo de retorno."],
  [/^The operator (.+?) is undefined for the argument type\(s\) (.+)$/, (_, o, t) => `O operador ${o} não funciona com ${t}.`],
];
export function explicarLsp(msg: string): string | null {
  for (const [re, f] of TRADUCOES) { const m = re.exec(msg); if (m) return f(...m); }
  return null;
}

function diagnosticos(uri: string, ds: Json[]) {
  diagsLsp.set(deArquivo(uri), ds);
  const m = modeloDe(uri); if (!m) return;
  monaco.editor.setModelMarkers(m, "jdtls", ds.filter((d) => d.severity !== 4).map((d) => {
    const pt = explicarLsp(d.message);
    return {
      severity: d.severity === 1 ? monaco.MarkerSeverity.Error : d.severity === 2 ? monaco.MarkerSeverity.Warning : monaco.MarkerSeverity.Info,
      message: pt ? `J.J: ${pt}\n\n${d.message}` : d.message, source: "Java",
      startLineNumber: d.range.start.line + 1, startColumn: d.range.start.character + 1,
      endLineNumber: d.range.end.line + 1, endColumn: Math.max(d.range.end.character + 1, d.range.start.character + 2),
    };
  }));
}

// ---------- conversões ----------
const K = monaco.languages.CompletionItemKind;
const TIPOS = [K.Text, K.Text, K.Method, K.Function, K.Constructor, K.Field, K.Variable, K.Class, K.Interface, K.Module, K.Property, K.Unit, K.Value, K.Enum, K.Keyword, K.Snippet, K.Color, K.File, K.Reference, K.Folder, K.EnumMember, K.Constant, K.Struct, K.Event, K.Operator, K.TypeParameter];
const faixa = (r: Json) => new monaco.Range(r.start.line + 1, r.start.character + 1, r.end.line + 1, r.end.character + 1);
const posLsp = (p: monaco.Position) => ({ line: p.lineNumber - 1, character: p.column - 1 });
const doc = (d: unknown): string | monaco.IMarkdownString | undefined => (!d ? undefined : typeof d === "string" ? d : { value: (d as Json).value });
const editTexto = (e: Json): monaco.languages.TextEdit => ({ range: faixa(e.range), text: e.newText });

function aplicarEdicao(we: Json | undefined): boolean {
  const ed = paraEdicaoMonaco(we); if (!ed) return false;
  const porModelo = new Map<monaco.editor.ITextModel, monaco.editor.IIdentifiedSingleEditOperation[]>();
  for (const e of ed.edits as monaco.languages.IWorkspaceTextEdit[]) {
    const m = monaco.editor.getModel(e.resource); if (!m) continue;
    porModelo.set(m, [...(porModelo.get(m) || []), { range: e.textEdit.range, text: e.textEdit.text, forceMoveMarkers: true }]);
  }
  porModelo.forEach((ops, m) => m.pushEditOperations([], ops, () => null));
  return porModelo.size > 0;
}
function porArquivo(we: Json | undefined): [string, Json[]][] {
  if (!we) return [];
  const r: [string, Json[]][] = Object.entries((we.changes || {}) as Record<string, Json[]>);
  for (const dc of (we.documentChanges || []) as Json[]) if (dc.textDocument && dc.edits) r.push([dc.textDocument.uri, dc.edits]);
  return r;
}
/** Só as partes em arquivos abertos; as demais ficam para editarNoDisco. */
function paraEdicaoMonaco(we: Json | undefined): monaco.languages.WorkspaceEdit | undefined {
  if (!we) return undefined;
  const edits: monaco.languages.IWorkspaceTextEdit[] = [];
  for (const [uri, es] of porArquivo(we)) { const m = modeloDe(uri); if (m) for (const e of es) edits.push({ resource: m.uri, textEdit: editTexto(e), versionId: undefined }); }
  return { edits };
}
const foraDoEditor = (we: Json | undefined) => porArquivo(we).filter(([uri]) => !modeloDe(uri) && normal(deArquivo(uri)).startsWith(normal(prefixo)));

/** Aplica no disco as edições em arquivos do projeto que não estão abertos
 *  (ex.: "criar método getNome() em Item" com só o Main aberto). */
async function editarNoDisco(partes: [string, Json[]][]) {
  const r = raiz; const pre = prefixo;
  for (const [uri, es] of partes) {
    const rel = deArquivo(uri).slice(normal(pre).length);
    try {
      const c = await api.ler(r, rel);
      const linhas = c.texto.split("\n");
      const off = (p: Json) => linhas.slice(0, p.line).reduce((n, l) => n + l.length + 1, 0) + p.character;
      let t = c.texto;
      for (const e of [...es].sort((a, b) => off(b.range.start) - off(a.range.start))) t = t.slice(0, off(e.range.start)) + e.newText + t.slice(off(e.range.end));
      await api.escrever(r, rel, t, c.mtime);
      notificar("workspace/didChangeWatchedFiles", { changes: [{ uri, type: 2 }] });
      ouvintesDisco.forEach((f) => f(rel));
    } catch { /* arquivo mudou no meio: o usuário refaz a correção */ }
  }
}
const ouvintesDisco = new Set<(rel: string) => void>();
/** Avisa quando uma correção do J.J alterou um arquivo fechado. */
export function aoEditarNoDisco(f: (rel: string) => void) { ouvintesDisco.add(f); return () => { ouvintesDisco.delete(f); }; }
const CMD_DISCO = "praxis.lspEditarDisco";
const CMD_RESOLVIDA = "praxis.lspEditarDiscoResolvida";
let chaves = 0;
const chavesDe = new WeakMap<object, number>();
const resolvidas = new Map<number, Json | undefined>();
const comDisco = (acao: monaco.languages.CodeAction, we: Json | undefined): monaco.languages.CodeAction => {
  const fora = foraDoEditor(we);
  return fora.length ? { ...acao, command: { id: CMD_DISCO, title: acao.title, arguments: [fora] } } : acao;
};
const TITULOS: [RegExp, string][] = [
  [/^Import '(.+)' \((.+)\)$/, "Importar $1 ($2)"], [/^Add throws declaration/, "Adicionar throws"], [/^Surround with try\/catch/, "Envolver em try/catch"],
  [/^Create local variable '(.+)'/, "Criar variável local '$1'"], [/^Create field '(.+)'/, "Criar campo '$1'"], [/^Create method '(.+)'/, "Criar método '$1'"],
  [/^Create class '(.+)'/, "Criar classe '$1'"], [/^Change to '(.+)'/, "Trocar para '$1'"], [/^Add return statement/, "Adicionar return"],
  [/^Initialize variable/, "Inicializar a variável"], [/^Remove '(.+)'/, "Remover '$1'"], [/^Add cast to '(.+)'/, "Converter para '$1'"],
  [/^Organize imports/, "Organizar imports"], [/^Insert missing quote/, "Fechar as aspas"],
];
const tituloPt = (t: string) => { for (const [re, s] of TITULOS) if (re.test(t)) return t.replace(re, s); return t; };

// ---------- provedores no Monaco ----------
let registrado = false;
export function registrarLsp() {
  if (registrado) return; registrado = true;
  const L = monaco.languages;
  const originais = new WeakMap<object, Json>();
  monaco.editor.registerCommand(CMD_DISCO, (_a, partes: [string, Json[]][]) => { editarNoDisco(partes); });
  monaco.editor.registerCommand(CMD_RESOLVIDA, (_a, chave: number) => {
    const we = resolvidas.get(chave); resolvidas.clear();
    const fora = foraDoEditor(we); if (fora.length) editarNoDisco(fora);
  });

  L.registerCompletionItemProvider("java", {
    triggerCharacters: [".", "@", "#"],
    async provideCompletionItems(model, pos, ctx, token) {
      if (!lspCobre(model)) return { suggestions: [] };
      const r = await pedir("textDocument/completion", { textDocument: { uri: uriDe(model) }, position: posLsp(pos), context: { triggerKind: ctx.triggerKind + 1, triggerCharacter: ctx.triggerCharacter } }, token).catch(() => null);
      if (!r) return { suggestions: [] };
      const itens: Json[] = Array.isArray(r) ? r : r.items || [];
      const palavra = model.getWordUntilPosition(pos);
      const depoisDoPonto = /\.\w*$/.test(model.getLineContent(pos.lineNumber).slice(0, pos.column - 1));
      const padrao = new monaco.Range(pos.lineNumber, palavra.startColumn, pos.lineNumber, pos.column);
      const suggestions = itens.slice(0, 300).map((i, n) => {
        const te = i.textEdit;
        const s: monaco.languages.CompletionItem = {
          label: i.labelDetails ? { label: i.label, detail: i.labelDetails.detail, description: i.labelDetails.description } : i.label,
          kind: depoisDoPonto && i.kind === 15 ? K.Text : TIPOS[i.kind] ?? K.Text, detail: i.detail, documentation: doc(i.documentation),
          insertText: te?.newText ?? i.insertText ?? i.label,
          insertTextRules: i.insertTextFormat === 2 ? L.CompletionItemInsertTextRule.InsertAsSnippet : undefined,
          range: te?.range ? faixa(te.range) : te?.insert ? faixa(te.insert) : padrao,
          // depois do ponto, métodos e campos vêm antes dos modelos (cast, nnull, sysout...)
          sortText: (depoisDoPonto && i.kind === 15 ? "~" : "") + (i.sortText ?? String(n).padStart(4, "0")), filterText: i.filterText, preselect: depoisDoPonto && i.kind === 15 ? false : i.preselect,
          tags: i.deprecated || i.tags?.includes(1) ? [L.CompletionItemTag.Deprecated] : undefined,
          additionalTextEdits: i.additionalTextEdits?.map(editTexto),
          commitCharacters: i.commitCharacters,
        };
        originais.set(s, i);
        return s;
      });
      return { suggestions, incomplete: !Array.isArray(r) && !!r.isIncomplete };
    },
    async resolveCompletionItem(item, token) {
      const o = originais.get(item); if (!o) return item;
      const r: Json | null = await pedir("completionItem/resolve", o, token).catch(() => null);
      if (!r) return item;
      return { ...item, detail: r.detail ?? item.detail, documentation: doc(r.documentation) ?? item.documentation, additionalTextEdits: r.additionalTextEdits?.map(editTexto) ?? item.additionalTextEdits };
    },
  });

  L.registerHoverProvider("java", {
    async provideHover(model, pos, token) {
      if (!lspCobre(model)) return null;
      const r: Json | null = await pedir("textDocument/hover", { textDocument: { uri: uriDe(model) }, position: posLsp(pos) }, token).catch(() => null);
      if (!r?.contents) return null;
      const partes = (Array.isArray(r.contents) ? r.contents : [r.contents]).map((c: Json | string) =>
        typeof c === "string" ? { value: c } : c.language ? { value: "```" + c.language + "\n" + c.value + "\n```" } : { value: c.value }).filter((c: { value: string }) => c.value.trim());
      return partes.length ? { contents: partes, range: r.range ? faixa(r.range) : undefined } : null;
    },
  });

  L.registerSignatureHelpProvider("java", {
    signatureHelpTriggerCharacters: ["(", ","],
    signatureHelpRetriggerCharacters: [","],
    async provideSignatureHelp(model, pos, token) {
      if (!lspCobre(model)) return null;
      const r: Json | null = await pedir("textDocument/signatureHelp", { textDocument: { uri: uriDe(model) }, position: posLsp(pos) }, token).catch(() => null);
      if (!r?.signatures?.length) return null;
      return {
        value: {
          signatures: r.signatures.map((s: Json) => ({ label: s.label, documentation: doc(s.documentation), parameters: (s.parameters || []).map((p: Json) => ({ label: p.label, documentation: doc(p.documentation) })), activeParameter: s.activeParameter })),
          activeSignature: r.activeSignature ?? 0, activeParameter: r.activeParameter ?? 0,
        },
        dispose() {},
      };
    },
  });

  const acoesOriginais = new WeakMap<object, Json>();
  L.registerCodeActionProvider("java", {
    async provideCodeActions(model, range, ctx, token) {
      const vazio = { actions: [], dispose() {} };
      if (!lspCobre(model)) return vazio;
      const todos = diagsLsp.get(deArquivo(uriDe(model))) || [];
      const diagnostics = todos.filter((d) => d.range.start.line + 1 <= range.endLineNumber && d.range.end.line + 1 >= range.startLineNumber);
      const r: Json[] | null = await pedir("textDocument/codeAction", { textDocument: { uri: uriDe(model) }, range: { start: posLsp(range.getStartPosition()), end: posLsp(range.getEndPosition()) }, context: { diagnostics, only: ["quickfix"] } }, token).catch(() => null);
      if (!r) return vazio;
      const marcadores = ctx.markers.filter((mk) => mk.source === "Java");
      const actions: monaco.languages.CodeAction[] = [];
      for (const a of r.slice(0, 20)) {
        const cmdEdit = a.command === "java.apply.workspaceEdit" ? a.arguments?.[0] : a.command?.command === "java.apply.workspaceEdit" ? a.command.arguments?.[0] : undefined;
        if (typeof a.command === "string" && !cmdEdit) continue; // comandos que só o VS Code entende
        const acao: monaco.languages.CodeAction = comDisco({ title: tituloPt(a.title), kind: a.kind || "quickfix", isPreferred: a.isPreferred, diagnostics: marcadores, edit: paraEdicaoMonaco(a.edit ?? cmdEdit) }, a.edit ?? cmdEdit);
        if (!acao.edit && !a.data) continue;
        // o Monaco só aproveita o "edit" do resolve: o comando para arquivos fechados vai já aqui
        if (!acao.edit && a.data) { const chave = ++chaves; acao.command = { id: CMD_RESOLVIDA, title: acao.title, arguments: [chave] }; chavesDe.set(acao, chave); }
        acoesOriginais.set(acao, a);
        actions.push(acao);
      }
      return { actions, dispose() {} };
    },
    async resolveCodeAction(acao, token) {
      const o = acoesOriginais.get(acao); if (!o || acao.edit) return acao;
      const r: Json | null = await pedir("codeAction/resolve", o, token).catch(() => null);
      const chave = chavesDe.get(acao); if (chave) resolvidas.set(chave, r?.edit);
      return { ...acao, edit: paraEdicaoMonaco(r?.edit) };
    },
  });
}

export const _internoLsp = { paraArquivo, deArquivo, caminhoDaRaiz, explicarLsp, tituloPt };
