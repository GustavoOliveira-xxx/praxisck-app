// Visualizador passo a passo (RF-050/051): linha atual, variáveis e saída de
// cada passo de um exemplo da aula, lidos da execução real pelo depurador do
// Java. A linha do tempo só navega nos passos já coletados: voltar não executa
// nada de novo. Sem valores inventados: se não der para rastrear, diz por quê.
import { useEffect, useMemo, useRef, useState } from "react";
import * as monaco from "monaco-editor";
import { api, erroTexto, type Rastro } from "../api";
import { Icone } from "./base";

const escapar = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Linhas coloridas pelo Monaco (uma string HTML por linha). */
function useLinhas(codigo: string) {
  const simples = useMemo(() => codigo.replace(/\n$/, "").split("\n").map(escapar), [codigo]);
  const [linhas, setLinhas] = useState(simples);
  useEffect(() => {
    let vivo = true;
    setLinhas(simples);
    monaco.editor.colorize(codigo.replace(/\n$/, ""), "java", { tabSize: 4 }).then((html) => {
      const corpo = html.replace(/^<div[^>]*>/, "").replace(/<\/div>\s*$/, "");
      const partes = corpo.split(/<br\s*\/?>/);
      if (vivo && partes.length >= simples.length) setLinhas(partes.slice(0, simples.length));
    }).catch(() => {});
    return () => { vivo = false; };
  }, [codigo]);
  return linhas;
}

const VELOCIDADES = [["0.5", 1600], ["1", 800], ["2", 400], ["4", 200]] as const;

