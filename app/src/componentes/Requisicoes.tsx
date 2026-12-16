import { useState } from "react";
import { api, erroTexto, type RespostaHttp } from "../api";

/** O que cada status HTTP quer dizer, no tom do J.J. */
export function explicarStatus(s: number): string {
  const m: Record<number, string> = {
    200: "200 OK: deu certo e a resposta veio no corpo.",
    201: "201 Created: algo novo foi criado (é o normal depois de um POST).",
    204: "204 No Content: deu certo, mas não há corpo para mostrar.",
    301: "301: o endereço mudou de lugar para sempre.",
    302: "302: redirecionamento temporário para outro endereço.",
    400: "400 Bad Request: o pedido veio errado (corpo vazio, JSON quebrado, campo faltando). Quem corrige é quem chama.",
    401: "401: precisa se identificar (login ou chave da API).",
    403: "403: identificado, mas sem permissão para isso.",
    404: "404 Not Found: esse caminho não existe na API. Confira o endereço e o createContext.",
    405: "405 Method Not Allowed: o caminho existe, mas não aceita esse método (ex.: DELETE onde só tem GET e POST).",
    409: "409: conflito com o estado atual (ex.: algo que já existe).",
    415: "415: o tipo do corpo não é o esperado (Content-Type).",
    429: "429: pedidos demais em pouco tempo. Espere um pouco.",
    500: "500: a API quebrou por dentro. Olhe o Terminal: a exceção aparece lá com a linha.",
    503: "503: a API está fora do ar ou sobrecarregada.",
  };
  if (m[s]) return m[s];
  if (s >= 500) return `${s}: erro do lado do servidor (a API).`;
  if (s >= 400) return `${s}: erro do lado de quem pediu (o pedido).`;
  if (s >= 300) return `${s}: redirecionamento.`;
  return `${s}: sucesso.`;
}

const EXEMPLOS = [
  { metodo: "GET", caminho: "/ola", corpo: "" },
  { metodo: "GET", caminho: "/tarefas", corpo: "" },
  { metodo: "POST", caminho: "/tarefas", corpo: "estudar Java" },
];

function bonito(corpo: string, tipo: string): string {
  const t = corpo.trim();
  if (tipo.includes("json") || /^[[{]/.test(t)) {
    try { return JSON.stringify(JSON.parse(t), null, 2); } catch { /* deixa como veio */ }
  }
  return corpo;
}

/** Aba "Requisições": testa a API que o aluno roda no próprio PC (só localhost). */
export function Requisicoes() {
  const [metodo, setMetodo] = useState("GET");
  const [url, setUrl] = useState("http://localhost:8080/ola");
  const [corpo, setCorpo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [resp, setResp] = useState<RespostaHttp | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const comCorpo = metodo !== "GET" && metodo !== "DELETE";

  const enviar = async () => {
    setEnviando(true); setErro(null);
    try { setResp(await api.httpTestar({ metodo, url, corpo: comCorpo ? corpo : null, tipo: /^\s*[[{]/.test(corpo) ? "application/json; charset=utf-8" : null })); }
    catch (e) { setResp(null); setErro(erroTexto(e)); }
    finally { setEnviando(false); }
  };
  const base = url.match(/^http:\/\/[^/]+/)?.[0] ?? "http://localhost:8080";

  return (
    <div className="req">
      <form className="req__linha" onSubmit={(e) => { e.preventDefault(); if (!enviando) enviar(); }}>
        <select className="campo req__metodo" value={metodo} onChange={(e) => setMetodo(e.target.value)} aria-label="Método HTTP">
          {["GET", "POST", "PUT", "PATCH", "DELETE"].map((m) => <option key={m}>{m}</option>)}
        </select>
        <input className="campo" value={url} onChange={(e) => setUrl(e.target.value)} spellCheck={false} aria-label="Endereço da requisição" />
        <button className="botao botao--verde" disabled={enviando}>{enviando ? "Enviando…" : "Enviar"}</button>
      </form>
      <div className="req__exemplos">
        <span>exemplos:</span>
        {EXEMPLOS.map((x) => (
          <button key={x.metodo + x.caminho} type="button" onClick={() => { setMetodo(x.metodo); setUrl(base + x.caminho); setCorpo(x.corpo); }}>{x.metodo} {x.caminho}</button>
        ))}
        <small>só fala com o seu PC (localhost)</small>
      </div>
      {comCorpo && <textarea className="campo req__corpo" rows={2} value={corpo} onChange={(e) => setCorpo(e.target.value)} placeholder='corpo: texto ou JSON, ex.: {"nome": "Ana"}' spellCheck={false} aria-label="Corpo da requisição" />}
      {erro && <p className="req__erro"><b>J.J:</b> {erro}</p>}
      {resp && (
        <div className="req__resp">
          <div className="req__status">
            <b className={`req__codigo req__codigo--${Math.floor(resp.status / 100)}`}>{resp.status} {resp.textoStatus}</b>
            <span>{resp.ms} ms</span>
            {resp.tipo && <span>{resp.tipo}</span>}
          </div>
          <p className="req__jj"><b>J.J:</b> {explicarStatus(resp.status)}</p>
          <pre className="req__corpo-resp">{bonito(resp.corpo, resp.tipo) || "(sem corpo)"}{resp.truncado ? "\n… (cortado em 256 KB)" : ""}</pre>
        </div>
      )}
    </div>
  );
}
