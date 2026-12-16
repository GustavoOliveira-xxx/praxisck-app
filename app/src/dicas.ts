// Dicas de lógica do J.J: coisas que compilam, mas quase sempre dão resultado
// errado para quem está aprendendo. Análise local por texto (sem rede), com
// correção de um clique quando ela é segura.

export interface Dica {
  linha: number; // 1-based
  ini: number; // coluna 1-based
  fim: number;
  msg: string;
  correcao?: { titulo: string; linha: number; ini: number; fim: number; texto: string };
}

import { monaco } from "./monaco";

const NUM_INT = new Set(["int", "long", "short", "byte"]);

/** Troca o conteúdo de strings, chars e comentários por espaços (mantém as colunas). */
export function mascarar(texto: string) {
  let out = "", i = 0;
  const n = texto.length;
  while (i < n) {
    const c = texto[i], d = texto[i + 1];
    if (c === "/" && d === "/") { while (i < n && texto[i] !== "\n") { out += " "; i++; } continue; }
    if (c === "/" && d === "*") { out += "  "; i += 2; while (i < n && !(texto[i] === "*" && texto[i + 1] === "/")) { out += texto[i] === "\n" ? "\n" : " "; i++; } if (i < n) { out += "  "; i += 2; } continue; }
    if (c === '"' || c === "'") {
      out += c; i++;
      while (i < n && texto[i] !== c && texto[i] !== "\n") { if (texto[i] === "\\") { out += " "; i++; } out += " "; i++; }
      if (i < n && texto[i] === c) { out += c; i++; }
      continue;
    }
    out += c; i++;
  }
  return out;
}

/** Tipos declarados no arquivo inteiro (nome → tipo); basta para as dicas. */
function tiposDeclarados(m: string) {
  const t = new Map<string, string>();
  const re = /\b(String|int|long|double|float|short|byte|char|boolean|Integer|Double)\s+([a-z_]\w*)\s*(?=[=;,):])/g;
  let x: RegExpExecArray | null;
  while ((x = re.exec(m))) t.set(x[2], x[1]);
  return t;
}

/** Fecha o bloco que começa na primeira { a partir de `de`; devolve o índice do }. */
function fimDoBloco(m: string, de: number) {
  const a = m.indexOf("{", de); if (a < 0) return -1;
  let n = 0;
  for (let i = a; i < m.length; i++) { if (m[i] === "{") n++; else if (m[i] === "}" && --n === 0) return i; }
  return -1;
}

