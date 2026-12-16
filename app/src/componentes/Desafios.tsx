// Tela Desafios (M4): desafios filtráveis por módulo, dificuldade e competência
// (RF-040) e a calculadora guiada em 5 missões (RF-033, RF-045). Usa o mesmo
// avaliador e o mesmo painel de prática da Academy.
import { useEffect, useMemo, useState } from "react";
import { api, erroTexto, type EstadoAcademy } from "../api";
import { ACADEMY, NOME_DIFICULDADE } from "../academy";
import { CALCULADORA, DESAFIOS, type Desafio, type Missao } from "../praticas";
import { Icone } from "./base";
import { Fluxo, Md, PainelPratica, type Avisar, type FalarJJ } from "./Pratica";
import "../academy.css";

interface Props {
  jdk: string;
  fonte: number;
  avisar: Avisar;
  aoJJ: FalarJJ;
  aoComemorar: (frase: string) => void;
  aoAjustes: () => void;
  aoSalvarProjeto: (nome: string, codigo: string) => void;
}

const guardado = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const guardar = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* sem armazenamento */ } };
const nomeModulo = (id: string) => ACADEMY.modulos.find((m) => m.id === id)?.titulo.replace(/^Módulo \d+: /, "") ?? id;
const MODULOS = [...new Set(DESAFIOS.lista.map((d) => d.modulo))];

