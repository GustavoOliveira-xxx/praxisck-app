import { useEffect, useState, type ReactNode } from "react";
import { ask, open } from "@tauri-apps/plugin-dialog";
import { api, erroTexto, type Jdk, type Mascote, type Nota } from "../api";
import { Icone } from "./base";

/* ---------------- Ajustes (RF-070) ---------------- */
export interface Config { fonte: number; autosave: boolean; mascote: boolean; boasVindas: boolean; timeout: number; jdk: string; analise: boolean }

export function Ajustes({ cfg, mudar, jdks, detectando, aoDetectar, aoManual, mascote, aoMascote, pastaDados, versao, avisar, extra }: {
  cfg: Config; mudar: (c: Partial<Config>) => void; jdks: Jdk[]; detectando: boolean; aoDetectar: () => void; aoManual: (j: Jdk) => void;
  mascote: Mascote | null; aoMascote: (m: Mascote | null) => void; pastaDados: string; versao: string; avisar: (t: "ok" | "erro", s: string) => void; extra?: ReactNode;
}) {
  const escolherJdk = async () => {
    const pasta = await open({ directory: true, title: "Pasta do JDK (a que contém bin)" });
    if (typeof pasta !== "string") return;
    try { const j = await api.jdkManual(pasta); aoManual(j); avisar("ok", `JDK ${j.versao} adicionado.`); } catch (e) { avisar("erro", erroTexto(e)); }
  };
  const importar = async () => {
    const pasta = await open({ directory: true, title: "Pasta com os arquivos do personagem (mascot)" });
    if (typeof pasta !== "string") return;
    try { aoMascote(await api.mascoteImportar(pasta)); avisar("ok", "Personagem importado para a pasta de dados do app."); } catch (e) { avisar("erro", erroTexto(e)); }
  };
  return (
    <aside className="lateral" aria-label="Ajustes">
      <p className="painel-rotulo">JAVA</p>
      <div className="cartao">
        {detectando && <p className="vazio"><span className="giro" /> Procurando JDKs…</p>}
        {!detectando && jdks.length === 0 && <p className="vazio">Nenhum JDK encontrado. Instale um (ex.: Eclipse Temurin) ou aponte a pasta manualmente.</p>}
        <ul className="jdks" role="radiogroup" aria-label="JDK">
          {jdks.map((j) => (
            <li key={j.home}>
              <button role="radio" aria-checked={cfg.jdk === j.home} className={cfg.jdk === j.home ? "on" : ""} onClick={() => mudar({ jdk: j.home })}>
                <b>Java {j.versao}</b><small>{j.fornecedor} · {j.origem}</small><code>{j.home}</code>
              </button>
            </li>
          ))}
        </ul>
        <div className="linha-botoes">
          <button className="botao" onClick={aoDetectar}><Icone nome="radar" /> Procurar de novo</button>
          <button className="botao" onClick={escolherJdk}><Icone nome="pasta" /> Escolher pasta</button>
        </div>
      </div>

      <p className="painel-rotulo">EDITOR</p>
      <div className="cartao">
        <label className="ajuste">Tamanho da fonte <span><button onClick={() => mudar({ fonte: Math.max(11, cfg.fonte - 1) })} aria-label="Diminuir">−</button><b>{cfg.fonte}</b><button onClick={() => mudar({ fonte: Math.min(24, cfg.fonte + 1) })} aria-label="Aumentar">+</button></span></label>
        <label className="ajuste">Salvar automaticamente <input type="checkbox" className="chave" checked={cfg.autosave} onChange={(e) => mudar({ autosave: e.target.checked })} /></label>
        <label className="ajuste">Tempo máximo de execução
          <select value={cfg.timeout} onChange={(e) => mudar({ timeout: +e.target.value })}>
            <option value={0}>sem limite (cancelar à mão)</option><option value={30}>30 s</option><option value={120}>2 min</option><option value={600}>10 min</option>
          </select>
        </label>
      </div>

      {extra}

      <p className="painel-rotulo">PERSONAGEM</p>
      <div className="cartao">
        <label className="ajuste">Mostrar personagem <input type="checkbox" className="chave" checked={cfg.mascote} onChange={(e) => mudar({ mascote: e.target.checked })} /></label>
        <label className="ajuste">Cena de boas-vindas <input type="checkbox" className="chave" checked={cfg.boasVindas} onChange={(e) => mudar({ boasVindas: e.target.checked })} /></label>
        <p className="ajuste__info">{mascote?.totem || mascote?.corpo ? `Personagem instalado: ${[mascote.totem && "totem", mascote.corpo && "corpo inteiro"].filter(Boolean).join(" e ")}.` : "Sem os arquivos do personagem: o app mostra o emblema."}</p>
        <div className="linha-botoes">
          <button className="botao" onClick={importar}><Icone nome="baixar" /> Importar personagem</button>
          {(mascote?.totem || mascote?.corpo) && <button className="botao" onClick={async () => { await api.mascoteRemover(); aoMascote(await api.mascote()); }}><Icone nome="xis" /> Remover</button>}
        </div>
      </div>

      <p className="painel-rotulo">SOBRE</p>
      <div className="cartao ajuste__info">
        <p>Praxis CK {versao} · tudo local, sem conta e sem telemetria.</p>
        <p>Dados do app: <code>{pastaDados}</code></p>
      </div>
    </aside>
  );
}

