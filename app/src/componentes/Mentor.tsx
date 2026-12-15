import { useEffect, useRef, useState } from "react";
import { convertFileSrc } from "@tauri-apps/api/core";
import type { Mascote, Recente } from "../api";
import { Icone } from "./base";

export const NOMES: Record<string, string> = {
  inicializacao: "inicializando", repouso: "em repouso", saudacao: "saudação", pensando: "pensando", processando: "compilando", explicando: "explicando",
  acerto: "acerto", erro: "erro", incentivo: "incentivo", surpresa: "surpresa", concorda: "concorda", nega: "nega", conclusao: "comemorando", varredura: "varredura",
};

interface Props {
  mascote: Mascote | null;
  ativo: boolean;
  estado: string;
  fala: string;
  recentes: Recente[];
  raiz: string | null;
  aoAbrirRecente: (r: Recente) => void;
  aoTrocarEstado: (e: string) => void;
  aoCutucar: (vezes: number, reacao: string) => void;
}

// fala com efeito de digitação; o J.J "fala" enquanto o texto aparece
function useDigitando(texto: string) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setN(texto.length); return; }
    setN(0); let i = 0;
    const id = setInterval(() => { i += 2; setN(i); if (i >= texto.length) clearInterval(id); }, 22);
    return () => clearInterval(id);
  }, [texto]);
  return texto.slice(0, n);
}

export function Mentor(p: Props) {
  const [aba, setAba] = useState<"mentor" | "retomada">("mentor");
  const host = useRef<HTMLDivElement>(null);
  const ctrl = useRef<ControlePersonagem | null>(null);
  const [pausado, setPausado] = useState(false);
  const estadoRef = useRef(p.estado); estadoRef.current = p.estado;
  const cutucar = useRef(p.aoCutucar); cutucar.current = p.aoCutucar;
  const falaVisivel = useDigitando(p.fala);
  const tom = p.estado === "erro" || p.estado === "nega" ? "erro" : ["pensando", "processando", "incentivo"].includes(p.estado) ? "ambar" : "";

  // RF-073: componente isolado; sem os arquivos privados usa o emblema
  useEffect(() => {
    if (!p.ativo || !host.current) return;
    let vivo = true;
    (async () => {
      let manifesto: unknown = undefined;
      if (p.mascote?.totemAnimacoes) {
        try { manifesto = await (await fetch(convertFileSrc(p.mascote.totemAnimacoes))).json(); } catch { /* segue sem manifesto */ }
      }
      const { montarJJ } = await import("../../../shared/jj.js");
      if (!vivo || !host.current) return;
      // cada montagem tem o próprio contêiner: uma instância descartada nunca apaga a outra
      const caixa = document.createElement("div"); caixa.className = "jj-caixa"; host.current.appendChild(caixa);
      const c = await montarJJ(caixa, { glb: p.mascote?.totem ? convertFileSrc(p.mascote.totem) : null, manifesto, fps: 30, inicial: "inicializacao", aoCutucar: (n: number, r: string) => cutucar.current(n, r) });
      if (!vivo) { c.destruir(); caixa.remove(); return; }
      host.current?.querySelectorAll(".jj-caixa").forEach((d) => { if (d !== caixa) d.remove(); });
      ctrl.current = c; c.estado(estadoRef.current);
    })();
    return () => { vivo = false; ctrl.current?.destruir(); ctrl.current = null; host.current?.replaceChildren(); };
  }, [p.mascote?.totem, p.ativo]);

  useEffect(() => { ctrl.current?.estado(p.estado); }, [p.estado]);
  useEffect(() => { ctrl.current?.falar?.(p.fala); }, [p.fala]);
  // enquanto você digita no editor, o J.J dá uma olhada no seu código
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.target as HTMLElement)?.closest?.(".editor-host, .monaco-editor")) ctrl.current?.olhar?.("editor", 1.8); };
    addEventListener("keydown", k, true); return () => removeEventListener("keydown", k, true);
  }, []);
  useEffect(() => { ctrl.current?.pausar?.(pausado || aba !== "mentor"); }, [pausado, aba]);

  const nome = (rel: string) => rel.split("/").pop();
  return (
    <aside className="contexto" aria-label="Painel de contexto">
      <div className="contexto__abas" role="tablist">
        <button role="tab" aria-selected={aba === "mentor"} onClick={() => setAba("mentor")}>Mentor</button>
        <button role="tab" aria-selected={aba === "retomada"} onClick={() => setAba("retomada")}>Retomada</button>
      </div>

      {aba === "mentor" && (
        <>
          {p.ativo ? (
            <div className="palco-mascote">
              <div className="palco-mascote__fundo" /><div className="palco-mascote__grade" />
              <div className="palco-mascote__alvo" ref={host} />
              <div className="palco-mascote__base" />
              <span className={`palco-mascote__estado ${tom}`}><b className="jj-nome">J.J</b>{NOMES[p.estado] ?? p.estado}</span>
              {p.mascote?.totem && <span className="jj-dica">clique para cutucar · arraste para girar</span>}
              <button className="palco-mascote__pausa" onClick={() => setPausado(!pausado)} aria-label={pausado ? "Retomar animação" : "Pausar animação"} title={pausado ? "Retomar animação" : "Pausar animação"}>
                <Icone nome={pausado ? "play" : "pausa"} />
              </button>
            </div>
          ) : (
            <div className="palco-desligado"><Icone nome="pausa" /> Personagem desligado em Ajustes.</div>
          )}
          <div className="estados">
            {["saudacao", "pensando", "explicando", "acerto", "erro", "incentivo", "surpresa", "concorda"].map((e) => (
              <button key={e} onClick={() => p.aoTrocarEstado(e)} className={p.estado === e ? "on" : ""}>
                <Icone nome={{ saudacao: "acenar", pensando: "pensar", explicando: "falar", acerto: "check", erro: "erro", incentivo: "raio", surpresa: "alerta", concorda: "concordar" }[e]!} />
                {NOMES[e][0].toUpperCase() + NOMES[e].slice(1)}
              </button>
            ))}
          </div>
          <div className={`fala fala--jj ${tom}`} key={p.fala}><b className="fala__quem">J.J</b><span aria-hidden="true">{falaVisivel}<i className="fala__cursor" /></span><span className="sr-only">{p.fala}</span></div>
          <p className="mentor__nota">O Mentor com IA (Gemini, com sua chave e consentimento) chega no marco M5. Por enquanto ele explica erros com textos prontos, sem rede.</p>
        </>
      )}

      {aba === "retomada" && (
        <div className="retomada">
          <p className="painel-rotulo">CONTINUAR DE ONDE PAROU</p>
          {p.recentes.length === 0 && <p className="vazio">Os arquivos que você abrir aparecem aqui.</p>}
          {p.recentes.map((r) => (
            <button key={r.raiz + r.rel} className="retomar" onClick={() => p.aoAbrirRecente(r)}>
              <span className="retomar__ic"><Icone nome={r.rel.endsWith(".java") ? "java" : "notas"} /></span>
              <div><b>{nome(r.rel)}</b><small>{r.raiz === p.raiz ? r.rel : `${r.raiz.split(/[\\/]/).pop()} · ${r.rel}`}</small></div>
              <Icone nome="seta" />
            </button>
          ))}
        </div>
      )}
    </aside>
  );
}