export function analisar(texto: string): Dica[] {
  const m = mascarar(texto);
  const linhasM = m.split("\n"), linhasT = texto.split("\n");
  const tipos = tiposDeclarados(m);
  const dicas: Dica[] = [];
  const posDe = (idx: number) => { const antes = m.slice(0, idx); const l = antes.split("\n").length; return { linha: l, col: idx - antes.lastIndexOf("\n") }; };
  const ehTexto = (expr: string) => /^"/.test(expr) || tipos.get(expr) === "String" || /\.(nextLine|next|toString|substring|trim|toUpperCase|toLowerCase)\(\)$/.test(expr);

  linhasM.forEach((lm, i) => {
    const lt = linhasT[i], linha = i + 1;
    // 1) comparar texto com == / !=
    const reCmp = /([\w.]+(?:\(\))?|"[^"]*")\s*(==|!=)\s*([\w.]+(?:\(\))?|"[^"]*")/g;
    let c: RegExpExecArray | null;
    while ((c = reCmp.exec(lm))) {
      const a = lt.slice(c.index, c.index + c[1].length), b = lt.slice(c.index + c[0].length - c[3].length, c.index + c[0].length);
      if (a === "null" || b === "null") continue;
      if (!(ehTexto(c[1]) || ehTexto(c[3]) || /^"/.test(a) || /^"/.test(b))) continue;
      const neg = c[2] === "!=";
      const [obj, arg] = /^"/.test(b) && !/^"/.test(a) ? [b, a] : [a, b]; // "texto".equals(x) não quebra com null
      dicas.push({
        linha, ini: c.index + 1, fim: c.index + c[0].length + 1,
        msg: `J.J: texto (String) não se compara com ${c[2]}: ele compara o "endereço" do objeto, não as letras, e pode dar ${neg ? "true" : "false"} mesmo com textos iguais. Use ${neg ? "!" : ""}${obj}.equals(${arg}).`,
        correcao: { titulo: `Trocar por ${neg ? "!" : ""}${obj}.equals(${arg})`, linha, ini: c.index + 1, fim: c.index + c[0].length + 1, texto: `${neg ? "!" : ""}${obj}.equals(${arg})` },
      });
    }
    // 2) divisão inteira guardada em double
    const div = /\b(double|float)\s+\w+\s*=\s*([a-zA-Z_]\w*|\d+)\s*\/\s*([a-zA-Z_]\w*|\d+)\s*;/.exec(lm);
    if (div) {
      const intDe = (x: string) => /^\d+$/.test(x) || NUM_INT.has(tipos.get(x) || "");
      if (intDe(div[2]) && intDe(div[3])) {
        const ini = lm.indexOf(div[2], div.index + div[0].indexOf("=")) + 1;
        dicas.push({
          linha, ini, fim: ini + lm.slice(ini - 1).indexOf(";"),
          msg: `J.J: ${div[2]} / ${div[3]} são inteiros, então a divisão corta as casas decimais ANTES de guardar no ${div[1]} (ex.: 7 / 2 dá 3.0). Converta um deles: (double) ${div[2]} / ${div[3]}.`,
          correcao: { titulo: `Usar (double) ${div[2]} / ${div[3]}`, linha, ini, fim: ini, texto: "(double) " },
        });
      }
    }
    // 3) ; logo depois do if / for / while: o bloco roda sempre
    const vazio = /\b(if|for|while)\s*\(.*\)\s*;\s*$/.exec(lm);
    if (vazio && !/\}\s*while\s*\(.*\)\s*;\s*$/.test(lm)) { // do { } while (...); é normal
      const col = lm.lastIndexOf(";") + 1;
      dicas.push({
        linha, ini: col, fim: col + 1,
        msg: `J.J: esse ; logo depois do ${vazio[1]} (...) encerra o ${vazio[1]} ali mesmo. O bloco de baixo roda ${vazio[1] === "if" ? "sempre, com a condição verdadeira ou não" : "só uma vez, depois do laço"}. Apague o ;.`,
        correcao: { titulo: "Apagar o ; depois do " + vazio[1], linha, ini: col, fim: col + 1, texto: "" },
      });
    }
  });

  // 4) nextLine() logo depois de nextInt()/nextDouble(): lê o Enter que sobrou
  const reLeitura = /\b(\w+)\.(nextInt|nextDouble|nextLong|nextFloat|nextBoolean|next|nextLine)\(\)/g;
  let ult: { tipo: string; sc: string } | null = null;
  let r: RegExpExecArray | null;
  while ((r = reLeitura.exec(m))) {
    if (r[2] === "nextLine") {
      const p = posDe(r.index);
      const linhaTxt = linhasM[p.linha - 1];
      const descarte = /^\s*\w+\.nextLine\(\)\s*;\s*$/.test(linhaTxt);
      if (ult && ult.sc === r[1] && !descarte) {
        const ind = (linhasT[p.linha - 1].match(/^\s*/) || [""])[0];
        dicas.push({
          linha: p.linha, ini: p.col, fim: p.col + r[0].length,
          msg: `J.J: depois de ${r[1]}.${ult.tipo}() sobra o Enter que a pessoa digitou, e este nextLine() lê esse Enter vazio na hora, sem esperar. Coloque um ${r[1]}.nextLine(); antes, só para descartar o Enter.`,
          correcao: { titulo: `Descartar o Enter com ${r[1]}.nextLine(); antes`, linha: p.linha, ini: 1, fim: 1, texto: `${ind}${r[1]}.nextLine(); // descarta o Enter que sobrou\n` },
        });
      }
      ult = null;
    } else ult = { tipo: r[2], sc: r[1] };
  }

  // 5) laço que nunca termina: while (true) sem break/return, ou while (x ...) sem mudar x
  const reLaco = /\bwhile\s*\(([^)]*)\)\s*\{/g;
  while ((r = reLaco.exec(m))) {
    const fimB = fimDoBloco(m, r.index); if (fimB < 0) continue;
    const corpo = m.slice(r.index + r[0].length, fimB);
    const cond = r[1].trim();
    const sai = /\b(break|return|System\.exit|throw)\b/.test(corpo);
    const p = posDe(r.index);
    if (cond === "true" && !sai) {
      dicas.push({ linha: p.linha, ini: p.col, fim: p.col + 5, msg: "J.J: while (true) sem break, return ou throw dentro: esse laço nunca termina e o programa trava até o tempo máximo." });
      continue;
    }
    const vars = [...cond.matchAll(/\b([a-z_]\w*)\b/g)].map((x) => x[1]).filter((v) => tipos.has(v) && !/\(/.test(cond.slice(cond.indexOf(v) + v.length, cond.indexOf(v) + v.length + 1)));
    if (!vars.length || sai || /\w+\.\w+\(/.test(cond)) continue;
    const muda = vars.some((v) => new RegExp(`\\b${v}\\s*(\\+\\+|--|[+\\-*/%]?=(?!=))|(\\+\\+|--)\\s*${v}\\b|\\b${v}\\s*=\\s*\\w+\\.next`).test(corpo));
    if (!muda) dicas.push({ linha: p.linha, ini: p.col, fim: p.col + 5, msg: `J.J: dentro deste while nada muda ${vars.length > 1 ? "as variáveis" : "a variável"} ${vars.join(", ")} da condição. Se a condição começar verdadeira, o laço nunca termina. Faltou um ${vars[0]}++ (ou ler um novo valor)?` });
  }
  return dicas.sort((a, b) => a.linha - b.linha || a.ini - b.ini);
}

// ---------- ligação com o editor ----------

const correcoes = new Map<string, NonNullable<Dica["correcao"]>>();
const chave = (m: monaco.editor.ITextModel, l: number, c: number) => `${m.uri.toString()}#${l}:${c}`;

export function aplicarDicas(model: monaco.editor.ITextModel) {
  if (model.getLanguageId() !== "java") return;
  const ds = analisar(model.getValue());
  for (const k of [...correcoes.keys()]) if (k.startsWith(model.uri.toString() + "#")) correcoes.delete(k);
  monaco.editor.setModelMarkers(model, "jj-dicas", ds.map((d) => {
    if (d.correcao) correcoes.set(chave(model, d.linha, d.ini), d.correcao);
    return { severity: monaco.MarkerSeverity.Warning, message: d.msg, source: "J.J dicas", startLineNumber: d.linha, startColumn: d.ini, endLineNumber: d.linha, endColumn: Math.max(d.fim, d.ini + 1) };
  }));
}

/** Correções rápidas (lâmpada / Ctrl+.) das dicas do J.J. */
export function acoesDasDicas(model: monaco.editor.ITextModel, markers: monaco.editor.IMarkerData[]): monaco.languages.CodeAction[] {
  const out: monaco.languages.CodeAction[] = [];
  for (const mk of markers) {
    if (mk.source !== "J.J dicas") continue;
    const c = correcoes.get(chave(model, mk.startLineNumber, mk.startColumn)); if (!c) continue;
    out.push({ title: "J.J: " + c.titulo, kind: "quickfix", diagnostics: [mk], isPreferred: true,
      edit: { edits: [{ resource: model.uri, versionId: undefined, textEdit: { range: new monaco.Range(c.linha, c.ini, c.linha, c.fim), text: c.texto } }] } });
  }
  return out;
}
