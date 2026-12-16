// Backup (RF-071): exportar e importar progresso, notas, snippets, tempo e ajustes.
import { useState } from "react";
import { ask, open, save } from "@tauri-apps/plugin-dialog";
import { api, erroTexto } from "../api";
import { Icone } from "./base";

const NOMES: Record<string, string> = {
  config: "ajustes", workspace: "projetos (só a lista)", nota: "notas", snippet: "snippets", academy_item: "progresso", academy_tentativa: "tentativas",
  academy_favorito: "favoritos", academy_rascunho: "rascunhos", academy_solucao: "soluções consultadas", tempo_ativo: "dias de tempo ativo",
};

export function Backup({ avisar }: { avisar: (t: "ok" | "erro", s: string) => void }) {
  const [ocupado, setOcupado] = useState(false);
  const hoje = new Date().toISOString().slice(0, 10);

  const exportar = async () => {
    const destino = await save({ title: "Salvar backup do Praxis CK", defaultPath: `praxisck-backup-${hoje}.json`, filters: [{ name: "Backup do Praxis CK", extensions: ["json"] }] });
    if (!destino) return;
    setOcupado(true);
    try { await api.backupExportar(destino); avisar("ok", "Backup salvo."); } catch (e) { avisar("erro", erroTexto(e)); } finally { setOcupado(false); }
  };

  const importar = async () => {
    const origem = await open({ title: "Escolher backup do Praxis CK", multiple: false, directory: false, filters: [{ name: "Backup do Praxis CK", extensions: ["json"] }] });
    if (!origem || Array.isArray(origem)) return;
    setOcupado(true);
    try {
      const r = await api.backupLer(origem);
      const itens = r.contagens.filter(([, n]) => n > 0).map(([t, n]) => `${n} ${NOMES[t] ?? t}`).join(", ") || "nada";
      const quando = r.criadoEm ? new Date(r.criadoEm).toLocaleString("pt-BR") : "data desconhecida";
      const ok = await ask(`Backup de ${quando}${r.versaoApp ? ` (Praxis CK ${r.versaoApp})` : ""} com: ${itens}.\n\nIsso SUBSTITUI o progresso, as notas, os snippets e os ajustes deste PC. Antes, o app guarda uma cópia do estado atual na pasta de dados (backups), para você poder voltar.\n\nOs arquivos dos seus projetos não mudam.`, { title: "Importar backup?", kind: "warning", okLabel: "Substituir", cancelLabel: "Cancelar" });
      if (!ok) return;
      const [, antes] = await api.backupImportar(origem);
      avisar("ok", `Backup importado. O estado anterior ficou em ${antes}. Reabrindo…`);
      setTimeout(() => window.location.reload(), 1500);
    } catch (e) { avisar("erro", erroTexto(e)); } finally { setOcupado(false); }
  };

  return (
    <>
      <p className="painel-rotulo">BACKUP</p>
      <div className="cartao">
      <p className="mentor__nota">Leva progresso, tentativas, notas, snippets, tempo ativo e ajustes num arquivo <code>.json</code> (por exemplo, para outro PC). O código dos projetos fica nas pastas deles; copie as pastas se quiser levá-las. A chave da Gemini nunca entra no backup.</p>
      <div className="linha-botoes">
        <button className="botao" onClick={exportar} disabled={ocupado}><Icone nome="baixar" /> Exportar</button>
        <button className="botao" onClick={importar} disabled={ocupado}><Icone nome="pasta" /> Importar…</button>
      </div>
      </div>
    </>
  );
}
