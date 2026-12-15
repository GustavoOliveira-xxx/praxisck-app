import { useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { api, erroTexto, type Jdk } from "../api";
import { Emblema, Icone } from "./base";

/** Primeiro uso (seção 3.1): JDK real → pasta de trabalho. Dispensável. */
export function Onboarding({ jdks, detectando, jdkSel, aoJdk, aoManual, aoPronto, aoPular, cabeca }: {
  cabeca?: string | null;
  jdks: Jdk[]; detectando: boolean; jdkSel: string; aoJdk: (h: string) => void; aoManual: (j: Jdk) => void; aoPronto: (raiz: string) => void; aoPular: () => void;
}) {
  const [passo, setPasso] = useState(0);
  const [erro, setErro] = useState("");
  const [nome, setNome] = useState("primeiro-projeto");

  const manual = async () => {
    const p = await open({ directory: true, title: "Pasta do JDK" });
    if (typeof p !== "string") return;
    try { aoManual(await api.jdkManual(p)); setErro(""); } catch (e) { setErro(erroTexto(e)); }
  };
  const criar = async () => {
    try {
      const pai = await api.pastaProjetos();
      const raiz = await api.projetoNovo(pai, nome.trim(), "console");
      aoPronto(raiz);
    } catch (e) { setErro(erroTexto(e)); }
  };
  const abrir = async () => {
    const p = await open({ directory: true, title: "Abrir pasta de projeto" });
    if (typeof p === "string") aoPronto(p);
  };

  return (
    <div className="onb" role="dialog" aria-modal="true" aria-label="Primeiros passos">
      <div className="onb__caixa">
        <div className="onb__lado">
          {cabeca ? <img className="onb__jj" src={cabeca} alt="J.J" /> : <Emblema className="onb__emblema" />}
          <ol className="onb__passos">
            {["Boas-vindas", "Java no seu PC", "Seu primeiro projeto"].map((t, i) => <li key={t} className={i === passo ? "on" : i < passo ? "ok" : ""}>{t}</li>)}
          </ol>
          <button className="onb__pular" onClick={aoPular}>Pular por agora</button>
        </div>
        <div className="onb__conteudo" key={passo}>
          {passo === 0 && (
            <>
              <p className="modal__rotulo">PRAXIS CK</p>
              <h1>Seu laboratório de Java, no seu computador.</h1>
              <p>Aqui você escreve, compila e roda Java de verdade, offline, sem conta e sem pagar nada. Nada do que você faz sai do seu PC.</p>
              <ul className="onb__fatos">
                <li><Icone nome="compilar" /> Compila com o javac do JDK instalado</li>
                <li><Icone nome="terminal" /> Terminal com entrada para o Scanner</li>
                <li><Icone nome="escudo" /> Projetos só rodam depois que você confia neles</li>
              </ul>
              <button className="botao botao--verde botao--grande" onClick={() => setPasso(1)}>Começar <Icone nome="seta" /></button>
            </>
          )}
          {passo === 1 && (
            <>
              <p className="modal__rotulo">PASSO 1 DE 2</p>
              <h1>Qual Java vamos usar?</h1>
              <p>Procurei os JDKs instalados. Escolha um; dá para trocar depois em Ajustes.</p>
              {detectando && <p className="vazio"><span className="giro" /> Procurando…</p>}
              <ul className="jdks" role="radiogroup" aria-label="JDK">
                {jdks.map((j) => (
                  <li key={j.home}><button role="radio" aria-checked={jdkSel === j.home} className={jdkSel === j.home ? "on" : ""} onClick={() => aoJdk(j.home)}>
                    <b>Java {j.versao}</b><small>{j.fornecedor} · {j.origem}</small><code>{j.home}</code></button></li>
                ))}
              </ul>
              {!detectando && jdks.length === 0 && (
                <div className="cartao aviso-jdk">
                  <b>Nenhum JDK encontrado.</b>
                  <p>Instale um JDK gratuito, por exemplo o Eclipse Temurin, e volte aqui. No cmd: <code>winget install EclipseAdoptium.Temurin.21.JDK</code>. O editor funciona mesmo sem ele; só executar fica bloqueado.</p>
                </div>
              )}
              {erro && <p className="erro-txt">{erro}</p>}
              <div className="linha-botoes">
                <button className="botao" onClick={manual}><Icone nome="pasta" /> Escolher pasta do JDK</button>
                <span style={{ flex: 1 }} />
                <button className="botao botao--verde" onClick={() => setPasso(2)}>Continuar <Icone nome="seta" /></button>
              </div>
            </>
          )}
          {passo === 2 && (
            <>
              <p className="modal__rotulo">PASSO 2 DE 2</p>
              <h1>Onde você vai praticar?</h1>
              <p>Crio um projeto de exemplo em <code>Documentos\Praxis CK</code>, ou você abre uma pasta que já tem.</p>
              <div className="onb__opcoes">
                <div className="cartao">
                  <b><Icone nome="construir" /> Criar projeto de exemplo</b>
                  <input className="campo" value={nome} onChange={(e) => setNome(e.target.value)} aria-label="Nome do projeto" spellCheck={false} />
                  <button className="botao botao--verde" onClick={criar}>Criar e abrir</button>
                </div>
                <div className="cartao">
                  <b><Icone nome="pasta" /> Abrir pasta existente</b>
                  <p>Pastas abertas começam como não confiáveis: o código só roda depois que você confirmar.</p>
                  <button className="botao" onClick={abrir}>Escolher pasta</button>
                </div>
              </div>
              {erro && <p className="erro-txt">{erro}</p>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