export function Visualizador({ topico, codigo, jdk, aoAjustes }: { topico: string; codigo: string; jdk: string; aoAjustes: () => void }) {
  const [rastro, setRastro] = useState<Rastro | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [i, setI] = useState(0);
  const [tocando, setTocando] = useState(false);
  const [vel, setVel] = useState(1);
  const linhas = useLinhas(codigo);
  const codRef = useRef<HTMLDivElement>(null);

  const carregar = () => {
    setRastro(null); setErro(null); setI(0); setTocando(false);
    if (!jdk) { setErro("Escolha um JDK em Ajustes para usar o visualizador."); return; }
    api.visualRastrear(topico, jdk).then(setRastro).catch((e) => setErro(erroTexto(e)));
  };
  useEffect(carregar, [topico, jdk]);

  const n = rastro?.passos.length ?? 0;
  const noFim = i >= n; // passo "n" = depois do último (programa terminou)
  useEffect(() => {
    if (!tocando) return;
    if (noFim) { setTocando(false); return; }
    const t = window.setTimeout(() => setI((x) => x + 1), VELOCIDADES[vel][1]);
    return () => window.clearTimeout(t);
  }, [tocando, i, vel, noFim]);

  const p = rastro && !noFim ? rastro.passos[i] : null;
  const anterior = rastro && i > 0 ? rastro.passos[Math.min(i, n) - 1] : null;
  const saida = useMemo(() => {
    if (!rastro) return "";
    let s = rastro.passos.slice(0, Math.min(i, n) + (noFim ? 0 : 1)).map((x) => x.saida).join("");
    if (noFim) s += rastro.saidaFinal;
    return s;
  }, [rastro, i, n, noFim]);
  // quantas vezes esta linha já apareceu (laços)
  const visita = p && rastro ? rastro.passos.slice(0, i + 1).filter((x) => x.linha === p.linha && x.profundidade === p.profundidade).length : 0;

  useEffect(() => { codRef.current?.querySelector(".vis__linha--atual")?.scrollIntoView({ block: "nearest" }); }, [i, rastro]);

  const teclas = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") { e.preventDefault(); setTocando(false); setI((x) => Math.min(n, x + 1)); }
    if (e.key === "ArrowLeft") { e.preventDefault(); setTocando(false); setI((x) => Math.max(0, x - 1)); }
    if (e.key === " ") { e.preventDefault(); setTocando((t) => !t); }
  };

  if (erro) return (
    <div className="vis vis--aviso" role="status">
      <p><b>Não dá para mostrar o passo a passo deste exemplo.</b> {erro}</p>
      <div className="linha-botoes">
        <button className="botao" onClick={carregar}><Icone nome="executar" /> Tentar de novo</button>
        {/JDK/.test(erro) && <button className="botao" onClick={aoAjustes}><Icone nome="ajustes" /> Ajustes</button>}
      </div>
    </div>
  );
  if (!rastro) return <div className="vis vis--aviso"><p className="vazio"><span className="giro" /> Rodando o exemplo passo a passo com o depurador do Java…</p></div>;

  const valorAntes = (nome: string) => anterior?.vars.find((v) => v[0] === nome)?.[2];
  return (
    <div className="vis" tabIndex={0} onKeyDown={teclas} aria-label="Visualizador passo a passo. Setas para avançar e voltar, espaço para reproduzir.">
      <div className="vis__barra">
        <button className="botao" onClick={() => { setTocando(false); setI(0); }} title="Reiniciar (volta ao primeiro passo)" aria-label="Reiniciar"><Icone nome="parar" /></button>
        <button className="botao" onClick={() => { setTocando(false); setI((x) => Math.max(0, x - 1)); }} disabled={i === 0} title="Voltar (←)" aria-label="Voltar um passo"><Icone nome="seta" className="ic--esq" /></button>
        <button className="botao botao--verde" onClick={() => { if (noFim) setI(0); setTocando((t) => !t); }} title="Reproduzir ou pausar (espaço)">{tocando ? <><Icone nome="pausa" /> Pausar</> : <><Icone nome="play" /> {noFim ? "De novo" : "Reproduzir"}</>}</button>
        <button className="botao" onClick={() => { setTocando(false); setI((x) => Math.min(n, x + 1)); }} disabled={noFim} title="Avançar (→)" aria-label="Avançar um passo"><Icone nome="seta" /></button>
        <label className="vis__vel">velocidade
          <select value={vel} onChange={(e) => setVel(Number(e.target.value))}>
            {VELOCIDADES.map(([r], k) => <option key={r} value={k}>{r}×</option>)}
          </select>
        </label>
        <span className="vis__info">{noFim ? `fim · ${n} passos` : `passo ${i + 1} de ${n} · linha ${p!.linha}${p!.metodo !== "main" ? ` · em ${p!.metodo}()` : ""}${visita > 1 ? ` · ${visita}ª vez nesta linha` : ""}`}</span>
      </div>
      <input className="vis__tempo" type="range" min={0} max={n} value={i} onChange={(e) => { setTocando(false); setI(Number(e.target.value)); }} aria-label="Linha do tempo" />

      <div className="vis__grade">
        <div className="vis__codigo cod" ref={codRef}>
          {linhas.map((h, k) => (
            <div key={k} className={`vis__linha ${p && p.linha === k + 1 ? "vis__linha--atual" : ""}`}>
              <span className="vis__num">{k + 1}</span>
              <span className="vis__txt" dangerouslySetInnerHTML={{ __html: h || " " }} />
            </div>
          ))}
        </div>
        <div className="vis__lado">
          <p className="painel-rotulo">VARIÁVEIS {p && p.metodo !== "main" ? `EM ${p.metodo.toUpperCase()}()` : ""}</p>
          {noFim ? <p className="vazio">O programa terminou{rastro.codigo != null ? ` (código ${rastro.codigo})` : ""}.</p>
            : p!.vars.length === 0 ? <p className="vazio">Nenhuma variável criada ainda neste ponto.</p> : (
              <table className="vis__vars">
                <thead><tr><th>nome</th><th>tipo</th><th>valor</th></tr></thead>
                <tbody>
                  {p!.vars.map(([nome, tipo, valor]) => {
                    const antes = valorAntes(nome);
                    const mudou = anterior !== null && antes !== valor;
                    return <tr key={nome} className={mudou ? "mudou" : ""}><td>{nome}</td><td>{tipo}</td><td title={mudou && antes !== undefined ? `antes: ${antes}` : undefined}>{valor}</td></tr>;
                  })}
                </tbody>
              </table>
            )}
          <p className="painel-rotulo">SAÍDA</p>
          <pre className="vis__saida">{saida || <span className="vazio">(nada impresso ainda)</span>}</pre>
          {rastro.entrada && <p className="aula__nota">Entrada digitada para este exemplo: <code>{rastro.entrada.trim().replace(/\n/g, " ⏎ ")}</code></p>}
        </div>
      </div>
      <p className="aula__nota">
        A linha destacada é a <b>próxima</b> a rodar; as variáveis mostram os valores de <b>antes</b> dela (destaque = mudou no passo anterior). Tudo foi lido da execução real pelo depurador do Java{rastro.limite ? `; o rastro parou nos primeiros ${n} passos e o programa seguiu até o fim` : ""}. Voltar só revê passos já coletados: não roda o programa de novo.
      </p>
    </div>
  );
}
