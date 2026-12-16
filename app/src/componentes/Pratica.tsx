// Peças compartilhadas por Aprender, Desafios e Missões: código colorido,
// Markdown, fluxograma e o painel de prática (editor com Testar, dicas
// graduais, solução comentada depois de uma tentativa real, resultado).
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { monaco } from "../monaco";
import { api, erroTexto, type Avaliacao } from "../api";
import { markdown, type NoFluxo } from "../academy";
import type { Pratica } from "../praticas";
import { Icone } from "./base";

export type Avisar = (t: "ok" | "erro" | "info", s: string) => void;
export type FalarJJ = (estado: string, fala: string, ms?: number) => void;

export const normal = (s: string) => s.replace(/\r/g, "").replace(/[ \t]+$/gm, "").trim();

/* ---------------- código colorido (mesmo tema do editor) ---------------- */

export function Codigo({ texto, lang = "java", className = "" }: { texto: string; lang?: string; className?: string }) {
  const ref = useRef<HTMLPreElement>(null);
  useEffect(() => {
    let vivo = true;
    const el = ref.current!;
    el.textContent = texto.replace(/\n$/, "");
    monaco.editor.colorize(texto.replace(/\n$/, ""), lang, { tabSize: 4 }).then((html) => { if (vivo && el) el.innerHTML = html; }).catch(() => {});
    return () => { vivo = false; };
  }, [texto, lang]);
  return <pre ref={ref} className={`cod ${className}`} />;
}

