import { useEffect } from "react";
import { getCurrentWindow, currentMonitor } from "@tauri-apps/api/window";
import { Emblema, Icone } from "./base";

export type Modo = "aprender" | "construir";

// Janela sem moldura maximizada no Windows pode passar da área de trabalho
// (fica atrás da barra de tarefas). Medimos a sobra e recuamos o conteúdo.
function useAreaUtil() {
  useEffect(() => {
    const janela = getCurrentWindow();
    const raiz = document.documentElement.style;
    let pendente = 0;
    const medir = async () => {
      try {
        const [max, mon, pos, tam] = await Promise.all([janela.isMaximized(), currentMonitor(), janela.outerPosition(), janela.outerSize()]);
        const f = mon?.scaleFactor || 1;
        const wa = mon?.workArea;
        const s = { t: 0, r: 0, b: 0, l: 0 };
        if (max && wa) {
          s.t = Math.max(0, wa.position.y - pos.y);
          s.l = Math.max(0, wa.position.x - pos.x);
          s.b = Math.max(0, pos.y + tam.height - (wa.position.y + wa.size.height));
          s.r = Math.max(0, pos.x + tam.width - (wa.position.x + wa.size.width));
        }
        raiz.setProperty("--sobra-superior", `${s.t / f}px`);
        raiz.setProperty("--sobra-inferior", `${(s.b + s.t) / f}px`);
        raiz.setProperty("--sobra-esquerda", `${s.l / f}px`);
        raiz.setProperty("--sobra-direita", `${s.r / f}px`);
        document.documentElement.classList.toggle("maximizada", max);
      } catch { /* fora do Tauri */ }
    };
    const agenda = () => { cancelAnimationFrame(pendente); pendente = requestAnimationFrame(() => { medir(); setTimeout(medir, 250); }); };
    medir();
    const soltar = janela.onResized(agenda);
    const soltarMov = janela.onMoved(agenda);
    return () => { soltar.then((f) => f()); soltarMov.then((f) => f()); };
  }, []);
}

export function Titulo({ trilha, modo, setModo, aoBuscar, cabeca }: { trilha: string[]; modo: Modo; setModo: (m: Modo) => void; aoBuscar: () => void; cabeca: string | null }) {
  const janela = getCurrentWindow();
  useAreaUtil();
  return (
    <header className="titulo" data-tauri-drag-region>
      {cabeca
        ? <span className="titulo__jj" title="J.J" data-tauri-drag-region><img src={cabeca} alt="J.J" draggable={false} /></span>
        : <Emblema className="titulo__emblema" />}
      <span className="marca" data-tauri-drag-region><span className="marca__praxis">PRAXIS</span><span className="marca__ck">CK</span></span>
      <nav className="titulo__trilha" aria-label="Arquivo atual" data-tauri-drag-region>
        {trilha.map((t, i) => (
          <span key={i} className={i === trilha.length - 1 ? "atual" : ""}>{i > 0 && <b>›</b>} {t}</span>
        ))}
      </nav>
      <div className="titulo__modo" role="tablist" aria-label="Modo">
        <button role="tab" aria-selected={modo === "aprender"} onClick={() => setModo("aprender")}>Aprender</button>
        <button role="tab" aria-selected={modo === "construir"} onClick={() => setModo("construir")}>Construir</button>
      </div>
      <button className="titulo__busca" onClick={aoBuscar}><Icone nome="buscar" /> Buscar arquivos <kbd>Ctrl P</kbd></button>
      <div className="janela">
        <button aria-label="Minimizar" onClick={() => janela.minimize()}><i className="j-min" /></button>
        <button aria-label="Maximizar" onClick={() => janela.toggleMaximize()}><i className="j-max" /></button>
        <button aria-label="Fechar" className="janela__fechar" onClick={() => janela.close()}><i className="j-fechar" /></button>
      </div>
    </header>
  );
}
