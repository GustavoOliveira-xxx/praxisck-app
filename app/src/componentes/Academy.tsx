// Tela Aprender (Academy, M3 etapa 1): catálogo com busca e favoritos, aula
// (teoria, analogia com JS, fluxograma, exemplo, erros comuns) e exercícios
// com Testar, dicas graduais e solução comentada depois de uma tentativa real.
import { useEffect, useMemo, useRef, useState } from "react";
import { monaco } from "../monaco";
import { api, erroTexto, type Avaliacao, type EstadoAcademy } from "../api";
import { ACADEMY, NOME_DIFICULDADE, TOPICOS, buscar, markdown, topicoPorId, type NoFluxo, type Topico } from "../academy";
import { Icone } from "./base";
import "../academy.css";

interface Props {
  jdk: string;
  fonte: number;
  avisar: (t: "ok" | "erro" | "info", s: string) => void;
  aoJJ: (estado: string, fala: string, ms?: number) => void;
  aoComemorar: (frase: string) => void;
  aoAbrirNoEditor: (t: Topico) => void;
  aoAjustes: () => void;
}

type Situacao = "novo" | "visto" | "andamento" | "completo";
const ROTULO: Record<Situacao, string> = { novo: "não começado", visto: "aula aberta", andamento: "em andamento", completo: "completo" };
const guardado = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const guardar = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* sem armazenamento */ } };
const normal = (s: string) => s.replace(/\r/g, "").replace(/[ \t]+$/gm, "").trim();

