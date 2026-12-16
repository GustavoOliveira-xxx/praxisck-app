// Tela Progresso (M4, RF-046/047/048): competências, missões, dificuldades,
// revisão sugerida e histórico de tentativas. Sem XP, ranking, moedas ou
// cobrança por inatividade: só o que aconteceu, para você se orientar.
import { useEffect, useMemo, useState } from "react";
import { api, erroTexto, type EstadoAcademy, type Historico } from "../api";
import { ACADEMY, TOPICOS } from "../academy";
import { CALCULADORA, DESAFIOS } from "../praticas";
import { Icone } from "./base";
import { NOME_CATEGORIA, type Avisar } from "./Pratica";
import "../academy.css";

type Secao = "aprender" | "desafios";
interface Props { avisar: Avisar; aoIr: (secao: Secao) => void }

interface Info { titulo: string; onde: string; versao: number; abrir: () => Secao }
const guardar = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* sem armazenamento */ } };

/** Título, lugar e versão atual de cada item com ID estável. */
function catalogo(): Map<string, Info> {
  const m = new Map<string, Info>();
  for (const t of TOPICOS) {
    const mod = ACADEMY.modulos.find((x) => x.id === t.modulo)?.titulo ?? t.modulo;
    const abrir = (aba: string) => () => { guardar("academy.topico", t.id); guardar("academy.aba", aba); return "aprender" as const; };
    m.set(t.id, { titulo: t.titulo, onde: mod, versao: t.versao, abrir: abrir("aula") });
    for (const e of t.exercicios) m.set(e.id, { titulo: `${t.titulo}: ${e.titulo}`, onde: mod, versao: e.versao, abrir: abrir("exercicios") });
  }
  for (const d of DESAFIOS.lista) m.set(d.id, { titulo: d.titulo, onde: "Desafios", versao: d.versao, abrir: () => { guardar("desafios.aba", "desafios"); guardar("desafios.sel", d.id); return "desafios"; } });
  for (const x of CALCULADORA.missoes) m.set(x.id, { titulo: `Missão ${x.numero}: ${x.titulo}`, onde: CALCULADORA.titulo, versao: x.versao, abrir: () => { guardar("desafios.aba", "calculadora"); guardar("missao.sel", x.id); return "desafios"; } });
  return m;
}

const quando = (ms: number) => {
  const d = new Date(ms), hoje = new Date();
  const mesmoDia = d.toDateString() === hoje.toDateString();
  return mesmoDia ? `hoje, ${d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}` : d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
};

