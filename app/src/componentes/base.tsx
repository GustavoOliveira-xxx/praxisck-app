import { useEffect, useRef, useState, type ReactNode } from "react";
import { icone } from "../../../shared/icones.js";
import { emblemaSVG } from "../../../shared/emblema.js";

/** Ícone SVG original do Praxis CK. */
export function Icone({ nome, classe = "", className = "" }: { nome: string; classe?: string; className?: string }) {
  return <span className={`ic-host ${className}`} aria-hidden="true" dangerouslySetInnerHTML={{ __html: icone(nome, classe) }} />;
}

let seq = 0;
export function Emblema({ className = "" }: { className?: string }) {
  const id = useRef(`em${++seq}`);
  return <span className={className} aria-hidden="true" dangerouslySetInnerHTML={{ __html: emblemaSVG(id.current) }} />;
}

/** Diálogo modal acessível: foco preso no conteúdo, Esc fecha. */
export function Modal({ titulo, rotulo, children, aoFechar, largura = 520 }: { titulo: string; rotulo?: string; children: ReactNode; aoFechar?: () => void; largura?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const anterior = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("input, textarea, button.botao--verde, button")?.focus();
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape" && aoFechar) aoFechar(); };
    addEventListener("keydown", tecla);
    return () => { removeEventListener("keydown", tecla); anterior?.focus?.(); };
  }, [aoFechar]);
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label={titulo} onMouseDown={(e) => e.target === e.currentTarget && aoFechar?.()}>
      <div className="modal__caixa" ref={ref} style={{ width: largura }}>
        <i className="modal__canto" aria-hidden="true" />
        {rotulo && <p className="modal__rotulo">{rotulo}</p>}
        <h2 className="modal__titulo">{titulo}</h2>
        {children}
      </div>
    </div>
  );
}

/** Pergunta um texto (nome de arquivo, pasta etc.). */
export interface Opcao { valor: string; titulo: string; desc: string }
export function Pergunta({ titulo, rotulo, inicial = "", dica, confirmar = "Confirmar", opcoes, aoConfirmar, aoFechar }: { titulo: string; rotulo?: string; inicial?: string; dica?: string; confirmar?: string; opcoes?: Opcao[]; aoConfirmar: (v: string, opcao: string) => void; aoFechar: () => void }) {
  const [v, setV] = useState(inicial);
  const [op, setOp] = useState(opcoes?.[0]?.valor ?? "");
  return (
    <Modal titulo={titulo} rotulo={rotulo} aoFechar={aoFechar} largura={opcoes ? 560 : 440}>
      <form onSubmit={(e) => { e.preventDefault(); if (v.trim()) aoConfirmar(v.trim(), op); }}>
        <input className="campo" value={v} onChange={(e) => setV(e.target.value)} autoFocus spellCheck={false} aria-label={titulo} />
        {opcoes && (
          <div className="opcoes" role="radiogroup" aria-label="Modelo">
            {opcoes.map((o) => (
              <button type="button" role="radio" aria-checked={op === o.valor} key={o.valor} className={`opcao ${op === o.valor ? "opcao--on" : ""}`} onClick={() => setOp(o.valor)}>
                <b>{o.titulo}</b><small>{o.desc}</small>
              </button>
            ))}
          </div>
        )}
        {dica && <p className="modal__dica">{dica}</p>}
        <div className="modal__acoes">
          <button type="button" className="botao" onClick={aoFechar}>Cancelar</button>
          <button type="submit" className="botao botao--verde">{confirmar}</button>
        </div>
      </form>
    </Modal>
  );
}

export interface Aviso { id: number; tipo: "ok" | "erro" | "info"; texto: string }
export function Avisos({ lista, fechar }: { lista: Aviso[]; fechar: (id: number) => void }) {
  return (
    <div className="avisos" role="status" aria-live="polite">
      {lista.map((a) => (
        <div key={a.id} className={`aviso aviso--${a.tipo}`} onClick={() => fechar(a.id)}>
          <Icone nome={a.tipo === "erro" ? "alerta" : a.tipo === "ok" ? "check" : "lampada"} />
          <span>{a.texto}</span>
        </div>
      ))}
    </div>
  );
}