export function Academy(p: Props) {
  const [estado, setEstado] = useState<EstadoAcademy>({ itens: [], favoritos: [] });
  const recarregar = () => api.academyEstado().then(setEstado).catch((e) => p.avisar("erro", erroTexto(e)));
  useEffect(() => { recarregar(); }, []);
  const itens = useMemo(() => new Map(estado.itens.map((i) => [i.item, i])), [estado]);
  const favs = useMemo(() => new Set(estado.favoritos), [estado]);

  const [q, setQ] = useState("");
  const [soFav, setSoFav] = useState(false);
  const [sel, setSel] = useState(() => (topicoPorId(guardado("academy.topico") ?? "") ?? TOPICOS[0]).id);
  const [aba, setAba] = useState<"aula" | "exercicios">(() => (guardado("academy.aba") === "exercicios" ? "exercicios" : "aula"));
  const topico = topicoPorId(sel) ?? TOPICOS[0];

  useEffect(() => {
    guardar("academy.topico", topico.id);
    api.academyMarcar(topico.id, topico.versao, "visto").then(recarregar).catch(() => {});
  }, [topico.id]);
  useEffect(() => guardar("academy.aba", aba), [aba]);

  const feitos = (t: Topico) => t.exercicios.filter((e) => itens.get(e.id)?.estado === "concluido").length;
  const situacao = (t: Topico): Situacao => {
    const f = feitos(t), lida = itens.get(t.id)?.estado === "concluido";
    if (f === t.exercicios.length && lida) return "completo";
    if (f > 0 || lida || t.exercicios.some((e) => itens.has(e.id))) return "andamento";
    return itens.has(t.id) ? "visto" : "novo";
  };
  const favoritar = async (id: string) => {
    await api.academyFavorito(id, !favs.has(id)).catch((e) => p.avisar("erro", erroTexto(e)));
    recarregar();
  };
  const abrir = (id: string, a: "aula" | "exercicios" = "aula") => { setSel(id); setAba(a); };

  const resultados = q.trim() ? buscar(q) : null;
  const totalEx = TOPICOS.reduce((n, t) => n + t.exercicios.length, 0);
  const totalFeitos = TOPICOS.reduce((n, t) => n + feitos(t), 0);

  const linha = (t: Topico) => {
    const s = situacao(t);
    return (
      <li key={t.id}>
        <button className={`cat-topico ${t.id === topico.id ? "on" : ""}`} onClick={() => abrir(t.id)} aria-current={t.id === topico.id}>
          <i className={`cat-pt cat-pt--${s}`} title={ROTULO[s]} />
          <span className="cat-topico__txt"><b>{t.titulo}</b><small>{t.minutos} min · {feitos(t)}/{t.exercicios.length} exercícios</small></span>
          {favs.has(t.id) && <Icone nome="estrela" classe="cat-fav" />}
        </button>
      </li>
    );
  };

  return (
    <>
      <aside className="lateral academy-cat" aria-label="Catálogo da Academy">
        <div className="cat-busca">
          <Icone nome="buscar" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar assunto, erro ou método" aria-label="Buscar na Academy" />
          {q && <button onClick={() => setQ("")} aria-label="Limpar busca">×</button>}
        </div>
        <div className="cat-filtros" role="group" aria-label="Filtro">
          <button aria-pressed={!soFav} className={!soFav ? "on" : ""} onClick={() => setSoFav(false)}>Todos</button>
          <button aria-pressed={soFav} className={soFav ? "on" : ""} onClick={() => setSoFav(true)}><Icone nome="estrela" /> Favoritos {favs.size > 0 && <i>{favs.size}</i>}</button>
        </div>
        <div className="cat-geral">
          <span>{totalFeitos} de {totalEx} exercícios</span>
          <div className="barra"><i style={{ ["--v" as string]: totalEx ? totalFeitos / totalEx : 0 }} /></div>
        </div>

        {resultados ? (
          <>
            <p className="painel-rotulo">RESULTADOS <span>{resultados.length}</span></p>
            {resultados.length ? <ul className="cat-lista">{resultados.filter((t) => !soFav || favs.has(t.id)).map(linha)}</ul> : <p className="vazio">Nada encontrado para "{q}".</p>}
          </>
        ) : ACADEMY.modulos.map((m) => {
          const lista = m.topicos.filter((t) => !soFav || favs.has(t.id));
          if (!lista.length) return null;
          const f = m.topicos.reduce((n, t) => n + feitos(t), 0), tot = m.topicos.reduce((n, t) => n + t.exercicios.length, 0);
          return (
            <section key={m.id} className="cat-modulo">
              <p className="painel-rotulo">{m.titulo.toUpperCase()} <span>{f}/{tot}</span></p>
              <ul className="cat-lista">{lista.map(linha)}</ul>
            </section>
          );
        })}
        {soFav && !favs.size && <p className="vazio">Marque a estrela de um assunto para ele aparecer aqui.</p>}
        <p className="cat-rodape">Trilha livre: comece por onde quiser. O progresso fica salvo no seu computador. Próximos módulos: entrada e decisão, repetição e métodos.</p>
      </aside>

      <main className="aula" aria-label={`Aula: ${topico.titulo}`}>
        <header className="aula__topo">
          <div className="aula__trilha">
            <span>{ACADEMY.modulos.find((m) => m.id === topico.modulo)?.titulo}</span>
            <span className={`cat-chip cat-chip--${situacao(topico)}`}>{ROTULO[situacao(topico)]}</span>
          </div>
          <div className="aula__titulo">
            <h1>{topico.titulo}</h1>
            <button className={`aula__fav ${favs.has(topico.id) ? "on" : ""}`} onClick={() => favoritar(topico.id)} aria-pressed={favs.has(topico.id)} title={favs.has(topico.id) ? "Tirar dos favoritos" : "Favoritar"}>
              <Icone nome="estrela" />
            </button>
          </div>
          <p className="aula__resumo">{topico.resumo}</p>
          {topico.prereq.length > 0 && (
            <p className="aula__prereq">Recomendado antes: {topico.prereq.map((id, i) => {
              const t = topicoPorId(id); if (!t) return null;
              return <span key={id}>{i > 0 && ", "}<button className="link" onClick={() => abrir(id)}>{t.titulo}</button>{situacao(t) === "completo" ? " ✓" : ""}</span>;
            })}</p>
          )}
          <div className="aula__abas" role="tablist">
            <button role="tab" aria-selected={aba === "aula"} onClick={() => setAba("aula")}><Icone nome="livro" /> Aula <small>{topico.minutos} min</small></button>
            <button role="tab" aria-selected={aba === "exercicios"} onClick={() => setAba("exercicios")}><Icone nome="testar" /> Exercícios <small>{feitos(topico)}/{topico.exercicios.length}</small></button>
          </div>
        </header>

        {aba === "aula" ? (
          <Aula t={topico} lida={itens.get(topico.id)?.estado === "concluido"} aoAbrirNoEditor={() => p.aoAbrirNoEditor(topico)} avisar={p.avisar}
            aoLida={async () => { await api.academyMarcar(topico.id, topico.versao, "concluido"); recarregar(); p.aoJJ("concorda", "Aula marcada como lida. Agora é praticar: três exercícios, do fácil ao desafio.", 3000); setAba("exercicios"); }}
            proximo={TOPICOS[TOPICOS.indexOf(topico) + 1] ?? null} aoProximo={(id) => abrir(id)} />
        ) : (
          <Exercicios key={topico.id} t={topico} itens={itens} jdk={p.jdk} fonte={p.fonte} avisar={p.avisar} aoJJ={p.aoJJ} aoComemorar={p.aoComemorar} aoAjustes={p.aoAjustes}
            aoMudou={recarregar} proximo={TOPICOS[TOPICOS.indexOf(topico) + 1] ?? null} aoProximo={(id) => abrir(id)} />
        )}
      </main>
    </>
  );
}

