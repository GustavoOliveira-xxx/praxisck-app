import { useEffect, useRef, useState } from "react";
import { convertFileSrc } from "@tauri-apps/api/core";

/**
 * J.J de corpo inteiro pousando no canto da tela para comemorar quando o
 * programa roda certo (depois de um erro, ou na primeira vez da sessão).
 * Carrega só quando aparece e se desmonta sozinho.
 */
export function Comemoracao({ corpo, frase, aoFechar }: { corpo: string; frase: string; aoFechar: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const [saindo, setSaindo] = useState(false);
  const [sem3d, setSem3d] = useState(false);
  useEffect(() => {
    let c: ControlePersonagem | null = null, vivo = true;
    const ts: number[] = [];
    import("../../../shared/personagem.js")
      .then(({ montarPersonagem }) => montarPersonagem(host.current!, { glb: convertFileSrc(corpo), enquadre: { margem: 1.02, alturaVoo: 0.45 }, inicial: "pousoHeroico", fps: 50, segueMouse: false }))
      .then((x) => {
        if (!vivo) return x.destruir();
        c = x;
        ts.push(window.setTimeout(() => c?.estado("comemoracao"), 1500));
      })
      // sem 3D (WebGL indisponível, limite de contextos...) fica só a fala
      .catch((e) => { console.warn("comemoração sem 3D:", e); if (vivo) setSem3d(true); });
    ts.push(window.setTimeout(() => setSaindo(true), 6000));
    ts.push(window.setTimeout(aoFechar, 6600));
    return () => { vivo = false; ts.forEach(clearTimeout); c?.destruir(); };
  }, [corpo]);
  return (
    <button className={`comemora${saindo ? " comemora--sai" : ""}${sem3d ? " comemora--sem3d" : ""}`} onClick={aoFechar} aria-label="Fechar comemoração do J.J" title="Clique para fechar">
      <div className="comemora__palco" ref={host} />
      <span className="comemora__fala">{frase}</span>
    </button>
  );
}
