import { useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { erroTexto } from "../api";
import { apiLsp, type EstadoLsp, type SituacaoLsp } from "../lsp";
import { Icone } from "./base";

const MB = (b: number) => (b / 1048576).toFixed(1).replace(".", ",");

/** Ajustes da análise avançada (Eclipse JDT LS): instalar só com um clique do usuário. */
export function Analise({ ligada, aoLigar, situacao, estado, aoMudou, avisar }: {
  ligada: boolean; aoLigar: (v: boolean) => void; situacao: SituacaoLsp | null; estado: EstadoLsp;
  aoMudou: () => void; avisar: (t: "ok" | "erro", s: string) => void;
}) {
  const [baixando, setBaixando] = useState<[number, number] | null>(null);
  const instalar = async () => {
    setBaixando([0, 0]);
    try { await apiLsp.instalar((a, b) => setBaixando([a, b])); avisar("ok", "Análise avançada instalada."); aoLigar(true); aoMudou(); }
    catch (e) { avisar("erro", erroTexto(e)); }
    finally { setBaixando(null); }
  };
  const deArquivo = async () => {
    const f = await open({ title: "Arquivo jdt-language-server-*.tar.gz", filters: [{ name: "jdtls", extensions: ["gz"] }] });
    if (typeof f !== "string") return;
    setBaixando([0, 0]);
    try { await apiLsp.instalarArquivo(f); avisar("ok", "Análise avançada instalada."); aoLigar(true); aoMudou(); }
    catch (e) { avisar("erro", erroTexto(e)); }
    finally { setBaixando(null); }
  };
  const remover = async () => {
    try { await apiLsp.remover(); avisar("ok", "Análise avançada removida."); aoMudou(); } catch (e) { avisar("erro", erroTexto(e)); }
  };
  const semJava = situacao && !situacao.javaServidor;
  const rotulo: Record<EstadoLsp, string> = { desligado: "desligada", iniciando: "iniciando…", carregando: "lendo o projeto…", pronto: "ativa neste projeto", erro: "parou (abra o projeto de novo)" };
  return (
    <>
      <p className="painel-rotulo">ANÁLISE AVANÇADA</p>
      <div className="cartao">
        <p className="ajuste__info">
          O J.J passa a entender o código como o IntelliJ: lambdas, genéricos, chamadas encadeadas, erros enquanto você digita (sem salvar) e correções com <kbd>Ctrl .</kbd>.
          Usa o Eclipse JDT Language Server {situacao?.versao ?? ""} (licença EPL-2.0), baixado de download.eclipse.org e conferido por SHA-256.
          Ocupa uns 110 MB no disco (programa + índice) e de 250 a 700 MB de memória só enquanto um projeto está aberto. Nada do seu código sai do computador.
        </p>
        {semJava && <p className="ajuste__info ajuste__alerta">Precisa de um JDK 25 ou mais novo instalado para rodar o analisador (o projeto pode continuar em qualquer versão).</p>}
        {situacao?.instalado ? (
          <>
            <label className="ajuste">Usar análise avançada <input type="checkbox" className="chave" checked={ligada} onChange={(e) => aoLigar(e.target.checked)} /></label>
            <p className="ajuste__info">Situação: <b>{ligada ? rotulo[estado] : "desligada"}</b>{situacao.javaServidor ? <> · roda com <code>{situacao.javaServidor}</code></> : null}</p>
            <div className="linha-botoes"><button className="botao" onClick={remover}><Icone nome="xis" /> Remover</button></div>
          </>
        ) : baixando ? (
          <div className="baixando" role="progressbar" aria-valuenow={baixando[1] ? Math.round((baixando[0] / baixando[1]) * 100) : undefined}>
            <span className="giro giro--mini" /> {baixando[0] ? `Baixando ${MB(baixando[0])}${baixando[1] ? ` de ${MB(baixando[1])}` : ""} MB…` : "Preparando…"}
            <i style={{ width: baixando[1] ? `${(baixando[0] / baixando[1]) * 100}%` : "8%" }} />
          </div>
        ) : (
          <div className="linha-botoes">
            <button className="botao botao--verde" onClick={instalar}><Icone nome="baixar" /> Baixar e instalar (50 MB)</button>
            <button className="botao" onClick={deArquivo} title="Para instalar sem internet: o .tar.gz da versão exata">Usar arquivo baixado</button>
          </div>
        )}
      </div>
    </>
  );
}