export function Desafios(p: Props) {
  const [estado, setEstado] = useState<EstadoAcademy>({ itens: [], favoritos: [], solucoes: [] });
  const recarregar = () => api.academyEstado().then(setEstado).catch((e) => p.avisar("erro", erroTexto(e)));
  useEffect(() => { recarregar(); }, []);
  const itens = useMemo(() => new Map(estado.itens.map((i) => [i.item, i])), [estado]);
  const solucoes = useMemo(() => new Set(estado.solucoes), [estado]);
  const feito = (id: string) => itens.get(id)?.estado === "concluido";

  const [aba, setAba] = useState<"desafios" | "calculadora">(() => (guardado("desafios.aba") === "calculadora" ? "calculadora" : "desafios"));
  useEffect(() => guardar("desafios.aba", aba), [aba]);

  // ---------- desafios ----------
  const [modulo, setModulo] = useState("");
  const [dif, setDif] = useState("");
  const [comp, setComp] = useState("");
  const [pendentes, setPendentes] = useState(false);
  const [sel, setSel] = useState(() => guardado("desafios.sel") ?? DESAFIOS.lista[0].id);
  useEffect(() => guardar("desafios.sel", sel), [sel]);
  const filtrados = DESAFIOS.lista.filter((d) => (!modulo || d.modulo === modulo) && (!dif || d.dificuldade === dif) && (!comp || d.competencias.includes(comp)) && (!pendentes || !feito(d.id)));
  const desafio = DESAFIOS.lista.find((d) => d.id === sel) ?? DESAFIOS.lista[0];
  const nDesafios = DESAFIOS.lista.filter((d) => feito(d.id)).length;

  // ---------- missões ----------
  const missoes = CALCULADORA.missoes;
  const [mSel, setMSel] = useState(() => guardado("missao.sel") ?? (missoes.find((m) => !feito(m.id)) ?? missoes[0]).id);
  useEffect(() => guardar("missao.sel", mSel), [mSel]);
  const missao = missoes.find((m) => m.id === mSel) ?? missoes[0];
  const nMissoes = missoes.filter((m) => feito(m.id)).length;
  const concluida = nMissoes === missoes.length;

  const marcador = (id: string) => (feito(id) ? "completo" : itens.get(id)?.tentativas ? "andamento" : "novo");

  return (
    <>
      <aside className="lateral academy-cat" aria-label="Desafios e missões">
        <div className="cat-filtros" role="tablist" aria-label="Tipo">
          <button role="tab" aria-selected={aba === "desafios"} className={aba === "desafios" ? "on" : ""} onClick={() => setAba("desafios")}><Icone nome="desafios" /> Desafios</button>
          <button role="tab" aria-selected={aba === "calculadora"} className={aba === "calculadora" ? "on" : ""} onClick={() => setAba("calculadora")}><Icone nome="construir" /> Calculadora</button>
        </div>

        {aba === "desafios" ? (
          <>
            <div className="cat-geral">
              <span>{nDesafios} de {DESAFIOS.lista.length} desafios</span>
              <div className="barra"><i style={{ ["--v" as string]: nDesafios / DESAFIOS.lista.length }} /></div>
            </div>
            <div className="filtros">
              <label>Módulo
                <select value={modulo} onChange={(e) => setModulo(e.target.value)}>
                  <option value="">todos</option>
                  {MODULOS.map((m) => <option key={m} value={m}>{nomeModulo(m)}</option>)}
                </select>
              </label>
              <label>Competência
                <select value={comp} onChange={(e) => setComp(e.target.value)}>
                  <option value="">todas</option>
                  {Object.entries(DESAFIOS.competencias).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </label>
              <div className="filtros__dif" role="group" aria-label="Dificuldade">
                {(["", "facil", "medio", "desafio"] as const).map((d) => (
                  <button key={d} aria-pressed={dif === d} className={dif === d ? "on" : ""} onClick={() => setDif(d)}>{d ? NOME_DIFICULDADE[d] : "todas"}</button>
                ))}
              </div>
              <label className="filtros__chave"><input type="checkbox" className="chave" checked={pendentes} onChange={(e) => setPendentes(e.target.checked)} /> Só os não resolvidos</label>
            </div>
            <p className="painel-rotulo">RESULTADOS <span>{filtrados.length}</span></p>
            {filtrados.length ? (
              <ul className="cat-lista">
                {filtrados.map((d) => (
                  <li key={d.id}>
                    <button className={`cat-topico ${d.id === desafio.id ? "on" : ""}`} onClick={() => setSel(d.id)} aria-current={d.id === desafio.id}>
                      <i className={`cat-pt cat-pt--${marcador(d.id)}`} />
                      <span className="cat-topico__txt"><b>{d.titulo}</b><small>{NOME_DIFICULDADE[d.dificuldade]} · {nomeModulo(d.modulo)}</small></span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : <p className="vazio">Nenhum desafio com esses filtros.</p>}
          </>
        ) : (
          <>
            <div className="cat-geral">
              <span>{nMissoes} de {missoes.length} missões</span>
              <div className="barra"><i style={{ ["--v" as string]: nMissoes / missoes.length }} /></div>
            </div>
            <p className="painel-rotulo">{CALCULADORA.titulo.toUpperCase()}</p>
            <ol className="cat-lista missoes">
              {missoes.map((m) => (
                <li key={m.id}>
                  <button className={`cat-topico ${m.id === missao.id ? "on" : ""}`} onClick={() => setMSel(m.id)} aria-current={m.id === missao.id}>
                    <i className={`cat-pt cat-pt--${marcador(m.id)}`} />
                    <span className="cat-topico__txt"><b>{m.numero}. {m.titulo}</b><small>{feito(m.id) ? "concluída" : itens.get(m.id)?.tentativas ? `${itens.get(m.id)!.tentativas} tentativa(s)` : "não começada"}</small></span>
                  </button>
                </li>
              ))}
            </ol>
            {concluida && <p className="cat-rodape"><Icone nome="check" /> Projeto concluído. Veja o fechamento na missão 5.</p>}
            <p className="cat-rodape">As missões são independentes: dá para começar por qualquer uma. Cada uma começa do ponto em que a anterior termina.</p>
          </>
        )}
      </aside>

      <main className="aula" aria-label={aba === "desafios" ? `Desafio: ${desafio.titulo}` : `Missão: ${missao.titulo}`}>
        {aba === "desafios"
          ? <TelaDesafio key={desafio.id} d={desafio} {...p} item={itens.get(desafio.id)} solucaoVista={solucoes.has(desafio.id)} aoMudou={recarregar}
              proximo={filtrados[filtrados.indexOf(desafio) + 1] ?? null} aoProximo={setSel} />
          : <TelaMissao key={missao.id} m={missao} {...p} item={itens.get(missao.id)} solucaoVista={solucoes.has(missao.id)} aoMudou={recarregar}
              anterior={missoes[missao.numero - 2] ?? null} proxima={missoes[missao.numero] ?? null} aoIr={setMSel} concluida={concluida} />}
      </main>
    </>
  );
}

type Comum = Props & { item: { estado: string; tentativas: number } | undefined; solucaoVista: boolean; aoMudou: () => void };

function TelaDesafio({ d, proximo, aoProximo, ...p }: Comum & { d: Desafio; proximo: Desafio | null; aoProximo: (id: string) => void }) {
  const feito = p.item?.estado === "concluido";
  return (
    <>
      <header className="aula__topo">
        <div className="aula__trilha">
          <span>{nomeModulo(d.modulo).toUpperCase()}</span>
          <span className={`dif dif--${d.dificuldade}`}>{NOME_DIFICULDADE[d.dificuldade]}</span>
          {feito && <span className="cat-chip cat-chip--completo">resolvido</span>}
          {p.solucaoVista && <span className="cat-chip">solução consultada</span>}
        </div>
        <div className="aula__titulo"><h1>{d.titulo}</h1></div>
        <p className="aula__resumo">{d.resumo}</p>
        <p className="aula__prereq">Competências: {d.competencias.map((c) => DESAFIOS.competencias[c]).join(", ")}</p>
      </header>
      <div className="aula__corpo aula__corpo--pratica">
        <PainelPratica ex={d} item={p.item} solucaoVista={p.solucaoVista} jdk={p.jdk} fonte={p.fonte} avisar={p.avisar} aoJJ={p.aoJJ} aoComemorar={p.aoComemorar}
          aoAjustes={p.aoAjustes} aoMudou={p.aoMudou} depoisDeAprovar={proximo ? "Tem mais desafio na lista." : "Desafio vencido!"}
          antes={<section className="restricoes"><b><Icone nome="alerta" /> Restrições</b><ul>{d.restricoes.map((r) => <li key={r}>{r}</li>)}</ul></section>}
          seguir={proximo && <button className="botao botao--verde" onClick={() => aoProximo(proximo.id)}>Próximo desafio: {proximo.titulo} <Icone nome="seta" /></button>} />
      </div>
    </>
  );
}

function Checklist({ m }: { m: Missao }) {
  const chave = `missao.check.${m.id}.v${m.versao}`;
  const [marcados, setMarcados] = useState<number[]>(() => { try { return JSON.parse(guardado(chave) ?? "[]"); } catch { return []; } });
  const alternar = (i: number) => {
    const v = marcados.includes(i) ? marcados.filter((x) => x !== i) : [...marcados, i];
    setMarcados(v);
    guardar(chave, JSON.stringify(v));
  };
  return (
    <section className="checklist" aria-label="Checklist da missão">
      <b><Icone nome="check" /> Checklist <small>{marcados.length}/{m.checklist.length}</small></b>
      <ul>
        {m.checklist.map((c, i) => (
          <li key={i}><label><input type="checkbox" checked={marcados.includes(i)} onChange={() => alternar(i)} /> {c}</label></li>
        ))}
      </ul>
      <small className="checklist__nota">O checklist é seu, para revisar. Quem decide se a missão passou são os testes.</small>
    </section>
  );
}

function TelaMissao({ m, anterior, proxima, aoIr, concluida, ...p }: Comum & { m: Missao; anterior: Missao | null; proxima: Missao | null; aoIr: (id: string) => void; concluida: boolean }) {
  const [aba, setAba] = useState<"briefing" | "codigo">(() => (p.item ? "codigo" : "briefing"));
  const feito = p.item?.estado === "concluido";
  const ultima = !proxima;
  const salvarProjeto = async () => {
    const meu = await api.academyRascunho(m.id).catch(() => null);
    p.aoSalvarProjeto("Calculadora", meu ?? m.solucao);
  };
  return (
    <>
      <header className="aula__topo">
        <div className="aula__trilha">
          <span>{CALCULADORA.titulo.toUpperCase()} · MISSÃO {m.numero} DE {CALCULADORA.missoes.length}</span>
          {feito && <span className="cat-chip cat-chip--completo">concluída</span>}
          {p.solucaoVista && <span className="cat-chip">solução consultada</span>}
        </div>
        <div className="aula__titulo"><h1>{m.titulo}</h1></div>
        <p className="aula__resumo">{m.resumo}</p>
        <div className="aula__abas" role="tablist">
          <button role="tab" aria-selected={aba === "briefing"} onClick={() => setAba("briefing")}><Icone nome="livro" /> Briefing</button>
          <button role="tab" aria-selected={aba === "codigo"} onClick={() => setAba("codigo")}><Icone nome="testar" /> Código e testes</button>
        </div>
      </header>

      {aba === "briefing" ? (
        <div className="aula__corpo">
          <section className="aula__secao"><Md texto={m.introducao} /></section>
          <section className="aula__secao">
            <h2 className="aula__h"><Icone nome="mapa" /> Fluxo antes do código</h2>
            <Fluxo nos={m.fluxograma} />
          </section>
          <section className="aula__secao">
            <h2 className="aula__h"><Icone nome="testar" /> O que os testes conferem</h2>
            <Md texto={m.enunciado} />
          </section>
          <Checklist m={m} />
          <footer className="aula__fim">
            <button className="botao botao--verde" onClick={() => setAba("codigo")}>Ir para o código <Icone nome="seta" /></button>
          </footer>
        </div>
      ) : (
        <div className="aula__corpo aula__corpo--pratica">
          <PainelPratica ex={m} item={p.item} solucaoVista={p.solucaoVista} jdk={p.jdk} fonte={p.fonte} avisar={p.avisar} aoJJ={p.aoJJ} aoComemorar={p.aoComemorar}
            aoAjustes={p.aoAjustes} aoMudou={p.aoMudou}
            depoisDeAprovar={ultima ? "Calculadora pronta! Dá para salvar como projeto." : `Missão ${m.numero} concluída. A próxima continua daqui.`}
            antes={<>
              {ultima && concluida && (
                <section className="conclusao">
                  <Md texto={CALCULADORA.conclusao} />
                  <div className="linha-botoes">
                    <button className="botao botao--verde" onClick={salvarProjeto} title="Cria uma pasta em Documentos/Praxis CK/Academy com o seu código desta missão"><Icone nome="pasta" /> Salvar como projeto</button>
                  </div>
                </section>
              )}
              <Checklist m={m} />
            </>}
            trazer={anterior ? {
              rotulo: `Meu código da missão ${anterior.numero}`,
              titulo: `Substitui o editor pelo código que você escreveu na missão ${anterior.numero} (Ctrl+Z desfaz)`,
              obter: () => api.academyRascunho(anterior.id),
              vazio: `Não há código seu salvo na missão ${anterior.numero}. O código inicial desta missão já parte de uma versão pronta dela.`,
            } : undefined}
            seguir={proxima ? <button className="botao botao--verde" onClick={() => aoIr(proxima.id)}>Missão {proxima.numero}: {proxima.titulo} <Icone nome="seta" /></button> : undefined} />
        </div>
      )}
    </>
  );
}
