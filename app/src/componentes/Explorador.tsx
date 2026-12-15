import { useState } from "react";
import type { No } from "../api";
import { Icone } from "./base";

interface Props {
  arvore: No | null;
  ativo: string | null;
  sujos: Set<string>;
  erros: Set<string>;
  aoAbrir: (rel: string) => void;
  aoNovo: (pasta: boolean, dentro: string) => void;
  aoRenomear: (rel: string) => void;
  aoExcluir: (rel: string) => void;
  aoAbrirPasta: () => void;
  aoNovoProjeto: () => void;
  aoAtualizar: () => void;
}

export function Explorador(p: Props) {
  const [abertas, setAbertas] = useState<Set<string>>(() => new Set(["src"]));
  const [sel, setSel] = useState<string>("");
  const alterna = (rel: string) => setAbertas((s) => { const n = new Set(s); n.has(rel) ? n.delete(rel) : n.add(rel); return n; });
  const pastaSel = (() => {
    if (!p.arvore || !sel) return "";
    const acha = (n: No): No | null => (n.rel === sel ? n : n.filhos.reduce<No | null>((a, f) => a || acha(f), null));
    const no = acha(p.arvore);
    return no?.pasta ? no.rel : sel.split("/").slice(0, -1).join("/");
  })();

  const item = (n: No, prof: number) => {
    const aberto = abertas.has(n.rel);
    const cls = ["arv__item", n.pasta ? "arv__pasta" : "arv__arq", aberto ? "aberta" : "", p.ativo === n.rel ? "arv__arq--ativo" : "", sel === n.rel ? "sel" : "", p.erros.has(n.rel) ? "tem-erro" : ""].join(" ");
    return (
      <li key={n.rel} role="treeitem" aria-expanded={n.pasta ? aberto : undefined} aria-selected={sel === n.rel}>
        <button className={cls} style={{ paddingLeft: 8 + prof * 14 }}
          onClick={() => { setSel(n.rel); n.pasta ? alterna(n.rel) : p.aoAbrir(n.rel); }}
          onKeyDown={(e) => { if (e.key === "F2") p.aoRenomear(n.rel); if (e.key === "Delete") p.aoExcluir(n.rel); }}>
          {n.pasta ? <span className="arv__seta" /> : <i className={`ic-arq ${n.nome.endsWith(".java") ? "ic-java" : n.nome.endsWith(".md") ? "ic-md" : "ic-txt"}`} />}
          <span className="arv__nome">{n.nome}</span>
          {p.sujos.has(n.rel) && <b className="pt-mod" title="Alterado e não salvo" />}
        </button>
        {n.pasta && aberto && n.filhos.length > 0 && <ul role="group">{n.filhos.map((f) => item(f, prof + 1))}</ul>}
      </li>
    );
  };

  return (
    <aside className="explorador" aria-label="Explorador de arquivos">
      <div className="painel-rotulo">
        PROJETO <span title={p.arvore?.nome}>{p.arvore?.nome ?? "nenhum"}</span>
      </div>
      {p.arvore ? (
        <>
          <div className="arv__ferramentas">
            <button title="Novo arquivo" aria-label="Novo arquivo" onClick={() => p.aoNovo(false, pastaSel)}><Icone nome="codigo" /></button>
            <button title="Nova pasta" aria-label="Nova pasta" onClick={() => p.aoNovo(true, pastaSel)}><Icone nome="pasta" /></button>
            <button title="Renomear (F2)" aria-label="Renomear" disabled={!sel} onClick={() => sel && p.aoRenomear(sel)}><Icone nome="escrever" /></button>
            <button title="Mover para a Lixeira (Delete)" aria-label="Excluir" disabled={!sel} onClick={() => sel && p.aoExcluir(sel)}><Icone nome="xis" /></button>
            <button title="Atualizar" aria-label="Atualizar" onClick={p.aoAtualizar}><Icone nome="radar" /></button>
          </div>
          <ul className="arv" role="tree">{p.arvore.filhos.map((n) => item(n, 0))}</ul>
          {p.arvore.filhos.length === 0 && <p className="vazio">Pasta vazia. Crie um arquivo .java para começar.</p>}
        </>
      ) : (
        <div className="explorador__vazio">
          <p>Nenhum projeto aberto.</p>
          <button className="botao botao--verde" onClick={p.aoNovoProjeto}><Icone nome="construir" /> Novo projeto</button>
          <button className="botao" onClick={p.aoAbrirPasta}><Icone nome="pasta" /> Abrir pasta</button>
        </div>
      )}
    </aside>
  );
}
