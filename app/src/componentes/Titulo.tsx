import { getCurrentWindow } from "@tauri-apps/api/window";
import { Emblema, Icone } from "./base";

export type Modo = "aprender" | "construir";

export function Titulo({ trilha, modo, setModo, aoBuscar }: { trilha: string[]; modo: Modo; setModo: (m: Modo) => void; aoBuscar: () => void }) {
  const janela = getCurrentWindow();
  return (
    <header className="titulo" data-tauri-drag-region>
      <Emblema className="titulo__emblema" />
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