/* ---------------- código colorido (mesmo tema do editor) ---------------- */

function Codigo({ texto, lang = "java", className = "" }: { texto: string; lang?: string; className?: string }) {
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
function Md({ texto, className = "" }: { texto: string; className?: string }) {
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

function copiar(texto: string, avisar: Props["avisar"]) {
  navigator.clipboard.writeText(texto).then(() => avisar("ok", "Copiado.")).catch(() => avisar("erro", "Não consegui copiar."));
}

/* ---------------- fluxograma ---------------- */

function Fluxo({ nos }: { nos: NoFluxo[] }) {
  return (
    <ol className="fluxo" aria-label="Fluxograma">
      {nos.map((n, i) => (
        <li key={i} className={`fluxo__no fluxo__no--${n.tipo}`}>
          <span className="fluxo__forma">{n.texto}</span>
          {n.tipo === "decisao" && (n.sim || n.nao) && (
            <span className="fluxo__ramos">
              {n.sim && n.sim !== "segue" && <span className="fluxo__ramo fluxo__ramo--sim"><b>sim</b> {n.sim}</span>}
              {n.sim === "segue" && <span className="fluxo__ramo fluxo__ramo--sim"><b>sim</b> continua abaixo</span>}
              {n.nao && n.nao !== "segue" && <span className="fluxo__ramo fluxo__ramo--nao"><b>não</b> {n.nao}</span>}
              {n.nao === "segue" && <span className="fluxo__ramo fluxo__ramo--nao"><b>não</b> continua abaixo</span>}
            </span>
          )}
        </li>
      ))}
    </ol>
  );
}

/* ---------------- aula ---------------- */

function Aula({ t, lida, aoLida, aoAbrirNoEditor, avisar, proximo, aoProximo }: {
  t: Topico; lida: boolean; aoLida: () => void; aoAbrirNoEditor: () => void; avisar: Props["avisar"]; proximo: Topico | null; aoProximo: (id: string) => void;
}) {
  const corpo = useRef<HTMLDivElement>(null);
  useEffect(() => { corpo.current?.scrollTo({ top: 0 }); }, [t.id]);
  return (
    <div className="aula__corpo" ref={corpo}>
      <section className="aula__secao">
        <h2 className="aula__h"><Icone nome="livro" /> Teoria</h2>
        <Md texto={t.teoria} />
      </section>

      <section className="aula__secao">
        <h2 className="aula__h"><Icone nome="codigo" /> Se você vem do JavaScript</h2>
        <p className="aula__texto">{t.analogiaJs.texto}</p>
        <div className="analogia">
          <figure><figcaption>JavaScript</figcaption><Codigo texto={t.analogiaJs.js} lang="javascript" /></figure>
          <figure><figcaption>Java</figcaption><Codigo texto={t.analogiaJs.java} /></figure>
        </div>
      </section>

      <section className="aula__secao">
        <h2 className="aula__h"><Icone nome="mapa" /> Fluxograma</h2>
        <Fluxo nos={t.fluxograma} />
      </section>

      <section className="aula__secao">
        <div className="aula__h-linha">
          <h2 className="aula__h"><Icone nome="play" /> Exemplo completo</h2>
          <span className="aula__acoes">
            <button className="botao" onClick={() => copiar(t.exemplo, avisar)}><Icone nome="copiar" /> Copiar</button>
            <button className="botao botao--verde" onClick={aoAbrirNoEditor} title="Cria uma cópia em Documentos/Praxis CK/Academy; o exemplo original não muda"><Icone nome="pasta" /> Abrir no editor</button>
          </span>
        </div>
        <Codigo texto={t.exemplo} className="cod--grande" />
        {t.exemploEntrada && <p className="aula__nota">Este exemplo lê do teclado: ao executar, digite no campo stdin do terminal (por exemplo: <code>{t.exemploEntrada.trim()}</code>).</p>}
      </section>

      <section className="aula__secao">
        <h2 className="aula__h"><Icone nome="alerta" /> Erros comuns</h2>
        <div className="erros-comuns">
          {t.erros.map((e) => (
            <article key={e.titulo} className="erro-comum">
              <h3>{e.titulo}</h3>
              <Codigo texto={e.codigo} />
              <p><b>Por quê:</b> {e.porque}</p>
              <p><b>Como corrigir:</b> {e.correcao}</p>
            </article>
          ))}
        </div>
      </section>

      <footer className="aula__fim">
        {lida ? <span className="aula__lida"><Icone nome="check" /> Aula lida</span>
          : <button className="botao botao--verde" onClick={aoLida}><Icone nome="check" /> Marcar aula como lida e praticar</button>}
        {proximo && <button className="botao" onClick={() => aoProximo(proximo.id)}>Próximo assunto: {proximo.titulo} <Icone nome="seta" /></button>}
      </footer>
    </div>
  );
}

/* ---------------- exercícios ---------------- */

interface Resultado { ex: string; r: Avaliacao; codigo: string }

function Exercicios(p: {
  t: Topico; itens: Map<string, { estado: string; tentativas: number }>; jdk: string; fonte: number; avisar: Props["avisar"]; aoJJ: Props["aoJJ"]; aoComemorar: Props["aoComemorar"];
  aoAjustes: () => void; aoMudou: () => void; proximo: Topico | null; aoProximo: (id: string) => void;
}) {
  const { t } = p;
  // abre no primeiro exercício ainda não resolvido
  const [i, setI] = useState(() => { const k = t.exercicios.findIndex((e) => p.itens.get(e.id)?.estado !== "concluido"); return k < 0 ? 0 : k; });
  const ex = t.exercicios[i];
  const [dicas, setDicas] = useState<Record<string, number>>({});
  const [verSolucao, setVerSolucao] = useState<Record<string, boolean>>({});
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [testando, setTestando] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const modelos = useRef(new Map<string, monaco.editor.ITextModel>());
  const salvar = useRef<number | undefined>(undefined);
  const testarRef = useRef<() => void>(() => {});

  // editor: um só, trocando o modelo por exercício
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

  const item = p.itens.get(ex.id);
  const tentou = (item?.tentativas ?? 0) > 0;
  const nDicas = dicas[ex.id] ?? 0;
  const res = resultado?.ex === ex.id ? resultado.r : null;

  const testar = async () => {
    const m = modelos.current.get(ex.id);
    if (!m || testando) return;
    if (!p.jdk) { p.avisar("erro", "Escolha um JDK em Ajustes > Java para testar."); p.aoAjustes(); return; }
    const codigo = m.getValue();
    const alterado = normal(codigo) !== normal(ex.inicial);
    const jaFeito = item?.estado === "concluido";
    setTestando(true);
    p.aoJJ("processando", `Compilando e rodando ${ex.casos.length} casos de teste…`);
    try {
      const r = await api.academyTestar({ exercicio: ex.id, versao: ex.versao, codigo, jdkHome: p.jdk, casos: ex.casos, comparador: ex.comparador, alterado });
      setResultado({ ex: ex.id, r, codigo });
      monaco.editor.setModelMarkers(m, "academy", r.diagnosticos.map((d) => ({
        startLineNumber: d.linha, endLineNumber: d.linha, startColumn: d.coluna ?? 1, endColumn: d.coluna ? d.coluna + 1 : m.getLineMaxColumn(Math.min(d.linha, m.getLineCount())),
        message: d.explicacao ? `${d.mensagem}\n\nJ.J: ${d.explicacao}` : d.mensagem, severity: monaco.MarkerSeverity.Error,
      })));
      if (r.diagnosticos[0]) editor.current?.revealLineInCenterIfOutsideViewport(r.diagnosticos[0].linha);
      p.aoMudou();
      switch (r.categoria) {
        case "aprovado":
          if (!jaFeito && alterado) { p.aoComemorar(`${ex.titulo}: resolvido!`); p.aoJJ("conclusao", `${ex.casos.some((c) => c.oculto) ? "Passou em todos os casos, inclusive os ocultos." : "Saída certinha."} ${i < t.exercicios.length - 1 ? "Bora para o próximo?" : "Assunto dominado!"}`, 5000); }
          else p.aoJJ("acerto", alterado ? "Passou de novo. Continua certinho." : "O código inicial já passa? Então escreva a sua versão: só conta tentativa quando você muda o código.", 3500);
          break;
        case "compilacao": p.aoJJ("erro", `Não compilou. ${r.explicacao ?? r.mensagem} Passe o mouse no sublinhado vermelho.`); break;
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

  const restaurar = () => {
    const m = modelos.current.get(ex.id);
    if (!m) return;
    m.pushEditOperations([], [{ range: m.getFullModelRange(), text: ex.inicial }], () => null); // Ctrl+Z desfaz
    p.avisar("info", "Código inicial de volta (Ctrl+Z desfaz).");
  };
  const pedirDica = () => {
    const n = Math.min(ex.dicas.length, nDicas + 1);
    setDicas((d) => ({ ...d, [ex.id]: n }));
    p.aoJJ("explicando", `Dica ${n}: ${ex.dicas[n - 1]}`, 6000);
  };

  return (
    <div className="exs">
      <nav className="exs__lista" aria-label="Exercícios do assunto">
        {t.exercicios.map((e, k) => {
          const st = p.itens.get(e.id);
          return (
            <button key={e.id} className={`exs__item ${k === i ? "on" : ""} ${st?.estado === "concluido" ? "feito" : ""}`} onClick={() => setI(k)} aria-current={k === i}>
              <span className={`dif dif--${e.dificuldade}`}>{NOME_DIFICULDADE[e.dificuldade]}</span>
              <b>{e.titulo}</b>
              <small>{st?.estado === "concluido" ? "resolvido" : st?.tentativas ? `${st.tentativas} tentativa${st.tentativas > 1 ? "s" : ""}` : "novo"}</small>
              {st?.estado === "concluido" && <Icone nome="check" classe="exs__ok" />}
            </button>
          );
        })}
      </nav>

      <div className="exs__area">
        <section className="exs__enunciado">
          <Md texto={ex.enunciado} />
          {ex.casos.some((c) => !c.oculto && c.entrada) && (
            <div className="exs__exemplos">
              {ex.casos.filter((c) => !c.oculto).map((c, k) => (
                <div key={k} className="exs__exemplo"><span>entrada</span><pre>{c.entrada.trim() || "(nenhuma)"}</pre><span>saída</span><pre>{c.saida.trim()}</pre></div>
              ))}
            </div>
          )}
          <p className="exs__regras">{ex.casos.filter((c) => !c.oculto).length} caso{ex.casos.filter((c) => !c.oculto).length > 1 ? "s" : ""} público{ex.casos.filter((c) => !c.oculto).length > 1 ? "s" : ""}{ex.casos.some((c) => c.oculto) ? ` e ${ex.casos.filter((c) => c.oculto).length} oculto${ex.casos.filter((c) => c.oculto).length > 1 ? "s" : ""}` : ""} · {ex.comparador === "exato" ? "saída exata" : "o teste olha o fim de cada linha (pode imprimir perguntas antes)"} · 15 s por caso · tentativas ilimitadas</p>
        </section>

        <div className="exs__editor">
          <div className="exs__barra">
            <span className="exs__arquivo"><i className="ic-java" /> Main.java</span>
            <span className="exs__espaco" />
            <button className="botao" onClick={restaurar} title="Volta ao código inicial do exercício"><Icone nome="seta" /> Inicial</button>
            <button className="botao" onClick={pedirDica} disabled={nDicas >= ex.dicas.length}><Icone nome="lampada" /> Dica {Math.min(nDicas + 1, ex.dicas.length)}/{ex.dicas.length}</button>
            <button className="botao" disabled={!tentou} onClick={() => setVerSolucao((v) => ({ ...v, [ex.id]: !v[ex.id] }))}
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
        {res?.categoria === "aprovado" && (
          <div className="exs__seguir">
            {i < t.exercicios.length - 1 ? <button className="botao botao--verde" onClick={() => setI(i + 1)}>Próximo exercício: {t.exercicios[i + 1].titulo} <Icone nome="seta" /></button>
              : p.proximo && <button className="botao botao--verde" onClick={() => p.aoProximo(p.proximo!.id)}>Próximo assunto: {p.proximo.titulo} <Icone nome="seta" /></button>}
          </div>
        )}

        {verSolucao[ex.id] && tentou && (
          <section className="exs__solucao">
            <div className="aula__h-linha">
              <h3><Icone nome="livro" /> Solução comentada</h3>
              <button className="botao" onClick={() => copiar(ex.solucao, p.avisar)}><Icone nome="copiar" /> Copiar</button>
            </div>
            <p>{ex.solucaoComentario}</p>
            <Codigo texto={ex.solucao} />
            <p className="aula__nota">Existe mais de uma resposta certa: se a sua passou nos testes, ela vale.</p>
          </section>
        )}
      </div>
    </div>
  );
}

const TITULO_CAT: Record<Avaliacao["categoria"], string> = {
  aprovado: "Aprovado", compilacao: "Erro de compilação", execucao: "Erro em execução", tempo: "Tempo esgotado", saida: "Saída diferente", config: "Falta configurar",
};

function Painel({ r }: { r: Avaliacao }) {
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

