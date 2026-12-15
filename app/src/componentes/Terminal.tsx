import { useEffect, useRef, useState } from "react";
import type { Diagnostico } from "./Editor";
import { Icone } from "./base";

export interface Linha { canal: "out" | "err" | "javac" | "eco" | "sis" | "ok" | "falha"; texto: string }

interface Props {
  linhas: Linha[];
  diagnosticos: Diagnostico[];
  estado: string;
  rodando: boolean;
  aceitaEntrada: boolean;
  aoEnviar: (t: string) => void;
  aoFecharEntrada: () => void;
  aoCancelar: () => void;
  aoLimpar: () => void;
  aoIrPara: (d: Diagnostico) => void;
}

export function Terminal(p: Props) {
  const [aba, setAba] = useState<"terminal" | "problemas">("terminal");
  const [texto, setTexto] = useState("");
  const [historico, setHistorico] = useState<string[]>([]);
  const [pos, setPos] = useState(-1);
  const saida = useRef<HTMLPreElement>(null);
  const entrada = useRef<HTMLInputElement>(null);
  const erros = p.diagnosticos.filter((d) => d.gravidade === "erro").length;

  useEffect(() => { const s = saida.current; if (s) s.scrollTop = s.scrollHeight; }, [p.linhas]);
  useEffect(() => { if (p.aceitaEntrada) entrada.current?.focus(); }, [p.aceitaEntrada]);
  useEffect(() => { if (erros > 0) setAba("problemas"); else if (p.rodando) setAba("terminal"); }, [erros, p.rodando]);

  const enviar = () => { p.aoEnviar(texto); setHistorico((h) => [texto, ...h].slice(0, 30)); setPos(-1); setTexto(""); };

  return (
    <section className="terminal" aria-label="Terminal">
      <div className="terminal__abas" role="tablist">
        <button role="tab" aria-selected={aba === "terminal"} className={`t-aba ${aba === "terminal" ? "t-aba--ativa" : ""}`} onClick={() => setAba("terminal")}>Terminal</button>
        <button role="tab" aria-selected={aba === "problemas"} className={`t-aba ${aba === "problemas" ? "t-aba--ativa" : ""}`} onClick={() => setAba("problemas")}>Problemas <i className={erros ? "tem" : ""}>{p.diagnosticos.length}</i></button>
        <span className={`terminal__estado estado--${p.estado.replace(/\s.*/, "")}`}>{p.estado}</span>
        <button className="t-limpar" onClick={p.aoLimpar} title="Limpar terminal" aria-label="Limpar terminal"><Icone nome="xis" /></button>
        <button className="t-cancelar" onClick={p.aoCancelar} disabled={!p.rodando}><Icone nome="parar" /> Cancelar</button>
      </div>
      {aba === "terminal" ? (
        <pre className="terminal__saida" ref={saida} aria-live="polite">
          {p.linhas.length === 0 && <span className="t-sis">Pronto. Escreva seu código e aperte Executar (F5).{"\n"}</span>}
          {p.linhas.map((l, i) => <span key={i} className={`t-${l.canal}`}>{l.texto}</span>)}
        </pre>
      ) : (
        <ul className="problemas">
          {p.diagnosticos.length === 0 && <li className="vazio">Nenhum problema na última compilação.</li>}
          {p.diagnosticos.map((d, i) => (
            <li key={i}>
              <button onClick={() => p.aoIrPara(d)} className={`prob prob--${d.gravidade}`}>
                <Icone nome={d.gravidade === "erro" ? "erro" : "alerta"} />
                <div>
                  <b>{d.mensagem}</b>
                  <small>{d.arquivo}:{d.linha}</small>
                  {d.explicacao && <p>{d.explicacao}</p>}
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
      <form className={`terminal__entrada ${p.aceitaEntrada ? "on" : ""}`} onSubmit={(e) => { e.preventDefault(); if (p.aceitaEntrada) enviar(); }}>
        <span>stdin ›</span>
        <input ref={entrada} value={texto} disabled={!p.aceitaEntrada} placeholder={p.aceitaEntrada ? "digite a entrada e aperte Enter" : "a entrada fica ativa quando o programa estiver rodando"}
          aria-label="Entrada do programa" onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "ArrowUp" && historico.length) { const n = Math.min(pos + 1, historico.length - 1); setPos(n); setTexto(historico[n]); e.preventDefault(); }
            if (e.key === "ArrowDown") { const n = Math.max(pos - 1, -1); setPos(n); setTexto(n < 0 ? "" : historico[n]); e.preventDefault(); }
            if (e.key === "d" && e.ctrlKey) { p.aoFecharEntrada(); e.preventDefault(); }
          }} />
        {p.aceitaEntrada && <button type="button" className="t-eof" title="Fechar a entrada (Ctrl+D)" onClick={p.aoFecharEntrada}>EOF</button>}
      </form>
    </section>
  );
}
