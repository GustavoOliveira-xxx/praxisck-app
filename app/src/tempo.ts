// Tempo ativo de estudo (RF-047). Só conta enquanto a janela está em foco e
// alguém mexeu nela no último minuto. Nada de meta, cobrança ou "sequência
// perdida": é só um número para você se orientar. Fica no SQLite local.
import { api } from "./api";

export type Area = "aprender" | "construir" | "desafios" | "outros";
const PASSO = 15; // segundos por tique
const OCIOSO = 60_000; // sem teclado/mouse por 1 min: para de contar

export const diaLocal = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Liga o contador; `area()` diz onde a pessoa está agora. Devolve o desligar. */
export function contarTempo(area: () => Area): () => void {
  let ultimo = Date.now();
  const pend = new Map<string, number>(); // "dia|area" -> segundos
  const mexeu = () => { ultimo = Date.now(); };
  const eventos = ["keydown", "pointerdown", "pointermove", "wheel"] as const;
  eventos.forEach((e) => window.addEventListener(e, mexeu, { passive: true }));
  const enviar = () => {
    for (const [k, s] of pend) {
      const [dia, a] = k.split("|");
      api.tempoSomar(dia, a, s).catch(() => { /* perde no máximo um minuto */ });
    }
    pend.clear();
  };
  let n = 0;
  const t = window.setInterval(() => {
    if (document.hasFocus() && document.visibilityState === "visible" && Date.now() - ultimo < OCIOSO) {
      const k = `${diaLocal()}|${area()}`;
      pend.set(k, (pend.get(k) ?? 0) + PASSO);
    }
    if (++n % 4 === 0) enviar(); // grava a cada minuto
  }, PASSO * 1000);
  const sair = () => { if (document.visibilityState === "hidden") enviar(); };
  document.addEventListener("visibilitychange", sair);
  window.addEventListener("beforeunload", enviar);
  return () => {
    window.clearInterval(t); enviar();
    eventos.forEach((e) => window.removeEventListener(e, mexeu));
    document.removeEventListener("visibilitychange", sair);
    window.removeEventListener("beforeunload", enviar);
  };
}

export const duracao = (s: number) => {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h ? `${h} h ${String(m).padStart(2, "0")} min` : `${m} min`;
};
