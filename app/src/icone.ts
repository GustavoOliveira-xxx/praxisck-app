// Ícone da janela/barra de tarefas com o J.J: a cabeça importada sobre um
// fundo tecnológico na cor dele. Gerado em tempo de execução a partir dos
// arquivos privados (nada disso vai para o instalador ou para o repositório).
import { invoke } from "@tauri-apps/api/core";

export async function desenharIconeJJ(tamanho = 256): Promise<Blob> {
  // bytes pelo IPC: imagem de outra origem (asset://) deixaria o canvas bloqueado
  const bytes = await invoke<ArrayBuffer>("mascote_cabeca");
  const blob = new Blob([bytes], { type: "image/png" });
  const img = await createImageBitmap(blob);
  const c = document.createElement("canvas"); c.width = c.height = tamanho;
  const g = c.getContext("2d")!; const t = tamanho;
  const r = t * 0.22;
  g.beginPath(); g.roundRect(t * 0.02, t * 0.02, t * 0.96, t * 0.96, r); g.closePath();
  const fundo = g.createLinearGradient(0, 0, t, t); fundo.addColorStop(0, "#1a2530"); fundo.addColorStop(1, "#05080b");
  g.fillStyle = fundo; g.fill();
  g.save(); g.clip();
  // grade e brilho verde
  g.strokeStyle = "rgba(139,234,72,.16)"; g.lineWidth = Math.max(1, t / 160);
  for (let x = 0; x <= t; x += t / 12) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, t); g.stroke(); g.beginPath(); g.moveTo(0, x); g.lineTo(t, x); g.stroke(); }
  const brilho = g.createRadialGradient(t / 2, t * 0.46, 0, t / 2, t * 0.46, t * 0.55);
  brilho.addColorStop(0, "rgba(139,234,72,.55)"); brilho.addColorStop(.55, "rgba(139,234,72,.12)"); brilho.addColorStop(1, "rgba(139,234,72,0)");
  g.fillStyle = brilho; g.fillRect(0, 0, t, t);
  // anel do emblema
  g.strokeStyle = "rgba(185,193,204,.55)"; g.lineWidth = t * 0.022; g.beginPath(); g.arc(t / 2, t * 0.48, t * 0.4, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = "rgba(139,234,72,.8)"; g.lineWidth = t * 0.012;
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; g.beginPath(); g.moveTo(t / 2 + Math.cos(a) * t * 0.35, t * 0.48 + Math.sin(a) * t * 0.35); g.lineTo(t / 2 + Math.cos(a) * t * 0.37, t * 0.48 + Math.sin(a) * t * 0.37); g.stroke(); }
  // cabeça
  const escala = Math.min((t * 0.96) / img.width, (t * 0.88) / img.height);
  const w = img.width * escala, h = img.height * escala;
  g.shadowColor = "rgba(0,0,0,.6)"; g.shadowBlur = t * 0.04; g.shadowOffsetY = t * 0.015;
  g.drawImage(img, (t - w) / 2, t * 0.53 - h / 2, w, h);
  g.restore();
  g.strokeStyle = "rgba(139,234,72,.7)"; g.lineWidth = t * 0.018;
  g.beginPath(); g.roundRect(t * 0.03, t * 0.03, t * 0.94, t * 0.94, r * 0.95); g.stroke();
  return await new Promise<Blob>((ok, falha) => c.toBlob((b) => (b ? ok(b) : falha(new Error("toBlob"))), "image/png"));
}

export async function aplicarIconeJJ(cabeca: string | null) {
  if (!cabeca) return;
  try {
    const png = await desenharIconeJJ();
    await invoke("icone_janela", { png: Array.from(new Uint8Array(await png.arrayBuffer())) });
  } catch (e) { console.warn("ícone do J.J", e); }
}