export function Progresso(p: Props) {
  const [estado, setEstado] = useState<EstadoAcademy | null>(null);
  const [hist, setHist] = useState<Historico | null>(null);
  useEffect(() => {
    Promise.all([api.academyEstado(), api.academyHistorico(300)]).then(([e, h]) => { setEstado(e); setHist(h); }).catch((e) => p.avisar("erro", erroTexto(e)));
  }, []);
  const cat = useMemo(catalogo, []);
  const itens = useMemo(() => new Map((estado?.itens ?? []).map((i) => [i.item, i])), [estado]);
  const feito = (id: string) => itens.get(id)?.estado === "concluido";
  const ir = (id: string) => { const i = cat.get(id); if (i) p.aoIr(i.abrir()); };

  if (!estado || !hist) return <aside className="lateral" aria-label="Progresso"><p className="vazio"><span className="giro" /> Carregando progresso…</p></aside>;

  const exercicios = TOPICOS.flatMap((t) => t.exercicios);
  const nEx = exercicios.filter((e) => feito(e.id)).length;
  const nDes = DESAFIOS.lista.filter((d) => feito(d.id)).length;
  const nMis = CALCULADORA.missoes.filter((m) => feito(m.id)).length;
  const tentativas = hist.tentativas;
  const aprovadas = tentativas.filter((t) => t.categoria === "aprovado").length;

  // competências: por módulo da Academy (exercícios + desafios do módulo)
  const porModulo = ACADEMY.modulos.map((m) => {
    const ids = [...m.topicos.flatMap((t) => t.exercicios.map((e) => e.id)), ...DESAFIOS.lista.filter((d) => d.modulo === m.id).map((d) => d.id)];
    return { id: m.id, titulo: m.titulo, feitos: ids.filter(feito).length, total: ids.length };
  });
  const porCompetencia = Object.entries(DESAFIOS.competencias).map(([k, nome]) => {
    const ids = [...DESAFIOS.lista.filter((d) => d.competencias.includes(k)), ...CALCULADORA.missoes.filter((m) => m.competencias.includes(k))].map((x) => x.id);
    return { k, nome, feitos: ids.filter(feito).length, total: ids.length };
  }).filter((c) => c.total > 0);

  // dificuldades: 3+ tentativas e ainda não resolvido
  const dificuldades = estado.itens.filter((i) => i.estado !== "concluido" && i.tentativas >= 3 && cat.has(i.item)).sort((a, b) => b.tentativas - a.tentativas).slice(0, 8);
  // revisão: resolvido numa versão anterior do conteúdo (a conquista fica; só sugere rever)
  const revisar = estado.itens.filter((i) => i.estado === "concluido" && (cat.get(i.item)?.versao ?? 0) > i.versao);

  const conquistas = [
    { ok: aprovadas > 0, nome: "Primeiro teste aprovado", texto: "Fez um Testar passar." },
    { ok: porModulo.some((m) => m.feitos === m.total && m.total > 0), nome: "Módulo completo", texto: "Todos os exercícios e desafios de um módulo." },
    { ok: nDes >= 6, nome: "Metade dos desafios", texto: `${nDes} de ${DESAFIOS.lista.length} desafios.` },
    { ok: nMis === CALCULADORA.missoes.length, nome: "Calculadora pronta", texto: "As 5 missões concluídas." },
    { ok: hist.execucoes >= 20, nome: "Mão na massa", texto: `${hist.execucoes} execuções no editor.` },
  ];

  const pct = (a: number, b: number) => (b ? a / b : 0);
  const barra = (a: number, b: number) => <div className="barra"><i style={{ ["--v" as string]: pct(a, b) }} /></div>;

  return (
    <>
      <aside className="lateral academy-cat" aria-label="Resumo do progresso">
        <p className="painel-rotulo">RESUMO</p>
        <div className="prog-resumo">
          <div><b>{nEx}<small>/{exercicios.length}</small></b><span>exercícios da Academy</span>{barra(nEx, exercicios.length)}</div>
          <div><b>{nDes}<small>/{DESAFIOS.lista.length}</small></b><span>desafios</span>{barra(nDes, DESAFIOS.lista.length)}</div>
          <div><b>{nMis}<small>/{CALCULADORA.missoes.length}</small></b><span>missões da calculadora</span>{barra(nMis, CALCULADORA.missoes.length)}</div>
        </div>
        <p className="painel-rotulo">ATIVIDADE</p>
        <ul className="prog-numeros">
          <li><b>{tentativas.length}</b> tentativas no Testar{tentativas.length >= 300 ? " (últimas 300)" : ""}</li>
          <li><b>{aprovadas}</b> aprovadas</li>
          <li><b>{estado.solucoes.length}</b> soluções consultadas</li>
          <li><b>{hist.execucoes}</b> execuções no editor</li>
        </ul>
        <p className="cat-rodape">Tudo fica no seu computador. Errar não tira nada: tentativas são ilimitadas e nenhuma conquista se perde.</p>
      </aside>

      <main className="aula" aria-label="Progresso">
        <header className="aula__topo">
          <div className="aula__trilha"><span>PROGRESSO</span></div>
          <div className="aula__titulo"><h1>O que você já domina</h1></div>
          <p className="aula__resumo">Contam os exercícios, desafios e missões aprovados pelos testes. Projetos livres não entram aqui: domínio precisa de evidência.</p>
        </header>
        <div className="aula__corpo">
          <section className="aula__secao">
            <h2 className="aula__h"><Icone nome="aprender" /> Por módulo</h2>
            <ul className="prog-barras">
              {porModulo.map((m) => <li key={m.id}><span>{m.titulo}</span><small>{m.feitos}/{m.total}</small>{barra(m.feitos, m.total)}</li>)}
            </ul>
          </section>

          <section className="aula__secao">
            <h2 className="aula__h"><Icone nome="desafios" /> Por competência (desafios e missões)</h2>
            <ul className="prog-barras">
              {porCompetencia.map((c) => <li key={c.k}><span>{c.nome}</span><small>{c.feitos}/{c.total}</small>{barra(c.feitos, c.total)}</li>)}
            </ul>
          </section>

          <section className="aula__secao">
            <h2 className="aula__h"><Icone nome="construir" /> {CALCULADORA.titulo}</h2>
            <ol className="prog-missoes">
              {CALCULADORA.missoes.map((m) => (
                <li key={m.id} className={feito(m.id) ? "ok" : ""}>
                  <button className="link" onClick={() => ir(m.id)}>{m.numero}. {m.titulo}</button>
                  <small>{feito(m.id) ? "concluída" : itens.get(m.id)?.tentativas ? `${itens.get(m.id)!.tentativas} tentativa(s)` : "não começada"}</small>
                </li>
              ))}
            </ol>
          </section>

          <section className="aula__secao">
            <h2 className="aula__h"><Icone nome="estrela" /> Conquistas</h2>
            <ul className="prog-conquistas">
              {conquistas.map((c) => <li key={c.nome} className={c.ok ? "ok" : ""}><b>{c.ok ? "✓ " : ""}{c.nome}</b><small>{c.texto}</small></li>)}
            </ul>
          </section>

          {(dificuldades.length > 0 || revisar.length > 0) && (
            <section className="aula__secao">
              <h2 className="aula__h"><Icone nome="alerta" /> Vale voltar</h2>
              <ul className="prog-lista">
                {dificuldades.map((i) => (
                  <li key={i.item}><button className="link" onClick={() => ir(i.item)}>{cat.get(i.item)!.titulo}</button><small>{i.tentativas} tentativas, ainda sem passar. Uma dica ou a aula de novo podem destravar.</small></li>
                ))}
                {revisar.map((i) => (
                  <li key={i.item}><button className="link" onClick={() => ir(i.item)}>{cat.get(i.item)!.titulo}</button><small>Resolvido na versão {i.versao}; o conteúdo mudou (versão {cat.get(i.item)!.versao}). A conquista continua sua.</small></li>
                ))}
              </ul>
            </section>
          )}

          <section className="aula__secao">
            <h2 className="aula__h"><Icone nome="testar" /> Histórico do Testar</h2>
            {tentativas.length === 0 ? <p className="vazio">Nenhuma tentativa ainda. O primeiro Testar aparece aqui.</p> : (
              <ol className="prog-historico">
                {tentativas.slice(0, 40).map((t, k) => {
                  const i = cat.get(t.item);
                  return (
                    <li key={k}>
                      <span className={`prog-cat prog-cat--${t.categoria}`}>{NOME_CATEGORIA[t.categoria] ?? t.categoria}</span>
                      {i ? <button className="link" onClick={() => ir(t.item)}>{i.titulo}</button> : <span>{t.item}</span>}
                      <small>{i?.onde ?? ""}{estado.solucoes.includes(t.item) ? " · solução consultada" : ""}</small>
                      <time>{quando(t.em)}</time>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        </div>
      </main>
    </>
  );
}
