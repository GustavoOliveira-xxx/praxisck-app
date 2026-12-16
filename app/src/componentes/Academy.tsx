// Tela Aprender (Academy, M3 etapa 1): catálogo com busca e favoritos, aula
// (teoria, analogia com JS, fluxograma, exemplo, erros comuns) e exercícios
// com Testar, dicas graduais e solução comentada depois de uma tentativa real.
import { useEffect, useMemo, useRef, useState } from "react";
import { Visualizador } from "./Visualizador";
import { api, erroTexto, type EstadoAcademy } from "../api";
import { ACADEMY, NOME_DIFICULDADE, TOPICOS, buscar, topicoPorId, type Topico } from "../academy";
import { Icone } from "./base";
import { Codigo, Fluxo, Md, PainelPratica, copiar } from "./Pratica";
import "../academy.css";

interface Props {
  jdk: string;
  fonte: number;
  avisar: (t: "ok" | "erro" | "info", s: string) => void;
  aoJJ: (estado: string, fala: string, ms?: number) => void;
  aoComemorar: (frase: string) => void;
  aoAbrirNoEditor: (t: Topico) => void;
  /** abre Notas com uma nota nova ligada a esta aula */
  aoAnotar?: (t: Topico) => void;
  aoAjustes: () => void;
}

type Situacao = "novo" | "visto" | "andamento" | "completo";
const ROTULO: Record<Situacao, string> = { novo: "não começado", visto: "aula aberta", andamento: "em andamento", completo: "completo" };
const guardado = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const guardar = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* sem armazenamento */ } };

export function Academy(p: Props) {
  const [estado, setEstado] = useState<EstadoAcademy>({ itens: [], favoritos: [], solucoes: [] });
  const recarregar = () => api.academyEstado().then(setEstado).catch((e) => p.avisar("erro", erroTexto(e)));
  useEffect(() => { recarregar(); }, []);
  const itens = useMemo(() => new Map(estado.itens.map((i) => [i.item, i])), [estado]);
  const favs = useMemo(() => new Set(estado.favoritos), [estado]);
  const solucoes = useMemo(() => new Set(estado.solucoes), [estado]);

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
        <p className="cat-rodape">Trilha livre: comece por onde quiser. O progresso fica salvo no seu computador.</p>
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
            {p.aoAnotar && <button className="botao aula__anotar" onClick={() => p.aoAnotar!(topico)} title="Nota nova ligada a esta aula"><Icone nome="notas" /> Anotar</button>}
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
          <Aula t={topico} lida={itens.get(topico.id)?.estado === "concluido"} aoAbrirNoEditor={() => p.aoAbrirNoEditor(topico)} avisar={p.avisar} jdk={p.jdk} aoAjustes={p.aoAjustes}
            aoLida={async () => { await api.academyMarcar(topico.id, topico.versao, "concluido"); recarregar(); p.aoJJ("concorda", "Aula marcada como lida. Agora é praticar: três exercícios, do fácil ao desafio.", 3000); setAba("exercicios"); }}
            proximo={TOPICOS[TOPICOS.indexOf(topico) + 1] ?? null} aoProximo={(id) => abrir(id)} />
        ) : (
          <Exercicios key={topico.id} t={topico} itens={itens} solucoes={solucoes} jdk={p.jdk} fonte={p.fonte} avisar={p.avisar} aoJJ={p.aoJJ} aoComemorar={p.aoComemorar} aoAjustes={p.aoAjustes}
            aoMudou={recarregar} proximo={TOPICOS[TOPICOS.indexOf(topico) + 1] ?? null} aoProximo={(id) => abrir(id)} />
        )}
      </main>
    </>
  );
}

/* ---------------- aula ---------------- */

function Aula({ t, lida, aoLida, aoAbrirNoEditor, avisar, proximo, aoProximo, jdk, aoAjustes }: {
  t: Topico; lida: boolean; aoLida: () => void; aoAbrirNoEditor: () => void; avisar: Props["avisar"]; proximo: Topico | null; aoProximo: (id: string) => void; jdk: string; aoAjustes: () => void;
}) {
  const corpo = useRef<HTMLDivElement>(null);
  const [passoAPasso, setPassoAPasso] = useState(false);
  useEffect(() => { corpo.current?.scrollTo({ top: 0 }); setPassoAPasso(false); }, [t.id]);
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
            <button className="botao" aria-expanded={passoAPasso} onClick={() => setPassoAPasso((v) => !v)}><Icone nome="radar" /> {passoAPasso ? "Fechar passo a passo" : "Passo a passo"}</button>
            <button className="botao" onClick={() => copiar(t.exemplo, avisar)}><Icone nome="copiar" /> Copiar</button>
            <button className="botao botao--verde" onClick={aoAbrirNoEditor} title="Cria uma cópia em Documentos/Praxis CK/Academy; o exemplo original não muda"><Icone nome="pasta" /> Abrir no editor</button>
          </span>
        </div>
        {passoAPasso && <Visualizador topico={t.id} codigo={t.exemplo} jdk={jdk} aoAjustes={aoAjustes} />}
        {!passoAPasso && <Codigo texto={t.exemplo} className="cod--grande" />}
        {!passoAPasso && t.exemploEntrada && <p className="aula__nota">Este exemplo lê do teclado: ao executar, digite no campo stdin do terminal (por exemplo: <code>{t.exemploEntrada.trim()}</code>).</p>}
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

function Exercicios(p: {
  t: Topico; itens: Map<string, { estado: string; tentativas: number }>; solucoes: Set<string>; jdk: string; fonte: number; avisar: Props["avisar"]; aoJJ: Props["aoJJ"]; aoComemorar: Props["aoComemorar"];
  aoAjustes: () => void; aoMudou: () => void; proximo: Topico | null; aoProximo: (id: string) => void;
}) {
  const { t } = p;
  // abre no primeiro exercício ainda não resolvido
  const [i, setI] = useState(() => { const k = t.exercicios.findIndex((e) => p.itens.get(e.id)?.estado !== "concluido"); return k < 0 ? 0 : k; });
  const ex = t.exercicios[i];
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
      <PainelPratica ex={ex} item={p.itens.get(ex.id)} solucaoVista={p.solucoes.has(ex.id)} jdk={p.jdk} fonte={p.fonte} avisar={p.avisar} aoJJ={p.aoJJ}
        aoComemorar={p.aoComemorar} aoAjustes={p.aoAjustes} aoMudou={p.aoMudou}
        depoisDeAprovar={i < t.exercicios.length - 1 ? "Bora para o próximo?" : "Assunto dominado!"}
        seguir={i < t.exercicios.length - 1 ? <button className="botao botao--verde" onClick={() => setI(i + 1)}>Próximo exercício: {t.exercicios[i + 1].titulo} <Icone nome="seta" /></button>
          : p.proximo && <button className="botao botao--verde" onClick={() => p.aoProximo(p.proximo!.id)}>Próximo assunto: {p.proximo.titulo} <Icone nome="seta" /></button>} />
    </div>
  );
}