/* ---------------- Notas (RF-017) ---------------- */
export function Notas({ avisar }: { avisar: (t: "ok" | "erro", s: string) => void }) {
  const [notas, setNotas] = useState<Nota[]>([]);
  const [edit, setEdit] = useState<{ id: number | null; titulo: string; corpo: string } | null>(null);
  const [busca, setBusca] = useState("");
  const carregar = () => api.notas().then(setNotas).catch((e) => avisar("erro", erroTexto(e)));
  useEffect(() => { carregar(); }, []);
  const salvar = async () => {
    if (!edit || !edit.titulo.trim()) return;
    try { await api.notaSalvar(edit.id, edit.titulo.trim(), edit.corpo, null); setEdit(null); carregar(); } catch (e) { avisar("erro", erroTexto(e)); }
  };
  const filtradas = notas.filter((n) => (n.titulo + n.corpo).toLowerCase().includes(busca.toLowerCase()));
  return (
    <aside className="lateral" aria-label="Notas">
      <p className="painel-rotulo">NOTAS <span>{notas.length}</span></p>
      <div className="linha-botoes">
        <input className="campo campo--pequeno" placeholder="Buscar notas" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar notas" />
        <button className="botao botao--verde" onClick={() => setEdit({ id: null, titulo: "", corpo: "" })}><Icone nome="escrever" /> Nova</button>
      </div>
      {edit && (
        <div className="cartao nota-edit">
          <input className="campo" placeholder="Título" value={edit.titulo} onChange={(e) => setEdit({ ...edit, titulo: e.target.value })} autoFocus aria-label="Título da nota" />
          <textarea className="campo" rows={7} placeholder="O que você aprendeu?" value={edit.corpo} onChange={(e) => setEdit({ ...edit, corpo: e.target.value })} aria-label="Texto da nota" />
          <div className="linha-botoes"><button className="botao" onClick={() => setEdit(null)}>Cancelar</button><button className="botao botao--verde" onClick={salvar}>Salvar</button></div>
        </div>
      )}
      <ul className="notas">
        {filtradas.map((n) => (
          <li key={n.id} className="cartao nota">
            <div className="nota__topo"><b>{n.titulo}</b>
              <span>
                <button aria-label="Editar nota" onClick={() => setEdit({ id: n.id, titulo: n.titulo, corpo: n.corpo })}><Icone nome="escrever" /></button>
                <button aria-label="Excluir nota" onClick={async () => { if (await ask(`Excluir a nota "${n.titulo}"?`, { title: "Excluir nota", kind: "warning", okLabel: "Excluir", cancelLabel: "Cancelar" })) { await api.notaExcluir(n.id); carregar(); } }}><Icone nome="xis" /></button>
              </span>
            </div>
            <p>{n.corpo}</p>
            <small>{new Date(n.atualizadoEm).toLocaleString("pt-BR")}</small>
          </li>
        ))}
        {!edit && filtradas.length === 0 && <p className="vazio">Nenhuma nota ainda. Anote o que aprender: fica salvo no seu computador.</p>}
      </ul>
    </aside>
  );
}

/* ---------------- Em breve (seções dos próximos marcos, sem botões falsos) ---------------- */
export function EmBreve({ titulo, marco, texto, icone }: { titulo: string; marco: string; texto: string; icone: string }) {
  return (
    <aside className="lateral" aria-label={titulo}>
      <p className="painel-rotulo">{titulo.toUpperCase()}</p>
      <div className="cartao em-breve">
        <Icone nome={icone} classe="ic--brilho" className="em-breve__ic" />
        <b>{titulo}</b>
        <span className="chip chip--ambar">{marco}</span>
        <p>{texto}</p>
      </div>
    </aside>
  );
}
