// Sugestões do editor (estilo IntelliJ, offline):
// - membros depois do ponto, resolvidos pelo tipo da variável (índice do JDK + classes do projeto)
// - classes com import automático, variáveis do arquivo, palavras-chave
// - atalhos (sout, psvm, fori, menu, scanner...) e ajuda de parâmetros
// - "J.J sugere": texto fantasma com a próxima linha provável (ler entrada, cases do menu, construtor)
// - correções rápidas (import que falta, ponto e vírgula) e geradores (construtor, getters/setters, toString)
import { lspCobre } from "./lsp";
import { fantasmaComIA, ponte } from "./ponte";
import { acoesDasDicas } from "./dicas";
import { monaco } from "./monaco";

type Metodo = [string, string, string, number]; // nome, retorno, parâmetros, estático
type Campo = [string, string, number];
export interface ClasseIdx { n: string; p: string; k: string; g: string; m: Metodo[]; f: Campo[]; k2: string[] }

const classes = new Map<string, ClasseIdx>();
const PRIORIDADE = ["java.lang", "java.util", "java.io", "java.time", "java.math", "java.util.function", "java.util.stream", "java.nio.file", "java.text"];
let projeto: ClasseIdx[] = [];

export function carregarIndice(json: string) {
  const d = JSON.parse(json) as { c: ClasseIdx[] };
  classes.clear();
  for (const c of d.c) {
    const atual = classes.get(c.n);
    if (!atual || PRIORIDADE.indexOf(c.p) !== -1 && (PRIORIDADE.indexOf(atual.p) === -1 || PRIORIDADE.indexOf(c.p) < PRIORIDADE.indexOf(atual.p))) classes.set(c.n, c);
  }
}
export const indiceCarregado = () => classes.size > 0;

// ---------- leitura simples de código Java (sem compilador) ----------

const KEYWORDS = ["public", "private", "protected", "static", "final", "void", "int", "long", "double", "float", "boolean", "char", "byte", "short", "class", "interface", "enum", "record", "extends", "implements", "return", "new", "if", "else", "for", "while", "do", "switch", "case", "default", "break", "continue", "try", "catch", "finally", "throw", "throws", "this", "super", "null", "true", "false", "var", "import", "package", "abstract", "instanceof"];

function semComentarios(t: string) {
  return t.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " ")).replace(/\/\/[^\n]*/g, (m) => " ".repeat(m.length));
}