/** Markdown do conteúdo, com os blocos ```java coloridos. */
export function Md({ texto, className = "" }: { texto: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const html = useMemo(() => markdown(texto), [texto]);
  useEffect(() => {
    let vivo = true;
    ref.current?.querySelectorAll<HTMLPreElement>("pre.md-codigo").forEach((pre) => {
      const lang = pre.dataset.lang === "java" ? "java" : pre.dataset.lang === "js" || pre.dataset.lang === "javascript" ? "javascript" : null;
      if (!lang) return;
      monaco.editor.colorize(pre.textContent ?? "", lang, { tabSize: 4 }).then((h) => { if (vivo) pre.innerHTML = h; }).catch(() => {});
    });
    return () => { vivo = false; };
  }, [html]);
  return <div ref={ref} className={`md ${className}`} dangerouslySetInnerHTML={{ __html: html }} />;
}

export function copiar(texto: string, avisar: Avisar) {
  navigator.clipboard.writeText(texto).then(() => avisar("ok", "Copiado.")).catch(() => avisar("erro", "Não consegui copiar."));
}

/* ---------------- fluxograma ---------------- */

export function Fluxo({ nos }: { nos: NoFluxo[] }) {
  const ramo = (tipo: "sim" | "nao", v?: string) => v && <span className={`fluxo__ramo fluxo__ramo--${tipo}`}><b>{tipo === "sim" ? "sim" : "não"}</b> {v === "segue" ? "continua abaixo" : v}</span>;
  return (
    <ol className="fluxo" aria-label="Fluxograma">
      {nos.map((n, i) => (
        <li key={i} className={`fluxo__no fluxo__no--${n.tipo}`}>
          <span className="fluxo__forma">{n.texto}</span>
          {n.tipo === "decisao" && (n.sim || n.nao) && <span className="fluxo__ramos">{ramo("sim", n.sim)}{ramo("nao", n.nao)}</span>}
        </li>
      ))}
    </ol>
  );
}

/* ---------------- resultado do Testar ---------------- */

const TITULO_CAT: Record<Avaliacao["categoria"], string> = {
  aprovado: "Aprovado", compilacao: "Erro de compilação", execucao: "Erro em execução", tempo: "Tempo esgotado", saida: "Saída diferente", config: "Falta configurar",
};
export const NOME_CATEGORIA: Record<Avaliacao["categoria"], string> = {
  aprovado: "aprovado", compilacao: "não compilou", execucao: "erro ao rodar", tempo: "tempo esgotado", saida: "saída diferente", config: "sem JDK",
};

export function Painel({ r }: { r: Avaliacao }) {
  return (
    <section className={`resultado resultado--${r.categoria}`} aria-live="polite">
      <header>
        <b>{TITULO_CAT[r.categoria]}</b>
        <span>{r.casos.length ? `${r.casos.filter((c) => c.passou).length}/${r.casos.length} casos · ` : ""}{(r.duracaoMs / 1000).toFixed(1).replace(".", ",")} s</span>
      </header>
      <p className="resultado__msg">{r.mensagem}</p>
      {r.explicacao && <p className="resultado__exp"><b>J.J explica:</b> {r.explicacao}</p>}
      {r.diagnosticos.length > 0 && (
        <ul className="resultado__diags">
          {r.diagnosticos.slice(0, 5).map((d, k) => <li key={k}><code>linha {d.linha}</code> {d.mensagem}</li>)}
        </ul>
      )}
      {r.casos.length > 0 && (
        <ol className="casos">
          {r.casos.map((c) => (
            <li key={c.numero} className={c.passou ? "ok" : "falhou"}>
              <span className="casos__titulo">{c.passou ? "✓" : "✗"} {c.oculto ? `Caso oculto ${c.numero}` : `Caso ${c.numero}`}{c.erro && !c.oculto ? ` · ${c.erro}` : ""}</span>
              {!c.oculto && !c.passou && (
                <div className="casos__comparar">
                  <div><span>entrada</span><pre>{c.entrada?.trim() || "(nenhuma)"}</pre></div>
                  <div><span>esperado</span><pre>{c.esperado}</pre></div>
                  <div><span>obtido</span><pre>{c.obtido?.length ? c.obtido : "(nada foi impresso)"}</pre></div>
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/* ---------------- painel de prática ---------------- */

export interface EstadoItem { estado: string; tentativas: number }

export interface PropsPratica {
  ex: Pratica;
  item: EstadoItem | undefined;
  /** solução já consultada antes (só informativo) */
  solucaoVista: boolean;
  jdk: string;
  fonte: number;
  avisar: Avisar;
  aoJJ: FalarJJ;
  aoComemorar: (frase: string) => void;
  aoAjustes: () => void;
  aoMudou: () => void;
  /** o que o J.J diz depois da primeira aprovação (ex.: "Bora para o próximo?") */
  depoisDeAprovar: string;
  /** acima do enunciado (restrições, checklist) */
  antes?: ReactNode;
  /** botões depois de aprovar (próximo exercício etc.) */
  seguir?: ReactNode;
  /** botão para trazer outro código (ex.: o da missão anterior) */
  trazer?: { rotulo: string; titulo: string; obter: () => Promise<string | null>; vazio: string };
}

interface Resultado { ex: string; r: Avaliacao }

export function PainelPratica(p: PropsPratica) {
  const { ex } = p;
  const [dicas, setDicas] = useState<Record<string, number>>({});
  const [verSolucao, setVerSolucao] = useState<Record<string, boolean>>({});
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [testando, setTestando] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const modelos = useRef(new Map<string, monaco.editor.ITextModel>());
  const salvar = useRef<number | undefined>(undefined);
  const testarRef = useRef<() => void>(() => {});

  // editor: um só, trocando o modelo por item
  useEffect(() => {
    const e = monaco.editor.create(host.current!, {
      theme: "praxis", automaticLayout: true, fontFamily: "JetBrains Mono, Consolas, monospace", fontSize: p.fonte, fontLigatures: true,
      minimap: { enabled: false }, scrollBeyondLastLine: false, padding: { top: 12, bottom: 12 }, tabSize: 4, renderLineHighlight: "all",
      smoothScrolling: true, cursorBlinking: "smooth", cursorSmoothCaretAnimation: "on", bracketPairColorization: { enabled: true }, fixedOverflowWidgets: true,
    });
    e.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => testarRef.current());
    e.addCommand(monaco.KeyCode.F5, () => testarRef.current());
    editor.current = e;
    const ms = modelos.current;
    return () => { window.clearTimeout(salvar.current); e.dispose(); ms.forEach((m) => m.dispose()); ms.clear(); };
  }, []);
  useEffect(() => { editor.current?.updateOptions({ fontSize: p.fonte }); }, [p.fonte]);

  useEffect(() => {
    let vivo = true;
    (async () => {
      let m = modelos.current.get(ex.id);
      if (!m) {
        const rascunho = await api.academyRascunho(ex.id).catch(() => null);
        if (!vivo) return;
        m = monaco.editor.createModel(rascunho ?? ex.inicial, "java", monaco.Uri.parse(`academy:/${ex.id.replace(/\./g, "/")}/Main.java`));
        const modelo = m;
        modelo.onDidChangeContent(() => {
          monaco.editor.setModelMarkers(modelo, "academy", []);
          window.clearTimeout(salvar.current);
          salvar.current = window.setTimeout(() => {
            const v = modelo.getValue();
            api.academyRascunhoGravar(ex.id, normal(v) === normal(ex.inicial) ? null : v).catch(() => {});
          }, 700);
        });
        modelos.current.set(ex.id, modelo);
      }
      editor.current?.setModel(m);
      editor.current?.focus();
    })();
    return () => { vivo = false; };
  }, [ex.id]);

  const tentou = (p.item?.tentativas ?? 0) > 0;
  const nDicas = dicas[ex.id] ?? 0;
  const res = resultado?.ex === ex.id ? resultado.r : null;
  const publicos = ex.casos.filter((c) => !c.oculto && !c.harness);
  const ocultos = ex.casos.filter((c) => c.oculto).length;
  const nHarness = ex.casos.filter((c) => c.harness).length;

  const testar = async () => {
    const m = modelos.current.get(ex.id);
    if (!m || testando) return;
    if (!p.jdk) { p.avisar("erro", "Escolha um JDK em Ajustes > Java para testar."); p.aoAjustes(); return; }
    const codigo = m.getValue();
    const alterado = normal(codigo) !== normal(ex.inicial);
    const jaFeito = p.item?.estado === "concluido";
    setTestando(true);
    p.aoJJ("processando", `Compilando e rodando ${ex.casos.length} casos de teste…`);
    try {
      const r = await api.academyTestar({ exercicio: ex.id, versao: ex.versao, codigo, jdkHome: p.jdk, casos: ex.casos, comparador: ex.comparador, alterado, harness: ex.harness ?? null });
      setResultado({ ex: ex.id, r });
      monaco.editor.setModelMarkers(m, "academy", r.diagnosticos.map((d) => ({
        startLineNumber: d.linha, endLineNumber: d.linha, startColumn: d.coluna ?? 1, endColumn: d.coluna ? d.coluna + 1 : m.getLineMaxColumn(Math.min(d.linha, m.getLineCount())),
        message: d.explicacao ? `${d.mensagem}\n\nJ.J: ${d.explicacao}` : d.mensagem, severity: monaco.MarkerSeverity.Error,
      })));
      if (r.diagnosticos[0]) editor.current?.revealLineInCenterIfOutsideViewport(r.diagnosticos[0].linha);
      p.aoMudou();
      switch (r.categoria) {
        case "aprovado":
          if (!jaFeito && alterado) { p.aoComemorar(`${ex.titulo}: resolvido!`); p.aoJJ("conclusao", `${ocultos ? "Passou em todos os casos, inclusive os ocultos." : "Saída certinha."} ${p.depoisDeAprovar}`, 5000); }
          else p.aoJJ("acerto", alterado ? "Passou de novo. Continua certinho." : "O código inicial já passa? Então escreva a sua versão: só conta tentativa quando você muda o código.", 3500);
          break;
        case "compilacao": p.aoJJ("erro", `Não compilou. ${r.explicacao ?? r.mensagem}${r.diagnosticos.length ? " Passe o mouse no sublinhado vermelho." : ""}`); break;
        case "execucao": p.aoJJ("erro", `Compilou, mas parou no meio: ${r.mensagem}. ${r.explicacao ?? ""}`); break;
        case "tempo": p.aoJJ("surpresa", r.mensagem); break;
        case "saida": p.aoJJ("incentivo", r.casos.some((c) => !c.oculto && !c.passou) ? "Rodou, mas a saída não bateu. Compare o esperado com o obtido no caso que falhou: espaço, acento e maiúscula contam." : r.mensagem); break;
        default: p.aoJJ("pensando", r.mensagem);
      }
    } catch (e) {
      p.avisar("erro", erroTexto(e));
    } finally { setTestando(false); }
  };
  testarRef.current = testar;

  const trocarCodigo = (texto: string, aviso: string) => {
    const m = modelos.current.get(ex.id);
    if (!m) return;
    m.pushEditOperations([], [{ range: m.getFullModelRange(), text: texto }], () => null); // Ctrl+Z desfaz
    p.avisar("info", aviso);
  };
  const pedirDica = () => {
    const n = Math.min(ex.dicas.length, nDicas + 1);
    setDicas((d) => ({ ...d, [ex.id]: n }));
    p.aoJJ("explicando", `Dica ${n}: ${ex.dicas[n - 1]}`, 6000);
  };
  const alternarSolucao = () => {
    const abrir = !verSolucao[ex.id];
    setVerSolucao((v) => ({ ...v, [ex.id]: abrir }));
    // registra a consulta (informativo: não tira conquista nem pontua contra)
    if (abrir && !p.solucaoVista) api.academySolucao(ex.id, ex.versao).then(p.aoMudou).catch(() => {});
  };
  const trazer = async () => {
    if (!p.trazer) return;
    const c = await p.trazer.obter().catch(() => null);
    if (c) trocarCodigo(c, "Código trazido (Ctrl+Z desfaz).");
    else p.avisar("info", p.trazer.vazio);
  };

  return (
    <div className="exs__area">
      {p.antes}
      <section className="exs__enunciado">
        <Md texto={ex.enunciado} />
        {publicos.some((c) => c.entrada) && (
          <div className="exs__exemplos">
            {publicos.map((c, k) => (
              <div key={k} className="exs__exemplo"><span>entrada</span><pre>{c.entrada.trim() || "(nenhuma)"}</pre><span>saída</span><pre>{c.saida.trim()}</pre></div>
            ))}
          </div>
        )}
        <p className="exs__regras">
          {publicos.length} caso{publicos.length > 1 ? "s" : ""} público{publicos.length > 1 ? "s" : ""}{ocultos ? `${nHarness ? "," : " e"} ${ocultos} oculto${ocultos > 1 ? "s" : ""}` : ""}
          {nHarness ? ` e ${nHarness} que chama${nHarness > 1 ? "m" : ""} seus métodos direto` : ""}
          {" · "}{ex.comparador === "exato" ? "saída exata" : "o teste olha o fim de cada linha (pode imprimir perguntas antes)"} · 15 s por caso · tentativas ilimitadas
        </p>
      </section>

      <div className="exs__editor">
        <div className="exs__barra">
          <span className="exs__arquivo"><i className="ic-java" /> Main.java</span>
          <span className="exs__espaco" />
          {p.trazer && <button className="botao" onClick={trazer} title={p.trazer.titulo}><Icone nome="pasta" /> {p.trazer.rotulo}</button>}
          <button className="botao" onClick={() => trocarCodigo(ex.inicial, "Código inicial de volta (Ctrl+Z desfaz).")} title="Volta ao código inicial"><Icone nome="seta" /> Inicial</button>
          <button className="botao" onClick={pedirDica} disabled={nDicas >= ex.dicas.length}><Icone nome="lampada" /> Dica {Math.min(nDicas + 1, ex.dicas.length)}/{ex.dicas.length}</button>
          <button className="botao" disabled={!tentou} onClick={alternarSolucao}
            title={tentou ? "Mostrar a solução comentada" : "A solução libera depois de uma tentativa real (Testar com o código alterado)"}><Icone nome="livro" /> {verSolucao[ex.id] ? "Esconder solução" : "Solução"}</button>
          <button className="exec exs__testar" onClick={testar} disabled={testando}>{testando ? <><span className="giro giro--mini" /> Testando</> : <><Icone nome="testar" /> Testar <kbd>Ctrl+Enter</kbd></>}</button>
        </div>
        <div className="exs__monaco" ref={host} />
      </div>

      {nDicas > 0 && (
        <section className="exs__dicas" aria-label="Dicas">
          {ex.dicas.slice(0, nDicas).map((d, k) => <p key={k}><b>Dica {k + 1}</b> {d}</p>)}
        </section>
      )}

      {res && <Painel r={res} />}
      {res?.categoria === "aprovado" && p.seguir && <div className="exs__seguir">{p.seguir}</div>}

      {verSolucao[ex.id] && tentou && (
        <section className="exs__solucao">
          <div className="aula__h-linha">
            <h3><Icone nome="livro" /> Solução comentada</h3>
            <button className="botao" onClick={() => copiar(ex.solucao, p.avisar)}><Icone nome="copiar" /> Copiar</button>
          </div>
          <p>{ex.solucaoComentario}</p>
          <Codigo texto={ex.solucao} />
          <p className="aula__nota">Existe mais de uma resposta certa: se a sua passou nos testes, ela vale. Consultar a solução fica anotado só para você, sem tirar nada.</p>
        </section>
      )}
    </div>
  );
}
