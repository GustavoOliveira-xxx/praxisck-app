import { useEffect, useRef, useState } from "react";
import type { Diagnostico } from "./Editor";
import { Icone } from "./base";
import { Requisicoes } from "./Requisicoes";

export interface Linha { canal: "out" | "err" | "javac" | "eco" | "sis" | "ok" | "falha"; texto: string }

interface Props {
  linhas: Linha[];
  diagnosticos: Diagnostico[];
  /** Mentor com IA: explicar o erro em dicas */
  aoExplicar?: (d: Diagnostico) => void;
  estado: string;
  rodando: boolean;
  aceitaEntrada: boolean;
  servidor?: boolean;
  aoEnviar: (t: string) => void;
  aoFecharEntrada: () => void;
  aoCancelar: () => void;
  aoLimpar: () => void;
  aoIrPara: (d: Diagnostico) => void;
}

export function Terminal(p: Props) {
  const [aba, setAba] = useState<"terminal" | "problemas" | "requisicoes">("terminal");
  const [texto, setTexto] = useState("");
  const [historico, setHistorico] = useState<string[]>([]);
  const [pos, setPos] = useState(-1);
  const saida = useRef<HTMLPreElement>(null);
  const entrada = useRef<HTMLInputElement>(null);
  const erros = p.diagnosticos.filter((d) => d.gravidade === "erro").length;

  useEffect(() => { const s = saida.current; if (s) s.scrollTop = s.scrollHeight; }, [p.linhas, p.aceitaEntrada]);
  // o programa pediu entrada? o cursor vai direto para o terminal
  useEffect(() => { if (p.aceitaEntrada) { setAba("terminal"); setTimeout(() => entrada.current?.focus(), 30); } }, [p.aceitaEntrada]);
  useEffect(() => {
    const a = document.activeElement as HTMLElement | null;
    if (p.aceitaEntrada && (!a || a === document.body || a.closest(".terminal") || a.closest(".exec"))) entrada.current?.focus();
  }, [p.linhas, p.aceitaEntrada]);
  useEffect(() => { if (erros > 0) setAba("problemas"); else if (p.rodando) setAba("terminal"); }, [erros, p.rodando]);

  const enviar = () => { p.aoEnviar(texto); setHistorico((h) => [texto, ...h].slice(0, 30)); setPos(-1); setTexto(""); };

  return (
    <section className="terminal" aria-label="Terminal">
      <div className="terminal__abas" role="tablist">
        <button role="tab" aria-selected={aba === "terminal"} className={`t-aba ${aba === "terminal" ? "t-aba--ativa" : ""}`} onClick={() => setAba("terminal")}>Terminal</button>
        <button role="tab" aria-selected={aba === "problemas"} className={`t-aba ${aba === "problemas" ? "t-aba--ativa" : ""}`} onClick={() => setAba("problemas")}>Problemas <i className={erros ? "tem" : ""}>{p.diagnosticos.length}</i></button>
        <button role="tab" aria-selected={aba === "requisicoes"} className={`t-aba ${aba === "requisicoes" ? "t-aba--ativa" : ""}`} onClick={() => setAba("requisicoes")} title="Teste a API que está rodando no seu PC">Requisições</button>
        <span className={`terminal__estado estado--${p.estado.replace(/\s.*/, "")}`}>{p.estado}</span>
        <button className="t-limpar" onClick={p.aoLimpar} title="Limpar terminal" aria-label="Limpar terminal"><Icone nome="xis" /></button>
        <button className="t-cancelar" onClick={p.aoCancelar} disabled={!p.rodando}><Icone nome="parar" /> Cancelar</button>
      </div>
      {/* fica montada (escondida) para não perder o que foi digitado */}
      <div className="terminal__req" hidden={aba !== "requisicoes"}><Requisicoes /></div>
      {aba === "requisicoes" ? null : aba === "terminal" ? (
        <pre className={`terminal__saida ${p.aceitaEntrada ? "aguardando" : ""}`} ref={saida} aria-live="polite" onMouseUp={() => { if (p.aceitaEntrada && !getSelection()?.toString()) entrada.current?.focus(); }}>
          {p.linhas.length === 0 && <span className="t-sis">Pronto. Escreva seu código e aperte Executar (F5).{"\n"}</span>}
          {p.linhas.map((l, i) => <span key={i} className={`t-${l.canal}`}>{l.texto}</span>)}
          {p.aceitaEntrada && (
            <span className="t-digitar">
              <input ref={entrada} value={texto} aria-label="Entrada do programa (stdin)" spellCheck={false} autoComplete="off"
                style={{ width: `${texto.length + 0.2}ch` }}
                onChange={(e) => setTexto(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") { e.preventDefault(); enviar(); }
                  if (e.key === "ArrowUp" && historico.length) { const n = Math.min(pos + 1, historico.length - 1); setPos(n); setTexto(historico[n]); e.preventDefault(); }
                  if (e.key === "ArrowDown") { const n = Math.max(pos - 1, -1); setPos(n); setTexto(n < 0 ? "" : historico[n]); e.preventDefault(); }
                  if (e.key === "d" && e.ctrlKey) { p.aoFecharEntrada(); e.preventDefault(); }
                }} />
              <i className="t-cursor" aria-hidden="true" />
            </span>
          )}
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
              {p.aoExplicar && d.gravidade === "erro" && <button className="prob__jj" onClick={() => p.aoExplicar!(d)} title="O J.J explica em dicas (Mentor com IA; você vê o que sai antes)"><Icone nome="falar" /> Explicar</button>}
            </li>
          ))}
        </ul>
      )}
      <div className={`terminal__entrada ${p.aceitaEntrada ? "on" : ""}`}>
        <span>stdin ›</span>
        <em>{p.servidor && p.rodando ? "a API está no ar: teste na aba Requisições (Cancelar desliga)" : p.aceitaEntrada ? "o programa está esperando você: digite no terminal e aperte Enter" : p.rodando ? "rodando…" : "quando o programa pedir algo (Scanner), é só digitar no terminal"}</em>
        {p.aceitaEntrada && <button type="button" className="t-eof" title="Fechar a entrada (Ctrl+D)" onClick={p.aoFecharEntrada}>EOF</button>}
      </div>
    </section>
  );
}