/** Lê classes, campos e métodos de um fonte do projeto (para sugerir Item.getPreco() etc.). */
export function lerClassesDoFonte(texto: string, pacote = ""): ClasseIdx[] {
  const t = semComentarios(texto);
  const out: ClasseIdx[] = [];
  const reClasse = /\b(class|record|enum|interface)\s+([A-Z]\w*)(\s*<[^>{]*>)?(\s*\(([^)]*)\))?[^{]*\{/g;
  let m: RegExpExecArray | null;
  while ((m = reClasse.exec(t))) {
    const ini = m.index + m[0].length;
    const fim = fecha(t, ini - 1);
    const corpo = t.slice(ini, fim);
    const plano = nivelZero(corpo);
    const c: ClasseIdx = { n: m[2], p: pacote, k: m[1][0], g: (m[3] || "").replace(/[<>\s]/g, ""), m: [], f: [], k2: [] };
    if (m[1] === "record" && m[5]) for (const comp of dividir(m[5])) { const [tp, nm] = separarTipoNome(comp); if (nm) { c.f.push([nm, tp, 0]); c.m.push([nm, tp, "", 0]); } }
    const reCampo = /(?<=^|[;{}])\s*((?:public|private|protected|static|final|\s)*)\s*([A-Za-z_][\w.]*(?:<[^;=(){}]*>)?(?:\[\])*)\s+(\w+)\s*(?:=[^;]*)?;/g;
    let f: RegExpExecArray | null;
    while ((f = reCampo.exec(plano))) if (!["return", "throw", "new", "else"].includes(f[2])) c.f.push([f[3], f[2], /static/.test(f[1]) ? 1 : 0]);
    const reMet = /((?:public|private|protected|static|final|abstract|synchronized|\s)*)\s*(<[^>]+>\s*)?([A-Za-z_][\w.]*(?:<[^(){};]*>)?(?:\[\])*)\s+(\w+)\s*\(([^)]*)\)\s*(?:throws[^{;]*)?[{;]/g;
    while ((f = reMet.exec(plano))) if (!["new", "return", "else"].includes(f[3])) c.m.push([f[4], f[3], dividir(f[5]).map((x) => separarTipoNome(x)[0]).join(", "), /static/.test(f[1]) ? 1 : 0]);
    const reCtor = new RegExp(`(?:public|private|protected)?\\s*${c.n}\\s*\\(([^)]*)\\)\\s*\\{`, "g");
    while ((f = reCtor.exec(plano))) c.k2.push(dividir(f[1]).map((x) => separarTipoNome(x)[0]).join(", "));
    if (!c.k2.length && c.k === "c") c.k2.push("");
    out.push(c);
  }
  return out;
}
export function definirProjeto(cs: ClasseIdx[]) { projeto = cs; }

function fecha(t: string, abre: number) {
  let n = 0;
  for (let i = abre; i < t.length; i++) {
    const ch = t[i];
    if (ch === '"') { i++; while (i < t.length && t[i] !== '"') { if (t[i] === "\\") i++; i++; } continue; }
    if (ch === "{") n++;
    else if (ch === "}" && --n === 0) return i;
  }
  return t.length;
}
/** Só o que está no nível do corpo da classe (tira corpos de métodos). */
function nivelZero(corpo: string) {
  let n = 0, s = "";
  for (const ch of corpo) { if (ch === "{") { if (n === 0) s += "{"; n++; continue; } if (ch === "}") { n--; if (n === 0) s += "}"; continue; } if (n === 0) s += ch; }
  return s;
}
function dividir(lista: string) {
  const r: string[] = []; let n = 0, cur = "";
  for (const ch of lista) { if (ch === "<") n++; if (ch === ">") n--; if (ch === "," && n === 0) { r.push(cur.trim()); cur = ""; } else cur += ch; }
  if (cur.trim()) r.push(cur.trim());
  return r;
}
function separarTipoNome(decl: string): [string, string] {
  const d = decl.replace(/@\w+\s*/g, "").replace(/\bfinal\s+/, "").trim();
  const m = /^(.*\S)\s+(\w+)$/.exec(d);
  return m ? [m[1], m[2]] : [d, ""];
}
const base = (tipo: string) => tipo.replace(/<.*$/, "").replace(/\[\]$/, "").replace(/.*\./, "").trim();
const argsGenericos = (tipo: string) => { const m = /<(.*)>/.exec(tipo); return m ? dividir(m[1]) : []; };

function acharClasse(nome: string): ClasseIdx | undefined {
  return projeto.find((c) => c.n === nome) || classes.get(nome);
}

/** Variáveis visíveis até o cursor: nome → tipo (campos, parâmetros, locais, for-each). */
function variaveis(textoAteCursor: string) {
  const t = semComentarios(textoAteCursor).replace(/"(?:[^"\\]|\\.)*"/g, '""');
  const vars = new Map<string, string>();
  const re = /(?:^|[\s(,;{])((?:[A-Z][\w.]*|int|long|double|float|boolean|char|byte|short|var)(?:\s*<[^;=(){}]*?>)?(?:\[\])*)\s+([a-z_]\w*)\s*(?=[=;,):])/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(t))) {
    let tipo = m[1].replace(/\s+/g, "");
    if (tipo === "var") {
      const resto = t.slice(re.lastIndex, re.lastIndex + 160);
      const n = /^\s*=\s*new\s+([A-Z]\w*)(\s*<[^>(]*>)?/.exec(resto);
      tipo = n ? n[1] + (n[2] || "") : "Object";
    }
    if (!["return", "new", "else", "case"].includes(m[2])) vars.set(m[2], tipo);
  }
  return vars;
}

function classeAtual(textoAteCursor: string) {
  const re = /\b(?:class|record|enum)\s+([A-Z]\w*)/g; let m, ult = "";
  while ((m = re.exec(textoAteCursor))) ult = m[1];
  return ult;
}

/** Tipo de uma expressão simples encadeada: sc, sc.nextLine(), lista.get(0), "abc", System.out */
function tipoDaExpressao(expr: string, vars: Map<string, string>, atual: string): { tipo: string; estatico: boolean } | null {
  const partes = dividirCadeia(expr.trim());
  if (!partes.length) return null;
  let tipo: string | null = null, estatico = false;
  const p0 = partes[0];
  if (/^".*"$/.test(p0)) tipo = "String";
  else if (p0 === "this") tipo = atual;
  else if (/^new\s+/.test(p0)) tipo = p0.replace(/^new\s+/, "").replace(/\(.*$/s, "").replace(/<>$/, "");
  else if (vars.has(p0)) tipo = vars.get(p0)!;
  else if (/^[A-Z]/.test(p0) && acharClasse(p0)) { tipo = p0; estatico = true; }
  else if (/\(/.test(p0)) { const nome = p0.replace(/\(.*$/s, ""); const c = acharClasse(atual); const met = c?.m.find((x) => x[0] === nome); tipo = met ? met[1] : null; }
  if (!tipo) return null;
  for (const seg of partes.slice(1)) {
    const c = acharClasse(base(tipo)); if (!c) return null;
    const subst = (t: string) => { const nomes = c.g ? c.g.split(",") : []; const args = argsGenericos(tipo!); nomes.forEach((g, i) => { if (args[i]) t = t.replace(new RegExp(`\\b${g}\\b`, "g"), args[i]); }); return t; };
    if (seg.includes("(")) { const nome = seg.replace(/\(.*$/s, ""); const met = c.m.find((x) => x[0] === nome); if (!met) return null; tipo = subst(met[1]); }
    else { const f = c.f.find((x) => x[0] === seg); if (!f) return null; tipo = subst(f[1]); }
    estatico = false;
  }
  return { tipo, estatico };
}
function dividirCadeia(e: string) {
  const r: string[] = []; let n = 0, cur = "", str = false;
  for (let i = 0; i < e.length; i++) {
    const ch = e[i];
    if (ch === '"' && e[i - 1] !== "\\") str = !str;
    if (!str) { if (ch === "(" || ch === "[") n++; if (ch === ")" || ch === "]") n--; if (ch === "." && n === 0) { r.push(cur.trim()); cur = ""; continue; } }
    cur += ch;
  }
  if (cur.trim()) r.push(cur.trim());
  return r;
}
/** Expressão imediatamente antes do ponto (anda para trás respeitando parênteses e strings). */
function expressaoAntes(linha: string): string {
  let i = linha.length - 1, n = 0;
  while (i >= 0) {
    const ch = linha[i];
    if (n === 0 && ch === '"') { i--; while (i >= 0 && linha[i] !== '"') i--; i--; continue; }
    if (ch === ")" || ch === "]") { n++; i--; continue; }
    if (ch === "(" || ch === "[") { if (n === 0) break; n--; i--; continue; }
    if (n > 0 || /[\w.$]/.test(ch)) { i--; continue; }
    if (ch === " " && /\bnew\s+$/.test(linha.slice(0, i + 1))) { i = linha.slice(0, i + 1).search(/\bnew\s+$/) - 1; continue; }
    break;
  }
  return linha.slice(i + 1).trim();
}

function membros(tipo: string, estatico: boolean) {
  const c = acharClasse(base(tipo)); if (!c) return [];
  const nomes = c.g ? c.g.split(",") : []; const args = argsGenericos(tipo);
  const subst = (t: string) => { nomes.forEach((g, i) => { if (args[i]) t = t.replace(new RegExp(`\\b${g}\\b`, "g"), args[i]); }); return t; };
  const s: monaco.languages.CompletionItem[] = [];
  const vistos = new Set<string>();
  for (const [nome, ret, ps, st] of c.m) {
    if (estatico !== !!st) continue; // Classe.metodo() só estáticos; objeto.metodo() só de instância
    const params = subst(ps);
    const chave = nome + "(" + params;
    if (vistos.has(chave)) continue; vistos.add(chave);
    const lista = params ? dividir(params) : [];
    s.push({
      label: { label: nome, detail: `(${params})`, description: subst(ret) },
      kind: monaco.languages.CompletionItemKind.Method,
      insertText: lista.length ? `${nome}(${lista.map((p, i) => `\${${i + 1}:${p.replace(/[{}$]/g, "")}}`).join(", ")})` : `${nome}()`,
      insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
      detail: `${subst(ret)} ${c.n}.${nome}(${params})`,
      sortText: (["equals", "hashCode", "getClass", "toString"].includes(nome) ? "9" : "1") + nome,
      range: undefined as unknown as monaco.IRange,
    });
  }
  for (const [nome, tp, st] of c.f) {
    if (estatico !== !!st) continue;
    s.push({ label: { label: nome, description: subst(tp) }, kind: st && /^[A-Z_0-9]+$/.test(nome) ? monaco.languages.CompletionItemKind.Constant : monaco.languages.CompletionItemKind.Field, insertText: nome, detail: `${subst(tp)} ${c.n}.${nome}`, sortText: "0" + nome, range: undefined as unknown as monaco.IRange });
  }
  return s;
}

// ---------- atalhos (snippets) ----------

const SNIPPETS: { k: string; d: string; t: string; imp?: string[] }[] = [
  { k: "sout", d: "System.out.println(...)", t: "System.out.println($0);" },
  { k: "soutv", d: "imprime variável com o nome", t: 'System.out.println("${1:x} = " + ${1:x});' },
  { k: "souf", d: "System.out.printf(...) formatado", t: 'System.out.printf("${1:%s}%n", ${2:valor});' },
  { k: "serr", d: "System.err.println(...)", t: "System.err.println($0);" },
  { k: "psvm", d: "método main", t: "public static void main(String[] args) {\n\t$0\n}" },
  { k: "main", d: "método main", t: "public static void main(String[] args) {\n\t$0\n}" },
  { k: "fori", d: "for com contador", t: "for (int ${1:i} = 0; ${1:i} < ${2:n}; ${1:i}++) {\n\t$0\n}" },
  { k: "forr", d: "for de trás para frente", t: "for (int ${1:i} = ${2:n} - 1; ${1:i} >= 0; ${1:i}--) {\n\t$0\n}" },
  { k: "fore", d: "for-each (para cada item)", t: "for (${1:String} ${2:item} : ${3:lista}) {\n\t$0\n}" },
  { k: "iter", d: "for-each (para cada item)", t: "for (${1:String} ${2:item} : ${3:lista}) {\n\t$0\n}" },
  { k: "while", d: "laço while", t: "while (${1:condicao}) {\n\t$0\n}" },
  { k: "dowhile", d: "laço do-while", t: "do {\n\t$0\n} while (${1:condicao});" },
  { k: "if", d: "if", t: "if (${1:condicao}) {\n\t$0\n}" },
  { k: "ifelse", d: "if / else", t: "if (${1:condicao}) {\n\t$2\n} else {\n\t$0\n}" },
  { k: "switch", d: "switch moderno (->)", t: "switch (${1:opcao}) {\n\tcase ${2:1} -> {\n\t\t$0\n\t}\n\tdefault -> {\n\t}\n}" },
  { k: "try", d: "try / catch", t: "try {\n\t$1\n} catch (${2:Exception} e) {\n\tSystem.out.println(\"Erro: \" + e.getMessage());\n}" },
  { k: "scanner", d: "Scanner lendo do teclado", t: "Scanner ${1:sc} = new Scanner(System.in);", imp: ["java.util.Scanner"] },
  { k: "sc", d: "Scanner lendo do teclado", t: "Scanner ${1:sc} = new Scanner(System.in);", imp: ["java.util.Scanner"] },
  { k: "lerint", d: "pergunta e lê um número inteiro", t: 'System.out.print("${1:Quantidade}: ");\nint ${2:quantidade} = ${3:sc}.nextInt();\n${3:sc}.nextLine(); // descarta o Enter que sobrou' },
  { k: "lerdouble", d: "pergunta e lê um número decimal", t: 'System.out.print("${1:Preço}: ");\ndouble ${2:preco} = ${3:sc}.nextDouble();\n${3:sc}.nextLine(); // descarta o Enter que sobrou' },
  { k: "lerlinha", d: "pergunta e lê um texto", t: 'System.out.print("${1:Nome}: ");\nString ${2:nome} = ${3:sc}.nextLine();' },
  { k: "list", d: "ArrayList", t: "List<${1:String}> ${2:lista} = new ArrayList<>();", imp: ["java.util.List", "java.util.ArrayList"] },
  { k: "map", d: "HashMap", t: "Map<${1:String}, ${2:Integer}> ${3:mapa} = new HashMap<>();", imp: ["java.util.Map", "java.util.HashMap"] },
  { k: "menu", d: "menu completo com Scanner, do-while e switch", imp: ["java.util.Scanner"], t:
    'Scanner ${1:sc} = new Scanner(System.in);\nint opcao;\ndo {\n\tSystem.out.println("\\n===== ${2:MENU} =====");\n\tSystem.out.println("1 - ${3:Adicionar}");\n\tSystem.out.println("2 - ${4:Listar}");\n\tSystem.out.println("0 - Sair");\n\tSystem.out.print("Escolha: ");\n\topcao = ${1:sc}.nextInt();\n\t${1:sc}.nextLine();\n\tswitch (opcao) {\n\t\tcase 1 -> {\n\t\t\t$0\n\t\t}\n\t\tcase 2 -> {\n\t\t}\n\t\tcase 0 -> System.out.println("Até logo!");\n\t\tdefault -> System.out.println("Opção inválida.");\n\t}\n} while (opcao != 0);' },
  { k: "classe", d: "classe com campos privados", t: "public class ${1:Item} {\n\tprivate ${2:String} ${3:nome};\n\tprivate ${4:double} ${5:preco};\n\n\t$0\n}" },
  { k: "record", d: "record (classe de dados)", t: "public record ${1:Item}(${2:String nome}, ${3:double preco}) {\n}" },
  { k: "tostring", d: "toString()", t: '@Override\npublic String toString() {\n\treturn ${0:""};\n}' },
  { k: "formatar", d: "dinheiro em reais", t: 'String.format("R$ %.2f", ${1:valor})' },
];

function importsDoTexto(texto: string) { return new Set([...texto.matchAll(/^\s*import\s+([\w.]+(?:\.\*)?);/gm)].map((m) => m[1])); }
/** Cria um gerador de "import" que lê o arquivo uma vez só (chamado para milhares de classes). */
function importador(model: monaco.editor.ITextModel) {
  const texto = model.getValue();
  const imps = importsDoTexto(texto);
  const linhas = texto.split("\n");
  let alvo = 0;
  linhas.forEach((l, i) => { if (/^\s*(package|import)\s/.test(l)) alvo = i + 1; });
  const extra = alvo > 0 && /^\s*package\s/.test(linhas[alvo - 1]) ? "\n" : "";
  return (qualificado: string): monaco.languages.TextEdit[] => {
    const pacote = qualificado.slice(0, qualificado.lastIndexOf("."));
    if (pacote === "java.lang" || imps.has(qualificado) || imps.has(pacote + ".*")) return [];
    return [{ range: new monaco.Range(alvo + 1, 1, alvo + 1, 1), text: `${extra}import ${qualificado};\n${alvo === 0 ? "\n" : ""}` }];
  };
}
function editImport(model: monaco.editor.ITextModel, qualificado: string) { return importador(model)(qualificado); }

/** Tipo esperado no ponto do cursor: `int x = sc.` → int; `nome = sc.` → tipo de nome. */
function tipoEsperado(linha: string, vars: Map<string, string>): string | null {
  const decl = /\b([A-Z]\w*(?:<[^=]*>)?|int|long|double|float|boolean|char|byte|short)(?:\[\])?\s+\w+\s*=\s*[^=;]*$/.exec(linha);
  if (decl) return decl[1];
  const atr = /\b([a-z_]\w*)\s*[+\-*/]?=\s*[^=;]*$/.exec(linha);
  if (atr && vars.has(atr[1])) return vars.get(atr[1])!;
  if (/\b(if|while)\s*\([^)]*$/.test(linha) || /(&&|\|\||!)\s*[\w.()]*$/.test(linha)) return "boolean";
  return null;
}
const NUMERICOS = new Set(["int", "long", "double", "float", "short", "byte"]);
function combina(ret: string, esperado: string) {
  const r = base(ret), e = base(esperado);
  if (r === e) return 2;
  if (NUMERICOS.has(e) && NUMERICOS.has(r)) return 1;
  return 0;
}

// ---------- atalhos depois do ponto (postfix), como no IntelliJ ----------

function ehColecao(tipo: string) { return /^(List|ArrayList|LinkedList|Set|HashSet|TreeSet|LinkedHashSet|Collection|Iterable|Queue|Deque|ArrayDeque)\b/.test(tipo); }
function elemento(tipo: string) {
  if (/\[\]$/.test(tipo)) return tipo.slice(0, -2);
  const a = argsGenericos(tipo); return a[0] || "Object";
}
function nomeSugerido(tipo: string, expr: string) {
  const b = base(tipo);
  if (/^(String)$/.test(b)) return "texto";
  if (NUMERICOS.has(b)) return "valor";
  if (b === "boolean") return "ok";
  const ultimo = expr.replace(/\(.*$/s, "").split(".").pop() || "";
  const deGet = /^get([A-Z]\w*)/.exec(ultimo);
  if (deGet) return deGet[1][0].toLowerCase() + deGet[1].slice(1);
  return b ? b[0].toLowerCase() + b.slice(1) : "valor";
}
function singular(n: string) { return n.endsWith("s") && n.length > 3 ? n.slice(0, -1) : "item"; }

/** range: a palavra depois do ponto; apaga: a expressão e o ponto (somem ao aceitar). */
function postfix(expr: string, tipo: string | null, range: monaco.IRange, apaga: monaco.IRange): monaco.languages.CompletionItem[] {
  const K = monaco.languages.CompletionItemKind.Snippet, R = monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet;
  const e = expr.replace(/[$}\\]/g, (c) => "\\" + c);
  const t = tipo || "var";
  const itens: [string, string, string, boolean?][] = [
    ["sout", "imprime a expressão", `System.out.println(${e});`],
    ["var", "guarda numa variável", `${tipo ? t : "var"} \${1:${nomeSugerido(t, expr)}} = ${e};`],
    ["return", "devolve a expressão", `return ${e};`],
  ];
  if (!tipo || base(t) === "boolean" || t === "Boolean") {
    itens.push(["if", "if (expressão)", `if (${e}) {\n\t$0\n}`], ["not", "nega: !expressão", `!${e}`], ["while", "while (expressão)", `while (${e}) {\n\t$0\n}`]);
  }
  if (!tipo || !NUMERICOS.has(base(t))) itens.push(["null", "if (expressão == null)", `if (${e} == null) {\n\t$0\n}`], ["nn", "if (expressão != null)", `if (${e} != null) {\n\t$0\n}`]);
  if (tipo && (ehColecao(t) || /\[\]$/.test(t))) {
    const nome = singular(expr.split(".").pop() || "");
    itens.push(["for", "para cada item", `for (${elemento(t)} \${1:${nome}} : ${e}) {\n\t$0\n}`],
      ["fori", "for com índice", `for (int \${1:i} = 0; \${1:i} < ${e}${/\[\]$/.test(t) ? ".length" : ".size()"}; \${1:i}++) {\n\t$0\n}`]);
  }
  if (tipo && NUMERICOS.has(base(t)) && base(t) !== "double") itens.push(["fori", "repete expressão vezes", `for (int \${1:i} = 0; \${1:i} < ${e}; \${1:i}++) {\n\t$0\n}`]);
  return itens.map(([k, d, txt]) => ({
    label: { label: "." + k, description: d }, filterText: k, kind: K, insertText: txt, insertTextRules: R, range,
    // a expressão antes do ponto sai depois de inserir (additionalTextEdits encostado no cursor esconde a lista)
    command: { id: "praxis.postfixApaga", title: "", arguments: [apaga] },
    detail: "atalho do J.J · " + d, documentation: { value: "```java\n" + txt.replace(/\$\{\d+:([^}]*)\}/g, "$1").replace(/\$\d/g, "").replace(/\\(.)/g, "$1") + "\n```" },
    sortText: "~" + k, // depois dos métodos do objeto
  }));
}

// ---------- "J.J sugere": próxima linha provável ----------

const PARADAS = new Set(["qual", "quais", "o", "a", "os", "as", "seu", "sua", "seus", "suas", "digite", "informe", "entre", "insira", "de", "do", "da", "dos", "das", "e", "é", "eh", "quantos", "quantas", "um", "uma", "valor", "por", "favor", "para", "o(a)", "com", "no", "na", "em", "me", "diga"]);
function semAcento(s: string) { return s.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
function nomeDaPergunta(p: string) {
  const palavras = semAcento(p.toLowerCase()).replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w && !PARADAS.has(w));
  const ps = palavras.slice(0, 2);
  if (!ps.length) return "entrada";
  return ps[0] + ps.slice(1).map((w) => w[0].toUpperCase() + w.slice(1)).join("");
}
function tipoDaPergunta(p: string): ["int" | "double" | "String", string] {
  const s = semAcento(p.toLowerCase());
  if (/(preco|valor|total|salario|nota|media|peso|altura|taxa|desconto|troco|pago|r\$)/.test(s)) return ["double", "nextDouble()"];
  if (/(quantidade|qtd|quantos|quantas|idade|numero|opcao|mesa|ano|codigo|cod\b|id\b|dias|vezes)/.test(s)) return ["int", "nextInt()"];
  return ["String", "nextLine()"];
}

function sugestaoFantasma(model: monaco.editor.ITextModel, pos: monaco.Position): string | null {
  const linha = model.getLineContent(pos.lineNumber);
  const ind = (/^\s*/.exec(linha) || [""])[0];
  const antes = linha.slice(0, pos.column - 1);
  const ateCursor = model.getValueInRange(new monaco.Range(1, 1, pos.lineNumber, pos.column));
  const vars = variaveis(ateCursor);
  const scanner = [...vars].find(([, t]) => base(t) === "Scanner")?.[0];

  // 1) acabou de perguntar algo → ler a resposta com o Scanner
  if (antes.trim() === "" && scanner && pos.lineNumber > 1) {
    const ant = model.getLineContent(pos.lineNumber - 1);
    const m = /System\.out\.print(?:ln)?\(\s*"([^"]+)"\s*\)\s*;/.exec(ant);
    if (m) {
      const [tipo, metodo] = tipoDaPergunta(m[1]);
      let nome = nomeDaPergunta(m[1]); let i = 2; while (vars.has(nome)) nome = nomeDaPergunta(m[1]) + i++;
      const extra = tipo === "String" ? "" : `\n${ind}${scanner}.nextLine(); // descarta o Enter que sobrou`;
      return `${tipo} ${nome} = ${scanner}.${metodo};${extra}`;
    }
  }
  // 2) switch de um menu impresso → cases prontos
  const sw = /switch\s*\(\s*(\w+)\s*\)\s*\{\s*$/.exec(antes) || (antes.trim() === "" && pos.lineNumber > 1 ? /switch\s*\(\s*(\w+)\s*\)\s*\{\s*$/.exec(model.getLineContent(pos.lineNumber - 1)) : null);
  if (sw) {
    const anteriores = model.getValueInRange(new monaco.Range(Math.max(1, pos.lineNumber - 40), 1, pos.lineNumber, 1));
    const opcoes = [...anteriores.matchAll(/"\s*\[?(\d+)\]?\s*[-.):]\s*([^"\\]+?)\s*"/g)].map((x) => [x[1], x[2]] as const);
    if (opcoes.length >= 2) {
      const i1 = antes.trim() === "" ? ind : ind + "    ";
      const casos = opcoes.map(([n, t]) => /^(0|sair)$/i.test(n) || /sair/i.test(t)
        ? `${i1}case ${n} -> System.out.println("Até logo!");`
        : `${i1}case ${n} -> { // ${t}\n${i1}    \n${i1}}`).join("\n");
      const corpo = `${casos}\n${i1}default -> System.out.println("Opção inválida.");`;
      return antes.trim() === "" ? corpo.slice(ind.length) : "\n" + corpo;
    }
  }
  // 3) linha vazia numa classe com campos e sem construtor → construtor
  if (antes.trim() === "") {
    const atual = classeAtual(ateCursor);
    if (atual) {
      const c = lerClassesDoFonte(model.getValue()).find((x) => x.n === atual);
      const temCtor = new RegExp(`\\b${atual}\\s*\\([^)]*\\)\\s*\\{`).test(model.getValue());
      const campos = c?.f.filter((f) => !f[2]) || [];
      const ultimaCampo = /^\s*(private|protected|public)?\s*[\w<>,\[\] ]+\s+\w+\s*;\s*$/.test(model.getLineContent(Math.max(1, pos.lineNumber - 1))) || /^\s*$/.test(model.getLineContent(Math.max(1, pos.lineNumber - 1))) && /;\s*$/.test(model.getLineContent(Math.max(1, pos.lineNumber - 2)));
      if (c && !temCtor && campos.length && ultimaCampo && c.k === "c") {
        const params = campos.map(([n, t]) => `${t} ${n}`).join(", ");
        const atrib = campos.map(([n]) => `${ind}    this.${n} = ${n};`).join("\n");
        return `public ${atual}(${params}) {\n${atrib}\n${ind}}`;
      }
    }
  }
  return null;
}

// ---------- geradores ----------

function camposDaClasse(model: monaco.editor.ITextModel, pos: monaco.Position) {
  const texto = model.getValue();
  const ate = model.getOffsetAt(pos);
  const re = /\bclass\s+([A-Z]\w*)[^{]*\{/g; let m, alvo: RegExpExecArray | null = null;
  while ((m = re.exec(texto)) && m.index < ate) alvo = m;
  if (!alvo) return null;
  const abre = alvo.index + alvo[0].length - 1;
  const fim = fecha(semComentarios(texto), abre);
  const c = lerClassesDoFonte(texto.slice(alvo.index, fim + 1))[0];
  return c ? { classe: c, fim: model.getPositionAt(fim) } : null;
}
function inserirAntesDoFim(ed: monaco.editor.ICodeEditor, codigo: string) {
  const model = ed.getModel(); const pos = ed.getPosition(); if (!model || !pos) return;
  const info = camposDaClasse(model, pos); if (!info) return;
  const p = info.fim;
  ed.executeEdits("jj", [{ range: new monaco.Range(p.lineNumber, 1, p.lineNumber, 1), text: codigo + "\n" }]);
  ed.revealLineInCenter(p.lineNumber);
}
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
function gerar(ed: monaco.editor.ICodeEditor, oque: "ctor" | "getset" | "tostring") {
  const model = ed.getModel(); const pos = ed.getPosition(); if (!model || !pos) return;
  const info = camposDaClasse(model, pos); if (!info) return;
  const campos = info.classe.f.filter((f) => !f[2]); const n = info.classe.n;
  if (oque === "ctor") inserirAntesDoFim(ed, `\n    public ${n}(${campos.map(([c, t]) => `${t} ${c}`).join(", ")}) {\n${campos.map(([c]) => `        this.${c} = ${c};`).join("\n")}\n    }`);
  if (oque === "getset") inserirAntesDoFim(ed, campos.map(([c, t]) => `\n    public ${t} ${t === "boolean" ? "is" : "get"}${cap(c)}() {\n        return ${c};\n    }\n\n    public void set${cap(c)}(${t} ${c}) {\n        this.${c} = ${c};\n    }`).join("\n"));
  if (oque === "tostring") inserirAntesDoFim(ed, `\n    @Override\n    public String toString() {\n        return "${n}{" + ${campos.map(([c], i) => `"${i ? ", " : ""}${c}=" + ${c}`).join(" + ")} + "}";\n    }`);
}

// ---------- registro ----------

let registrado = false;
export function registrarSugestoes() {
  if (registrado) return; registrado = true;
  const L = monaco.languages;
  monaco.editor.registerCommand("praxis.postfixApaga", (_a, r: monaco.IRange) => {
    const ed = monaco.editor.getEditors().find((e) => e.hasTextFocus()) || monaco.editor.getEditors()[0];
    ed?.executeEdits("jj-postfix", [{ range: monaco.Range.lift(r), text: "" }]);
  });

  L.registerCompletionItemProvider("java", {
    triggerCharacters: ["."],
    provideCompletionItems(model, pos) {
      const linha = model.getLineContent(pos.lineNumber).slice(0, pos.column - 1);
      const palavra = model.getWordUntilPosition(pos);
      const range = new monaco.Range(pos.lineNumber, palavra.startColumn, pos.lineNumber, palavra.endColumn);
      const ateCursor = model.getValueInRange(new monaco.Range(1, 1, pos.lineNumber, pos.column));
      const vars = variaveis(ateCursor);
      const atual = classeAtual(ateCursor);
      // dentro de string ou comentário: nada
      const semStr = linha.replace(/"(?:[^"\\]|\\.)*"/g, '""');
      if ((semStr.match(/"/g) || []).length % 2 === 1 || /\/\//.test(semStr)) return { suggestions: [] };

      // com a análise avançada ligada, o jdtls cuida de membros, variáveis e classes
      const avancada = lspCobre(model);
      const ponto = /\.\s*(\w*)$/.exec(linha);
      if (ponto && avancada) return { suggestions: [] };
      if (ponto) {
        const antesPonto = linha.slice(0, linha.length - ponto[0].length);
        const expr = expressaoAntes(antesPonto);
        const t = tipoDaExpressao(expr, vars, atual);
        // o que se espera aqui (int x = sc. → métodos que devolvem int primeiro)
        const esperado = tipoEsperado(antesPonto.slice(0, antesPonto.length - expr.length), vars);
        const lista: monaco.languages.CompletionItem[] = t ? membros(t.tipo, t.estatico).map((s) => {
          const ret = typeof s.label === "string" ? "" : s.label.description || "";
          const nota = esperado ? combina(ret, esperado) : 0;
          return { ...s, range, sortText: (nota === 2 ? "0" : nota === 1 ? "05" : "") + s.sortText, preselect: nota === 2 };
        }) : [];
        // .sout, .var, .for, .if ... trocam a expressão inteira
        if (expr && !/^\d/.test(expr) && !t?.estatico && !/^new\s/.test(expr)) {
          const ini = pos.column - ponto[0].length - expr.length;
          const fimPonto = pos.column - ponto[1].length;
          lista.push(...postfix(expr, t?.tipo ?? null, range, new monaco.Range(pos.lineNumber, ini, pos.lineNumber, fimPonto)));
        }
        return { suggestions: lista };
      }
      const s: monaco.languages.CompletionItem[] = [];
      const imp = importador(model);
      const depoisDeNew = /\bnew\s+\w*$/.test(linha);
      if (!depoisDeNew) {
        for (const sn of SNIPPETS) s.push({
          label: { label: sn.k, description: sn.d }, kind: L.CompletionItemKind.Snippet, insertText: sn.t, insertTextRules: L.CompletionItemInsertTextRule.InsertAsSnippet,
          detail: "atalho do J.J · " + sn.d, documentation: { value: "```java\n" + sn.t.replace(/\$\{\d+:([^}]*)\}/g, "$1").replace(/\$\d/g, "") + "\n```" }, sortText: "0" + sn.k, range,
          additionalTextEdits: (sn.imp || []).flatMap((q) => imp(q)),
        });
        if (!avancada) for (const [nome, tipo] of vars) s.push({ label: { label: nome, description: tipo }, kind: L.CompletionItemKind.Variable, insertText: nome, sortText: "00" + nome, range });
        if (!avancada) for (const k of KEYWORDS) s.push({ label: k, kind: L.CompletionItemKind.Keyword, insertText: k, sortText: "3" + k, range });
      }
      if (avancada) return { suggestions: s };
      const doProjeto = new Set(projeto.map((c) => c.n));
      // só as classes que começam com a letra digitada: o Monaco filtra o resto sem nos chamar de novo
      const ini = palavra.word.slice(0, 1).toLowerCase();
      const comeca = (c: ClasseIdx) => !ini || c.n[0].toLowerCase() === ini;
      const listaClasses = [...projeto.filter(comeca), ...[...classes.values()].filter((c) => !doProjeto.has(c.n) && comeca(c))];
      for (const c of listaClasses) {
        const generico = !!c.g;
        const ctor = depoisDeNew && c.k2.length ? (generico ? `${c.n}<>($0)` : `${c.n}($0)`) : c.n;
        if (depoisDeNew && !c.k2.length) continue;
        s.push({
          label: { label: c.n, description: c.p || "seu projeto" }, kind: c.k === "i" ? L.CompletionItemKind.Interface : c.k === "e" ? L.CompletionItemKind.Enum : L.CompletionItemKind.Class,
          insertText: ctor, insertTextRules: L.CompletionItemInsertTextRule.InsertAsSnippet,
          detail: c.p ? `${c.p}.${c.n}` : `${c.n} (seu projeto)`, sortText: (c.p === "" ? "1" : PRIORIDADE.includes(c.p) ? "2" : "4") + c.n, range,
          additionalTextEdits: c.p ? imp(`${c.p}.${c.n}`) : [],
        });
      }
      return { suggestions: s };
    },
  });

  L.registerSignatureHelpProvider("java", {
    signatureHelpTriggerCharacters: ["(", ","],
    signatureHelpRetriggerCharacters: [","],
    provideSignatureHelp(model, pos) {
      if (lspCobre(model)) return null;
      const linha = model.getLineContent(pos.lineNumber).slice(0, pos.column - 1);
      let n = 0, i = linha.length - 1, virgulas = 0;
      for (; i >= 0; i--) { const ch = linha[i]; if (ch === ")") n++; else if (ch === "(") { if (n === 0) break; n--; } else if (ch === "," && n === 0) virgulas++; }
      if (i < 0) return null;
      const antes = linha.slice(0, i);
      const m = /(?:(.*)\.)?(\w+)\s*$/.exec(antes); if (!m) return null;
      const ateCursor = model.getValueInRange(new monaco.Range(1, 1, pos.lineNumber, pos.column));
      const vars = variaveis(ateCursor); const atual = classeAtual(ateCursor);
      let c: ClasseIdx | undefined, nome = m[2];
      let opcoes: string[] = [];
      if (/\bnew\s+\w+$/.test(antes.trim())) { c = acharClasse(nome); opcoes = c?.k2 || []; }
      else {
        const t = m[1] ? tipoDaExpressao(expressaoAntes(m[1]), vars, atual) : { tipo: atual, estatico: false };
        c = t ? acharClasse(base(t.tipo)) : undefined;
        opcoes = c?.m.filter((x) => x[0] === nome).map((x) => x[2]) || [];
      }
      if (!opcoes.length) return null;
      return {
        value: {
          signatures: opcoes.map((ps) => ({ label: `${nome}(${ps})`, parameters: dividir(ps).map((p) => ({ label: p })) })),
          activeSignature: Math.max(0, opcoes.findIndex((ps) => dividir(ps).length > virgulas)), activeParameter: virgulas,
        },
        dispose() {},
      };
    },
  });

  monaco.editor.registerCommand("praxis.explicarErro", (_a, d: { arquivo: string; linha: number; mensagem: string }) => ponte.explicarErro?.(d));

  L.registerInlineCompletionsProvider("java", {
    async provideInlineCompletions(model, pos, _ctx, token) {
      const aqui = new monaco.Range(pos.lineNumber, pos.column, pos.lineNumber, pos.column);
      // as regras offline têm prioridade; a IA só entra quando elas não acham nada
      const t = sugestaoFantasma(model, pos) ?? (await fantasmaComIA(model, pos, () => token.isCancellationRequested));
      return { items: t ? [{ insertText: t, range: aqui }] : [] };
    },
    freeInlineCompletions() {},
  });

  // correções rápidas a partir dos erros do javac
  L.registerCodeActionProvider("java", {
    provideCodeActions(model, _range, ctx) {
      const acoes: monaco.languages.CodeAction[] = acoesDasDicas(model, ctx.markers);
      for (const mk of ctx.markers) {
        const palavra = model.getWordAtPosition({ lineNumber: mk.startLineNumber, column: mk.startColumn });
        if (/cannot find symbol/.test(mk.message) && palavra) {
          const c = classes.get(palavra.word);
          if (c) acoes.push({ title: `Importar ${c.p}.${c.n}`, kind: "quickfix", diagnostics: [mk], isPreferred: true, edit: { edits: editImport(model, `${c.p}.${c.n}`).map((e) => ({ resource: model.uri, textEdit: e, versionId: undefined })) } });
        }
        const editar = (titulo: string, r: monaco.IRange, text: string) => acoes.push({ title: "J.J: " + titulo, kind: "quickfix", diagnostics: [mk], isPreferred: true, edit: { edits: [{ resource: model.uri, versionId: undefined, textEdit: { range: r, text } }] } });
        const l = model.getLineContent(mk.startLineNumber);
        // String no lugar de número vindo do Scanner: ler já como número
        const tipo = /(String|int|double) cannot be converted to (int|double|long|String)/.exec(mk.message);
        if (tipo && tipo[1] === "String" && /\.nextLine\(\)/.test(l)) {
          const i = l.indexOf(".nextLine()") + 2, novo = tipo[2] === "double" ? "nextDouble" : tipo[2] === "long" ? "nextLong" : "nextInt";
          editar(`Ler como número: ${novo}()`, new monaco.Range(mk.startLineNumber, i, mk.startLineNumber, i + 8), novo);
        }
        if (tipo && tipo[1] === "String" && !/\.nextLine\(\)/.test(l) && (tipo[2] === "int" || tipo[2] === "double")) {
          const m = /=\s*([^;]+);/.exec(l);
          if (m) { const ini = l.indexOf(m[1], m.index) + 1; editar(`Converter com ${tipo[2] === "int" ? "Integer.parseInt" : "Double.parseDouble"}(...)`, new monaco.Range(mk.startLineNumber, ini, mk.startLineNumber, ini + m[1].length), `${tipo[2] === "int" ? "Integer.parseInt" : "Double.parseDouble"}(${m[1].trim()})`); }
        }
        if (/possible lossy conversion from (double|long|float) to int/.test(mk.message)) {
          const m = /=\s*([^;]+);/.exec(l);
          if (m) { const ini = l.indexOf(m[1], m.index) + 1; editar("Converter com (int) (as casas decimais somem)", new monaco.Range(mk.startLineNumber, ini, mk.startLineNumber, ini + m[1].length), `(int) (${m[1].trim()})`); }
        }
        // método chamado do main sem static
        const st = /non-static method (\w+)\(/.exec(mk.message);
        if (st) {
          const linhas = model.getLinesContent();
          const i = linhas.findIndex((x) => new RegExp(`^\\s*(public|private|protected)?\\s*(?!static)[\\w<>\\[\\],\\s]+\\s+${st[1]}\\s*\\(`).test(x) && !/\bstatic\b/.test(x) && !/;\s*$/.test(x));
          if (i >= 0) { const col = (linhas[i].match(/^\s*(public\s+|private\s+|protected\s+)?/) || [""])[0].length + 1; editar(`Marcar ${st[1]}() como static`, new monaco.Range(i + 1, col, i + 1, col), "static "); }
        }
        // arquivo terminou sem fechar uma chave
        if (/reached end of file while parsing/.test(mk.message)) {
          const n = model.getLineCount(), fim = model.getLineMaxColumn(n);
          editar("Fechar a chave } que falta no fim", new monaco.Range(n, fim, n, fim), (model.getLineContent(n).trim() ? "\n" : "") + "}\n");
        }
        if (/';' expected/.test(mk.message)) {
          acoes.push({ title: "Colocar ; aqui", kind: "quickfix", diagnostics: [mk], isPreferred: true, edit: { edits: [{ resource: model.uri, versionId: undefined, textEdit: { range: new monaco.Range(mk.startLineNumber, mk.startColumn, mk.startLineNumber, mk.startColumn), text: ";" } }] } });
        }
      }
      // Mentor com IA: explicar o erro em dicas graduais (abre a prévia; nada sai sem o aluno ver)
      const erroJ = ctx.markers.find((mk) => mk.severity === monaco.MarkerSeverity.Error);
      if (erroJ && ponte.explicarErro) {
        const rel = (model as unknown as { praxisRel?: string }).praxisRel ?? "";
        acoes.push({ title: "J.J: explicar este erro (Mentor com IA)", kind: "quickfix", diagnostics: [erroJ], command: { id: "praxis.explicarErro", title: "Explicar este erro", arguments: [{ arquivo: rel, linha: erroJ.startLineNumber, mensagem: erroJ.message }] } });
      }
      return { actions: acoes, dispose() {} };
    },
  });
}

/** Ações no editor (botão direito e Ctrl+Shift+P): geradores do J.J. */
/**
 * Ponto e vírgula esperto (como no IntelliJ): com o cursor dentro de `println(|)`,
 * digitar ; pula os parênteses e põe o ; no fim da linha. Dentro de texto entre
 * aspas e no cabeçalho do for, o ; fica onde está.
 */
export function pontoEVirgula(linha: string, coluna: number): { coluna: number; inserir: boolean } | null {
  const antes = linha.slice(0, coluna - 1), depois = linha.slice(coluna - 1);
  if (!/^[)\]]+\s*;?\s*$/.test(depois)) return null;
  const semStr = antes.replace(/"(?:[^"\\]|\\.)*"/g, '""').replace(/'(?:[^'\\]|\\.)*'/g, "''");
  if ((semStr.match(/"/g) || []).length % 2 === 1) return null; // dentro de uma string
  if (/\bfor\s*\(/.test(semStr)) return null; // for (int i = 0; ...)
  const fim = linha.replace(/\s+$/, "");
  if (fim.endsWith(";")) return { coluna: fim.length + 1, inserir: false };
  return { coluna: fim.length + 1, inserir: true };
}

export function registrarAcoes(ed: monaco.editor.IStandaloneCodeEditor) {
  ed.onKeyDown((ev) => {
    if (ev.browserEvent.key !== ";" || ev.ctrlKey || ev.altKey || ev.metaKey) return;
    const m = ed.getModel(), sel = ed.getSelection();
    if (!m || !sel || !sel.isEmpty() || ed.getSelections()!.length > 1) return;
    const r = pontoEVirgula(m.getLineContent(sel.startLineNumber), sel.startColumn);
    if (!r) return;
    ev.preventDefault(); ev.stopPropagation();
    const l = sel.startLineNumber;
    if (r.inserir) ed.executeEdits("jj-ponto-virgula", [{ range: new monaco.Range(l, r.coluna, l, r.coluna), text: ";" }]);
    ed.setPosition({ lineNumber: l, column: r.coluna + 1 });
    ed.pushUndoStop();
  });
  const grupo = "1_jj";
  ed.addAction({ id: "jj.ctor", label: "J.J: Gerar construtor com os campos", contextMenuGroupId: grupo, contextMenuOrder: 1, keybindings: [monaco.KeyMod.Alt | monaco.KeyCode.Insert], run: (e) => gerar(e, "ctor") });
  ed.addAction({ id: "jj.getset", label: "J.J: Gerar getters e setters", contextMenuGroupId: grupo, contextMenuOrder: 2, run: (e) => gerar(e, "getset") });
  ed.addAction({ id: "jj.tostring", label: "J.J: Gerar toString()", contextMenuGroupId: grupo, contextMenuOrder: 3, run: (e) => gerar(e, "tostring") });
}

// exportado para testes
export const _interno = { tipoEsperado, postfix, variaveis, tipoDaExpressao, expressaoAntes, sugestaoFantasma, lerClassesDoFonte, nomeDaPergunta, tipoDaPergunta };
