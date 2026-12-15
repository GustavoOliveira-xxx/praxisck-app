import { useEffect, useRef } from "react";
import { convertFileSrc } from "@tauri-apps/api/core";
import { Icone } from "./base";

/** Cena de boas-vindas com o corpo inteiro (só com os arquivos privados instalados). */
export function Cena({ corpo, projeto, arquivo, aoFechar }: { corpo: string; projeto: string; arquivo: string | null; aoFechar: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let c: ControlePersonagem | null = null; let vivo = true; const ts: number[] = [];
    import("../../../shared/personagem.js").then(({ montarPersonagem }) => montarPersonagem(host.current!, { glb: convertFileSrc(corpo), enquadre: { margem: 1.0, alturaVoo: 0.5 }, inicial: "pousoHeroico", fps: 60 })).then((x) => {
      if (!vivo) return x.destruir(); c = x; ts.push(window.setTimeout(() => c?.estado("saudacao"), 3500));
    });
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && aoFechar();
    addEventListener("keydown", tecla);
    return () => { vivo = false; ts.forEach(clearTimeout); removeEventListener("keydown", tecla); c?.destruir(); };
  }, [corpo]);
  return (
    <div className="cena aberta" role="dialog" aria-modal="true" aria-labelledby="cena-titulo">
      <div className="cena__fundo" /><div className="cena__raios" aria-hidden="true" />
      <div className="cena__palco">
        <div className="cena__aneis" aria-hidden="true"><i /><i /><i /></div>
        <div className="cena__personagem" ref={host} />
        <div className="cena__pedestal" aria-hidden="true"><i /><i /><b /></div>
      </div>
      <div className="cena__texto">
        <p className="cena__rotulo">BEM-VINDO DE VOLTA</p>
        <h1 id="cena-titulo">Bora praticar Java?</h1>
        <p className="cena__sub">{arquivo ? <>Você parou em <b>{arquivo}</b>, no projeto <b>{projeto}</b>.</> : <>Projeto aberto: <b>{projeto}</b>.</>}</p>
        <div className="cena__acoes">
          <button className="cena__botao" onClick={aoFechar} autoFocus><Icone nome="play" /> <b>{arquivo ? "Continuar de onde parei" : "Abrir o editor"}</b></button>
        </div>
      </div>
    </div>
  );
}
