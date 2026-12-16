// "Executar com": classe principal e JDK só deste projeto (RF-021, RF-070).
// Fica guardado no banco por projeto; vazio = automático / padrão do app.
import { useEffect, useState } from "react";
import { api, erroTexto, type Jdk, type Workspace } from "../api";
import { Modal } from "./base";

export function ExecutarCom({ ws, jdks, jdkPadrao, aoMudar, aoFechar, avisar }: {
  ws: Workspace; jdks: Jdk[]; jdkPadrao: string;
  aoMudar: (w: Workspace) => void; aoFechar: () => void; avisar: (t: "ok" | "erro", s: string) => void;
}) {
  const [classes, setClasses] = useState<string[] | null>(null);
  const [classe, setClasse] = useState(ws.classe ?? "");
  const [jdk, setJdk] = useState(ws.jdk ?? "");
  useEffect(() => { api.classesPrincipais(ws.raiz).then(setClasses).catch(() => setClasses([])); }, [ws.raiz]);

  const padrao = jdks.find((j) => j.home === jdkPadrao);
  const sumiuClasse = !!classe && classes !== null && !classes.includes(classe);
  const sumiuJdk = !!jdk && !jdks.some((j) => j.home === jdk);

  const salvar = async () => {
    try {
      await api.workspaceAjustar(ws.raiz, jdk || null, classe || null);
      aoMudar({ ...ws, jdk: jdk || null, classe: classe || null });
      avisar("ok", "Guardado só para este projeto.");
      aoFechar();
    } catch (e) { avisar("erro", erroTexto(e)); }
  };

  return (
    <Modal titulo="Executar com" rotulo={ws.nome.toUpperCase()} aoFechar={aoFechar}>
      <p className="modal__texto">Vale só para este projeto. O resto dos projetos continua com o automático e o JDK escolhido em Ajustes.</p>
      <label className="ajuste ajuste--largo">Classe principal
        <select value={classe} onChange={(e) => setClasse(e.target.value)} disabled={classes === null}>
          <option value="">Automático{classes?.[0] ? ` (${classes[0]})` : ""}</option>
          {classes?.map((c) => <option key={c} value={c}>{c}</option>)}
          {sumiuClasse && <option value={classe}>{classe} (não encontrada)</option>}
        </select>
      </label>
      {classes !== null && classes.length === 0 && <p className="modal__nota">Nenhuma classe com <code>public static void main</code> neste projeto ainda.</p>}
      {sumiuClasse && <p className="modal__nota modal__nota--alerta">A classe guardada não existe mais ou perdeu o main. Escolha outra.</p>}
      <label className="ajuste ajuste--largo">JDK deste projeto
        <select value={jdk} onChange={(e) => setJdk(e.target.value)}>
          <option value="">Padrão do app{padrao ? ` (Java ${padrao.versao})` : ""}</option>
          {jdks.map((j) => <option key={j.home} value={j.home}>Java {j.versao} · {j.fornecedor || j.origem}</option>)}
          {sumiuJdk && <option value={jdk}>{jdk} (não encontrado)</option>}
        </select>
      </label>
      {sumiuJdk && <p className="modal__nota modal__nota--alerta">Esse JDK não foi encontrado neste PC; enquanto isso o app usa o padrão.</p>}
      <div className="modal__acoes">
        <button className="botao" onClick={aoFechar}>Cancelar</button>
        <button className="botao botao--verde" onClick={salvar}>Guardar</button>
      </div>
    </Modal>
  );
}
