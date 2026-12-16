import { useEffect, useRef, useState, type ReactNode } from "react";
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
  aoImportar: () => void;
  /** conversa com o Mentor com IA (M5) */
  conversa?: ReactNode;
  /** painel "Objetivo do projeto" */
  objetivo?: ReactNode;
  /** muda a cada pedido do Mentor: traz a aba Mentor para a frente */
  focar?: number;
}

// J.J em 2D (a cabeça importada), para quando o 3D não pode rodar: flutua,
// segue o cursor, reage aos estados e também pode ser cutucado
function JJ2D({ src, estado, aoCutucar }: { src: string; estado: string; aoCutucar: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const mov = (e: PointerEvent) => {
      const el = ref.current; if (!el) return;
      const b = el.getBoundingClientRect();
      el.style.setProperty("--rx", `${((e.clientY - (b.top + b.height / 2)) / innerHeight) * -14}deg`);
      el.style.setProperty("--ry", `${((e.clientX - (b.left + b.width / 2)) / innerWidth) * 22}deg`);
    };
    addEventListener("pointermove", mov, { passive: true }); return () => removeEventListener("pointermove", mov);
  }, []);
  const [toque, setToque] = useState(0);
  return (
    <button ref={ref} className={`jj2d jj2d--${estado} ${toque ? "jj2d--toque" : ""}`} key={toque} aria-label="J.J (clique para cutucar)"
      onClick={() => { setToque(Date.now()); aoCutucar(); }}>
      <span className="jj2d__anel" /><span className="jj2d__anel jj2d__anel--2" />
      <img src={src} alt="" draggable={false} />
      <span className="jj2d__varredura" />
    </button>
  );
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
  const [aba, setAba] = useState<"mentor" | "objetivo" | "retomada">("mentor");
  useEffect(() => { if (p.focar) setAba("mentor"); }, [p.focar]);
  const host = useRef<HTMLDivElement>(null);
  const ctrl = useRef<ControlePersonagem | null>(null);
  const [pausado, setPausado] = useState(false);
  // corpo inteiro no painel (quando a arte do corpo foi importada); lembra a escolha
  const [corpo, setCorpo] = useState(() => localStorage.getItem("praxis.jj.corpo") === "1");
  const usaCorpo = corpo && !!p.mascote?.corpo;
  const trocarCorpo = () => { const n = !corpo; setCorpo(n); localStorage.setItem("praxis.jj.corpo", n ? "1" : "0"); };
  const [carga, setCarga] = useState<"carregando" | "3d" | "2d" | "emblema">("carregando");
  const cabeca = p.mascote?.cabecaSvg ? convertFileSrc(p.mascote.cabecaSvg) : p.mascote?.cabeca ? convertFileSrc(p.mascote.cabeca) : null;
  const estadoRef = useRef(p.estado); estadoRef.current = p.estado;
  const cutucar = useRef(p.aoCutucar); cutucar.current = p.aoCutucar;
  const falaVisivel = useDigitando(p.fala);
  const tom = p.estado === "erro" || p.estado === "nega" ? "erro" : ["pensando", "processando", "incentivo"].includes(p.estado) ? "ambar" : "";

  // RF-073: componente isolado; sem os arquivos privados usa o emblema
  useEffect(() => {
    if (!p.ativo || !host.current) return;
    let vivo = true;
    setCarga("carregando");
    (async () => {
     try {
      let manifesto: unknown = undefined;
      if (p.mascote?.totemAnimacoes) {
        try { manifesto = await (await fetch(convertFileSrc(p.mascote.totemAnimacoes))).json(); } catch { /* segue sem manifesto */ }
      }
      if (!vivo || !host.current) return;
      // cada montagem tem o próprio contêiner: uma instância descartada nunca apaga a outra
      const caixa = document.createElement("div"); caixa.className = "jj-caixa"; host.current.appendChild(caixa);
      let c: ControlePersonagem;
      if (usaCorpo) {
        const { montarPersonagem } = await import("../../../shared/personagem.js");
        c = await montarPersonagem(caixa, { glb: convertFileSrc(p.mascote!.corpo!), enquadre: { margem: 1.04, alturaVoo: 0.28 }, inicial: "pousoHeroico", fps: 45, segueMouse: false });
      } else {
        const { montarJJ } = await import("../../../shared/jj.js");
        c = await montarJJ(caixa, { glb: p.mascote?.totem ? convertFileSrc(p.mascote.totem) : null, manifesto, fps: 30, inicial: "inicializacao", aoCutucar: (n: number, r: string) => cutucar.current(n, r) });
      }
      if (!vivo) { c.destruir(); caixa.remove(); return; }
      host.current?.querySelectorAll(".jj-caixa").forEach((d) => { if (d !== caixa) d.remove(); });
      ctrl.current = c; c.estado(estadoRef.current);
      if (c.modo === "svg") { setCarga(cabeca ? "2d" : "emblema"); if (cabeca) { c.destruir(); ctrl.current = null; } }
      else setCarga("3d");
     } catch (erro) {
      console.warn("J.J 3D", erro);
      if (vivo) setCarga(cabeca ? "2d" : "emblema");
     }
    })();
    return () => { vivo = false; ctrl.current?.destruir(); ctrl.current = null; host.current?.replaceChildren(); };
  }, [p.mascote?.totem, p.mascote?.corpo, p.ativo, usaCorpo]);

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
        <button role="tab" aria-selected={aba === "objetivo"} onClick={() => setAba("objetivo")}>Objetivo</button>
        <button role="tab" aria-selected={aba === "retomada"} onClick={() => setAba("retomada")}>Retomada</button>
      </div>

      {/* o Mentor fica montado (só escondido e pausado) para o J.J 3D não sumir ao trocar de aba */}
      <div className="contexto__mentor" style={{ display: aba === "mentor" ? "contents" : "none" }}>
          {p.ativo ? (
            <div className={`palco-mascote${usaCorpo ? " palco-mascote--corpo" : ""}`}>
              <div className="palco-mascote__fundo" /><div className="palco-mascote__grade" />
              <div className="palco-mascote__alvo" ref={host} />
              {carga === "carregando" && <span className="jj-carregando"><span className="giro" /> chamando o J.J…</span>}
              {carga === "2d" && cabeca && <JJ2D src={cabeca} estado={p.estado} aoCutucar={() => p.aoCutucar(1, "surpresa")} />}
              {carga === "emblema" && !p.mascote?.totem && (
                <button className="jj-trazer" onClick={p.aoImportar}><Icone nome="pasta" /> Trazer o J.J</button>
              )}
              <div className="palco-mascote__base" />
              <span className={`palco-mascote__estado ${tom}`}><b className="jj-nome">J.J</b>{NOMES[p.estado] ?? p.estado}</span>
              {p.mascote?.totem && !usaCorpo && <span className="jj-dica">clique para cutucar · arraste para girar</span>}
              {p.mascote?.corpo && (
                <button className="palco-mascote__pausa palco-mascote__corpo" onClick={trocarCorpo} aria-pressed={usaCorpo}
                  aria-label={usaCorpo ? "Mostrar só a cabeça do J.J" : "Mostrar o J.J de corpo inteiro"} title={usaCorpo ? "Só a cabeça" : "Corpo inteiro"}>
                  <Icone nome={usaCorpo ? "pouso" : "foguete"} />
                </button>
              )}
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
          {p.conversa}
      </div>

      {aba === "objetivo" && <div className="retomada">{p.objetivo}</div>}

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
