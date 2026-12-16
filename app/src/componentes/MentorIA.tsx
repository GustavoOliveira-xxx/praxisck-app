// Mentor J.J com IA (Gemini, marco M5): ajustes, consentimento, prévia do que
// sai, conversa e os pedidos ("pergunta", "explicar este erro", "próximo passo").
// A interface nunca vê a chave; o núcleo confere consentimento, acesso gratuito
// e limites de novo antes de qualquer envio.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { api, erroTexto, type ModeloGemini, type PedidoMentor, type Preparado, type SituacaoMentor, type TrechoMentor } from "../api";
import { Icone, Modal } from "./base";
import { Md } from "./Pratica";
import type { Config } from "./Paineis";
import { inserirNoEditor, ponte, trechoEmVolta } from "../ponte";
import persona from "../../../content/mentor/persona.md?raw";

type Avisar = (t: "ok" | "erro", s: string) => void;
const hoje = () => new Date().toLocaleDateString("sv-SE"); // AAAA-MM-DD local

const AVISO_GRATIS = "No acesso gratuito da Gemini API o Google pode usar o que você envia para melhorar os produtos dele (confira os termos atuais da Gemini API). Não envie dados pessoais, senhas ou chaves.";

/** Por que o envio direto não está liberado (null = liberado). */
function bloqueio(cfg: Config, sit: SituacaoMentor | null): string | null {
  if (cfg.mentorIa !== "permitir") return cfg.mentorIa === "copiar" ? "Você escolheu só copiar prompts." : "O envio para o Gemini não está permitido.";
  if (!sit?.chave) return "Nenhuma chave guardada (Ajustes > Mentor).";
  if (!cfg.mentorModelo) return "Nenhum modelo escolhido (Ajustes > Mentor).";
  if (!cfg.mentorGratis) return "Falta confirmar em Ajustes que o modelo é gratuito e o projeto está sem faturamento.";
  if (sit.usoHoje >= sit.porDia) return `Limite de hoje atingido (${sit.usoHoje} de ${sit.porDia}).`;
  return null;
}

/** Copia o prompt já montado (persona + texto redigido). A escrita acontece no
 *  mesmo clique, sem esperar o núcleo: o WebView pode recusar depois. */
function copiarPronto(pronto: string, avisar: Avisar) {
  navigator.clipboard.writeText(pronto)
    .then(() => avisar("ok", "Pergunta copiada. Cole no gemini.google.com."))
    .catch(() => avisar("erro", "Não consegui copiar. Tente de novo ou selecione o texto da prévia e use Ctrl+C."));
}

/** Mantém o prompt copiável pronto enquanto o texto muda. */
function useCopiavel(texto: string | undefined) {
  const [pronto, setPronto] = useState<{ de: string; texto: string } | null>(null);
  useEffect(() => {
    if (!texto) return;
    let vivo = true;
    const t = setTimeout(() => api.mentorCopiavel(texto).then((c) => vivo && setPronto({ de: texto, texto: c })).catch(() => {}), 150);
    return () => { vivo = false; clearTimeout(t); };
  }, [texto]);
  return pronto && pronto.de === texto ? pronto.texto : null;
}

/* ---------------- Ajustes > Mentor ---------------- */
export function AjustesMentor({ cfg, mudar, avisar }: { cfg: Config; mudar: (c: Partial<Config>) => void; avisar: Avisar }) {
  const [sit, setSit] = useState<SituacaoMentor | null>(null);
  const [chave, setChave] = useState("");
  const [modelos, setModelos] = useState<ModeloGemini[] | null>(null);
  const [buscando, setBuscando] = useState(false);
  const atualizar = () => api.mentorSituacao().then(setSit).catch((e) => avisar("erro", erroTexto(e)));
  useEffect(() => { atualizar(); }, [cfg.mentorPorDia, cfg.mentorPorMinuto]);
  const guardar = async () => {
    try { await api.mentorChaveSalvar(chave); setChave(""); avisar("ok", "Chave guardada no cofre do sistema."); atualizar(); ponte.fantasmaPausado = false; }
    catch (e) { avisar("erro", erroTexto(e)); }
  };
  const apagar = async () => {
    try { await api.mentorChaveApagar(); setModelos(null); avisar("ok", "Chave apagada do cofre."); atualizar(); } catch (e) { avisar("erro", erroTexto(e)); }
  };
  const buscar = async () => {
    setBuscando(true);
    try { const l = await api.mentorModelos(); setModelos(l); if (!l.length) avisar("erro", "A chave não enxerga nenhum modelo de texto."); }
    catch (e) { avisar("erro", erroTexto(e)); } finally { setBuscando(false); }
  };
  const lista = modelos ?? (cfg.mentorModelo ? [{ id: cfg.mentorModelo, nome: cfg.mentorModelo, flash: cfg.mentorModelo.includes("flash") }] : []);
  const liberado = !bloqueio(cfg, sit);
  return (
    <>
      <p className="painel-rotulo">MENTOR COM IA (GEMINI)</p>
      <div className="cartao mentor-aj">
        <p className="ajuste__info">Opcional. Sem isso o J.J continua explicando erros com textos prontos, sem rede. Com sua chave da Gemini API, ele conversa, explica erros em dicas e sugere o próximo passo. Nada é enviado sem você ver antes.</p>

        <label className="ajuste">Envio
          <select value={cfg.mentorIa} onChange={(e) => mudar({ mentorIa: e.target.value as Config["mentorIa"] })}>
            <option value="">perguntar antes</option>
            <option value="permitir">permitir envio</option>
            <option value="copiar">só copiar</option>
            <option value="nao">desligado</option>
          </select>
        </label>

        <div className="mentor-aj__chave">
          <b>Chave</b>
          {sit?.chave ? (
            <span><Icone nome="escudo" /> guardada no cofre do sistema <button className="botao" onClick={apagar}><Icone nome="xis" /> Apagar</button></span>
          ) : (
            <form onSubmit={(e) => { e.preventDefault(); if (chave.trim()) guardar(); }}>
              <input className="campo campo--pequeno" type="password" autoComplete="off" spellCheck={false} placeholder="cole a chave do AI Studio" value={chave} onChange={(e) => setChave(e.target.value)} aria-label="Chave da Gemini API" />
              <button className="botao botao--verde" disabled={!chave.trim()}>Guardar</button>
            </form>
          )}
          <small>Crie em aistudio.google.com ("Get API key"), num projeto <b>sem faturamento</b>. A chave vai direto para o cofre do sistema (no Windows, o Gerenciador de Credenciais): não fica no banco, em arquivo nem na tela.</small>
        </div>

        <div className="mentor-aj__chave">
          <b>Modelo</b>
          <span className="mentor-aj__modelo">
            <select value={cfg.mentorModelo} onChange={(e) => mudar({ mentorModelo: e.target.value, mentorGratis: "" })} disabled={!lista.length}>
              {!cfg.mentorModelo && <option value="">escolha</option>}
              {lista.map((m) => <option key={m.id} value={m.id}>{m.id}{m.flash ? " (Flash)" : ""}</option>)}
            </select>
            <button className="botao" onClick={buscar} disabled={!sit?.chave || buscando}>{buscando ? <span className="giro" /> : <Icone nome="radar" />} Buscar</button>
          </span>
          <small>A lista vem da sua chave. O app não sabe sozinho quais são gratuitos: confira na página de preços da Gemini API ou no AI Studio. Prefira a família Flash.</small>
        </div>

        <label className="ajuste mentor-aj__gratis">
          <input type="checkbox" checked={!!cfg.mentorGratis} disabled={!cfg.mentorModelo} onChange={(e) => mudar({ mentorGratis: e.target.checked ? hoje() : "" })} />
          <span>Conferi que <b>{cfg.mentorModelo || "o modelo"}</b> tem acesso gratuito e que meu projeto do AI Studio está sem faturamento{cfg.mentorGratis ? ` (em ${cfg.mentorGratis.split("-").reverse().join("/")})` : ""}.</span>
        </label>

        <label className="ajuste">Pedidos por minuto
          <input className="campo campo--pequeno campo--num" type="number" min={1} max={sit?.tetoMinuto ?? 10} value={cfg.mentorPorMinuto} onChange={(e) => mudar({ mentorPorMinuto: Math.max(1, Math.min(sit?.tetoMinuto ?? 10, +e.target.value || 1)) })} />
        </label>
        <label className="ajuste">Pedidos por dia
          <input className="campo campo--pequeno campo--num" type="number" min={1} max={sit?.tetoDia ?? 500} value={cfg.mentorPorDia} onChange={(e) => mudar({ mentorPorDia: Math.max(1, Math.min(sit?.tetoDia ?? 500, +e.target.value || 1)) })} />
        </label>
        <small className="ajuste__info">Usados hoje: {sit?.usoHoje ?? 0} de {sit?.porDia ?? cfg.mentorPorDia}. Deixe abaixo do limite que o AI Studio mostra para o seu projeto. Um pedido por vez, 30 s sem resposta cancela, nada de repetir sozinho. O dia do Google vira à meia-noite do Pacífico.</small>

        <label className="ajuste">Sugestão fantasma com IA
          <input type="checkbox" className="chave" checked={cfg.mentorFantasma} disabled={!liberado} onChange={(e) => { ponte.fantasmaPausado = false; mudar({ mentorFantasma: e.target.checked }); }} />
        </label>
        <small className="ajuste__info">Quando as sugestões do próprio app não acham nada e você para 0,9 s no fim de uma linha, manda até ~3.000 caracteres antes do cursor (sem prévia, com a mesma redação) e mostra até 6 linhas em cinza. Cada palpite conta nos limites.</small>

        <p className="mentor-aj__aviso"><Icone nome="alerta" /> {AVISO_GRATIS}</p>
      </div>
    </>
  );
}

/* ---------------- conversa ---------------- */
export interface Msg {
  id: number;
  quem: "aluno" | "jj";
  texto: string;
  /** pedido que gerou a resposta (para a próxima dica) */
  pedido?: Omit<PedidoMentor, "conversa" | "raiz" | "projeto">;
  envio?: number;
  fim?: boolean;
  erro?: string;
  /** texto que saiu (ou ia sair): para copiar quando a IA falha */
  enviado?: string;
}

interface Previa { prep: Preparado; sit: SituacaoMentor; rotulo: string; resolver: (r: { acao: "enviar" | "copiar" | null; texto: string }) => void }

export interface Contexto {
  raiz: string | null;
  projeto: string | null;
  /** arquivo ativo, texto atual e linha do cursor */
  atual: () => { rel: string; texto: string; linha: number } | null;
  /** texto atual de um arquivo do projeto (aba aberta ou disco) */
  texto: (rel: string) => Promise<string | null>;
  outras: () => string[];
}

const blocosJava = (t: string) => [...t.matchAll(/```(?:java)?\n([\s\S]*?)```/g)].map((m) => m[1].replace(/\n$/, "")).filter((b) => b.trim());

export function useMentorIA(o: { cfg: Config; mudar: (c: Partial<Config>) => void; avisar: Avisar; aoJJ: (h: string, f: string, ms?: number) => void; ctx: Contexto; aoMostrar: () => void }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [previa, setPrevia] = useState<Previa | null>(null);
  const [consent, setConsent] = useState<((v: Config["mentorIa"]) => void) | null>(null);
  const envio = useRef<number | null>(null);
  const [enviando, setEnviando] = useState(false);
  const seq = useRef(0);
  const oRef = useRef(o); oRef.current = o;
  const msgsRef = useRef(msgs); msgsRef.current = msgs;

  // o fantasma com IA só liga com o envio liberado e a chave ligada em Ajustes
  useEffect(() => {
    ponte.fantasmaIA = o.cfg.mentorFantasma && o.cfg.mentorIa === "permitir" && !!o.cfg.mentorGratis && !!o.cfg.mentorModelo;
    ponte.fantasmaPausado = false;
  }, [o.cfg.mentorFantasma, o.cfg.mentorIa, o.cfg.mentorGratis, o.cfg.mentorModelo]);

  const atualizar = (id: number, f: (m: Msg) => Msg) => setMsgs((l) => l.map((m) => (m.id === id ? f(m) : m)));

  const pedir = async (base: Omit<PedidoMentor, "conversa" | "raiz" | "projeto">, rotulo: string) => {
    const { cfg, avisar, aoJJ, ctx } = oRef.current;
    if (envio.current !== null) { avisar("erro", "O J.J ainda está respondendo. Espere ou cancele."); return; }
    oRef.current.aoMostrar();
    let modo = cfg.mentorIa;
    if (!modo) {
      modo = await new Promise<Config["mentorIa"]>((r) => setConsent(() => r));
      setConsent(null);
      if (!modo) return;
      oRef.current.mudar({ mentorIa: modo });
    }
    const conversa = msgsRef.current.filter((m) => m.texto && !m.erro).slice(-6).map((m) => ({ quem: m.quem, texto: m.texto }));
    let prep: Preparado, sit: SituacaoMentor;
    try { [prep, sit] = await Promise.all([api.mentorPreparar({ ...base, raiz: ctx.raiz, projeto: ctx.projeto, conversa }), api.mentorSituacao()]); }
    catch (e) { avisar("erro", erroTexto(e)); return; }
    const escolha = await new Promise<{ acao: "enviar" | "copiar" | null; texto: string }>((resolver) => setPrevia({ prep, sit, rotulo, resolver }));
    setPrevia(null);
    if (!escolha.acao) return;
    if (escolha.acao === "copiar") return; // a prévia já copiou no clique

    const idA = ++seq.current, idJ = ++seq.current;
    setMsgs((l) => [...l.slice(-30), { id: idA, quem: "aluno", texto: rotulo }, { id: idJ, quem: "jj", texto: "", pedido: base, enviado: escolha.texto }]);
    setEnviando(true);
    envio.current = -1;
    aoJJ("pensando", "Deixa eu pensar nisso…");
    let primeira = true;
    const terminar = () => { envio.current = null; setEnviando(false); };
    try {
      const id = await api.mentorEnviar(escolha.texto, (ev) => {
        if (ev.tipo === "parte") {
          if (primeira) { primeira = false; oRef.current.aoJJ("explicando", "Respondendo ali embaixo."); }
          atualizar(idJ, (m) => ({ ...m, texto: m.texto + ev.texto }));
        } else if (ev.tipo === "fim") {
          atualizar(idJ, (m) => ({ ...m, fim: true, texto: m.texto || (ev.motivo === "cancelado" ? "" : "(sem resposta)"), erro: ev.motivo === "cancelado" ? "Cancelado." : m.erro }));
          oRef.current.aoJJ(ev.motivo === "cancelado" ? "concorda" : "acerto", ev.motivo === "cancelado" ? "Cancelado. Quando quiser, pergunte de novo." : ev.motivo === "MAX_TOKENS" ? "A resposta ficou comprida e foi cortada. Peça para eu resumir." : "Pronto! Confira a resposta e teste você mesmo: eu não rodo o código.", 3500);
          terminar();
        } else {
          atualizar(idJ, (m) => ({ ...m, fim: true, erro: ev.erro.mensagem }));
          oRef.current.aoJJ("incentivo", `${ev.erro.mensagem} Dá para copiar a pergunta e colar no gemini.google.com.`, 6000);
          terminar();
        }
      });
      if (envio.current === -1) envio.current = id;
    } catch (e) {
      atualizar(idJ, (m) => ({ ...m, fim: true, erro: erroTexto(e) }));
      oRef.current.aoJJ("incentivo", `${erroTexto(e)}`, 6000);
      terminar();
    }
  };

  const cancelar = () => { if (envio.current && envio.current > 0) api.mentorCancelar(envio.current); };

  const perguntar = async (pergunta: string, inc: { arquivo: boolean; objetivo: boolean; outras: string[] }) => {
    const { ctx } = oRef.current;
    const trechos: TrechoMentor[] = [];
    const a = ctx.atual();
    if (inc.arquivo && a) { const t = trechoEmVolta(a.texto, a.linha); trechos.push({ rotulo: "arquivo atual", arquivo: a.rel, linha: t.linha, texto: t.texto }); }
    if (inc.objetivo) { const ob = await ctx.texto("objetivos.md"); if (ob?.trim()) trechos.push({ rotulo: "objetivo do projeto", arquivo: "objetivos.md", linha: 1, texto: ob }); }
    for (const rel of inc.outras) { const t = await ctx.texto(rel); if (t != null) trechos.push({ rotulo: "outro arquivo", arquivo: rel, linha: 1, texto: t }); }
    await pedir({ tipo: "pergunta", pergunta, trechos }, pergunta);
  };

  const explicarErro = async (d: { arquivo: string; linha: number; mensagem: string }, nivel = 1) => {
    const texto = (await oRef.current.ctx.texto(d.arquivo)) ?? "";
    const t = trechoEmVolta(texto, d.linha, 25);
    const trechos: TrechoMentor[] = [{ rotulo: "mensagem do erro", arquivo: `${d.arquivo}, linha ${d.linha}`, linha: 1, texto: d.mensagem }];
    if (texto) trechos.push({ rotulo: "código em volta", arquivo: d.arquivo, linha: t.linha, texto: t.texto });
    await pedir({ tipo: "erro", nivel, pergunta: "", trechos }, `Explicar o erro em ${d.arquivo}:${d.linha} (dica ${nivel} de 3)`);
  };

  const proximaDica = (m: Msg) => {
    if (!m.pedido || m.pedido.tipo !== "erro") return;
    const n = Math.min(3, (m.pedido.nivel ?? 1) + 1);
    pedir({ ...m.pedido, nivel: n }, `Próxima dica (${n} de 3)`);
  };

  const proximoPasso = async () => {
    const { ctx, avisar } = oRef.current;
    const ob = await ctx.texto("objetivos.md");
    if (!ob?.trim()) { avisar("erro", "Escreva o objetivo do projeto (objetivos.md) primeiro."); return; }
    const trechos: TrechoMentor[] = [{ rotulo: "objetivo do projeto", arquivo: "objetivos.md", linha: 1, texto: ob }];
    const a = ctx.atual();
    if (a && a.rel !== "objetivos.md") { const t = trechoEmVolta(a.texto, a.linha, 120); trechos.push({ rotulo: "código atual", arquivo: a.rel, linha: t.linha, texto: t.texto }); }
    await pedir({ tipo: "passo", pergunta: "", trechos }, "Qual o próximo passo do meu projeto?");
  };

  const modais: ReactNode = (
    <>
      {consent && <Consentimento aoEscolher={(v) => consent(v)} />}
      {previa && <PreviaEnvio p={previa} cfg={o.cfg} avisar={o.avisar} />}
    </>
  );
  return { msgs, enviando, pedir, perguntar, explicarErro, proximaDica, proximoPasso, cancelar, limpar: () => setMsgs([]), modais };
}
export type MentorIA = ReturnType<typeof useMentorIA>;

/* ---------------- modais ---------------- */
function Consentimento({ aoEscolher }: { aoEscolher: (v: Config["mentorIa"]) => void }) {
  return (
    <Modal titulo="Usar o Gemini no Mentor?" rotulo="MENTOR COM IA" aoFechar={() => aoEscolher("")} largura={560}>
      <div className="mentor-consent">
        <p>Para responder, o J.J manda para o <b>Google (Gemini API)</b>:</p>
        <ul>
          <li>a sua pergunta e a conversa recente;</li>
          <li>o trecho de código que você marcar (em volta do cursor ou do erro) e, se quiser, o <code>objetivos.md</code>.</li>
        </ul>
        <p>Antes de cada envio você vê o texto exato e pode editar. Caminhos com o seu nome de usuário, e-mails e coisas com cara de chave são trocados automaticamente. Nada é enviado em segundo plano.</p>
        <p className="mentor-aj__aviso"><Icone nome="alerta" /> {AVISO_GRATIS}</p>
        <p>Precisa de uma chave sua da Gemini API (Ajustes &gt; Mentor). Sem chave ou sem rede, dá para copiar a pergunta e colar no gemini.google.com.</p>
      </div>
      <div className="linha-botoes linha-botoes--fim">
        <button className="botao" onClick={() => aoEscolher("")}>Agora não</button>
        <button className="botao" onClick={() => aoEscolher("copiar")}><Icone nome="copiar" /> Só copiar prompts</button>
        <button className="botao botao--verde" onClick={() => aoEscolher("permitir")}><Icone nome="check" /> Permitir</button>
      </div>
    </Modal>
  );
}

function PreviaEnvio({ p, cfg, avisar }: { p: Previa; cfg: Config; avisar: Avisar }) {
  const [texto, setTexto] = useState(p.prep.texto);
  const pronto = useCopiavel(texto);
  const motivo = bloqueio(cfg, p.sit);
  return (
    <Modal titulo="O que vai sair" rotulo={p.rotulo.length > 70 ? p.rotulo.slice(0, 70) + "…" : p.rotulo} aoFechar={() => p.resolver({ acao: null, texto })} largura={720}>
      <p className="mentor-previa__info">É exatamente isto que vai para o Google (Gemini API){motivo ? " ou para a área de transferência" : ""}. Pode editar ou apagar partes.
        {p.prep.redacoes > 0 && <> <b>{p.prep.redacoes}</b> trecho{p.prep.redacoes > 1 ? "s trocados" : " trocado"} automaticamente (caminho com seu nome, e-mail ou algo com cara de chave).</>}</p>
      <textarea className="campo campo--codigo mentor-previa__texto" rows={16} spellCheck={false} value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Texto que será enviado" />
      <details className="mentor-previa__persona"><summary>Instruções fixas do J.J (vão junto, não mudam)</summary><pre>{persona}</pre></details>
      <p className="mentor-previa__info">{texto.length.toLocaleString("pt-BR")} caracteres · usados hoje: {p.sit.usoHoje} de {p.sit.porDia}{motivo ? ` · envio direto indisponível: ${motivo}` : ""}</p>
      <div className="linha-botoes linha-botoes--fim">
        <button className="botao" onClick={() => p.resolver({ acao: null, texto })}>Cancelar</button>
        <button className={`botao ${motivo ? "botao--verde" : ""}`} onClick={() => { if (pronto) { copiarPronto(pronto, avisar); p.resolver({ acao: "copiar", texto }); } }} disabled={!texto.trim() || !pronto}><Icone nome="copiar" /> Copiar pergunta para o Gemini</button>
        {!motivo && <button className="botao botao--verde" onClick={() => p.resolver({ acao: "enviar", texto })} disabled={!texto.trim()} autoFocus><Icone nome="foguete" /> Enviar</button>}
      </div>
    </Modal>
  );
}

/* ---------------- painel da conversa (dentro do Mentor) ---------------- */
export function ConversaMentor({ ia, ctx, cfg, avisar, aoAjustes }: { ia: MentorIA; ctx: Contexto; cfg: Config; avisar: Avisar; aoAjustes: () => void }) {
  const [pergunta, setPergunta] = useState("");
  const [arquivo, setArquivo] = useState(true);
  const [objetivo, setObjetivo] = useState(true);
  const [outras, setOutras] = useState<string[]>([]);
  const fim = useRef<HTMLDivElement>(null);
  const ult = ia.msgs[ia.msgs.length - 1];
  useEffect(() => { fim.current?.scrollIntoView({ block: "nearest" }); }, [ia.msgs.length, ult?.texto.length]);
  if (cfg.mentorIa === "nao") {
    return <p className="mentor__nota">Mentor com IA desligado. O J.J segue explicando erros com textos prontos, sem rede. <button className="link" onClick={aoAjustes}>Ajustes</button></p>;
  }
  const atual = ctx.atual();
  const abertas = ctx.outras().filter((r) => r !== atual?.rel);
  const enviar = () => {
    const q = pergunta.trim();
    if (!q) return;
    ia.perguntar(q, { arquivo, objetivo, outras }).then(() => setPergunta(""));
  };
  return (
    <section className="conversa" aria-label="Conversa com o J.J">
      {ia.msgs.length > 0 && (
        <div className="conversa__lista" aria-live="polite">
          {ia.msgs.map((m) => (
            <div key={m.id} className={`conversa__msg conversa__msg--${m.quem}`}>
              {m.quem === "aluno" ? <p>{m.texto}</p> : (
                <>
                  {m.texto ? <Md texto={m.texto} /> : !m.erro && <p className="conversa__pensando"><span className="giro" /> pensando…</p>}
                  {m.erro && <p className="conversa__erro"><Icone nome="alerta" /> {m.erro}</p>}
                  {m.fim && (
                    <div className="conversa__acoes">
                      {blocosJava(m.texto).map((b, i, l) => (
                        <button key={i} className="botao" onClick={() => (inserirNoEditor(b) ? avisar("ok", "Inserido no cursor (Ctrl+Z desfaz).") : avisar("erro", "Abra um arquivo no editor primeiro."))}>
                          <Icone nome="escrever" /> Inserir no editor{l.length > 1 ? ` (${i + 1})` : ""}
                        </button>
                      ))}
                      {m.pedido?.tipo === "erro" && (m.pedido.nivel ?? 1) < 3 && !m.erro && <button className="botao" onClick={() => ia.proximaDica(m)}><Icone nome="lampada" /> Próxima dica ({(m.pedido.nivel ?? 1) + 1} de 3)</button>}
                      {m.erro && m.enviado && <CopiarFalha texto={m.enviado} avisar={avisar} />}
                    </div>
                  )}
                </>
              )}
            </div>
          ))}
          <div ref={fim} />
        </div>
      )}
      <form className="conversa__caixa" onSubmit={(e) => { e.preventDefault(); enviar(); }}>
        <textarea className="campo" rows={2} placeholder="Pergunte ao J.J (ex.: por que meu while não para?)" value={pergunta} onChange={(e) => setPergunta(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); enviar(); } }} aria-label="Pergunta para o J.J" />
        <div className="conversa__inc">
          <label><input type="checkbox" checked={arquivo} onChange={(e) => setArquivo(e.target.checked)} disabled={!atual} /> {atual ? `trecho de ${atual.rel.split("/").pop()}` : "nenhum arquivo aberto"}</label>
          <label><input type="checkbox" checked={objetivo} onChange={(e) => setObjetivo(e.target.checked)} /> objetivos.md</label>
          {abertas.map((r) => (
            <label key={r}><input type="checkbox" checked={outras.includes(r)} onChange={(e) => setOutras(e.target.checked ? [...outras, r] : outras.filter((x) => x !== r))} /> {r.split("/").pop()}</label>
          ))}
        </div>
        <div className="linha-botoes">
          {ia.enviando ? <button type="button" className="botao" onClick={ia.cancelar}><Icone nome="parar" /> Cancelar</button>
            : <button className="botao botao--verde" disabled={!pergunta.trim()}><Icone nome="falar" /> Perguntar</button>}
          {ia.msgs.length > 0 && !ia.enviando && <button type="button" className="botao" onClick={ia.limpar} title="A conversa fica só na memória; fechar o app também apaga">Limpar</button>}
        </div>
      </form>
    </section>
  );
}

function CopiarFalha({ texto, avisar }: { texto: string; avisar: Avisar }) {
  const pronto = useCopiavel(texto);
  return <button className="botao" disabled={!pronto} onClick={() => pronto && copiarPronto(pronto, avisar)}><Icone nome="copiar" /> Copiar pergunta para o Gemini</button>;
}

/* ---------------- objetivo do projeto ---------------- */
export function ObjetivoProjeto({ ia, ctx, versao, aoAbrir, aoCriar }: { ia: MentorIA; ctx: Contexto; versao: string; aoAbrir: () => void; aoCriar: () => void }) {
  const [texto, setTexto] = useState<string | null | undefined>(undefined);
  useEffect(() => { let vivo = true; ctx.texto("objetivos.md").then((t) => vivo && setTexto(t)).catch(() => vivo && setTexto(null)); return () => { vivo = false; }; }, [ctx.raiz, ia.msgs.length, versao]);
  if (!ctx.raiz) return <p className="vazio">Abra um projeto para ver o objetivo dele.</p>;
  return (
    <div className="objetivo">
      <p className="painel-rotulo">OBJETIVO DO PROJETO</p>
      {texto === undefined ? <p className="vazio"><span className="giro" /> lendo…</p> : texto?.trim() ? (
        <div className="cartao objetivo__texto"><Md texto={texto} /></div>
      ) : <p className="vazio">Sem <code>objetivos.md</code>. Escreva o que você quer construir (ex.: uma comanda que soma itens e fecha a conta) e o J.J sugere o próximo passo.</p>}
      <div className="linha-botoes">
        {texto != null ? <button className="botao" onClick={aoAbrir}><Icone nome="escrever" /> Editar</button> : <button className="botao" onClick={aoCriar}><Icone nome="escrever" /> Criar objetivos.md</button>}
        <button className="botao botao--verde" onClick={() => ia.proximoPasso()} disabled={!texto?.trim() || ia.enviando}><Icone nome="foguete" /> Próximo passo</button>
      </div>
      <p className="mentor__nota">O J.J sugere em texto e com um bloco de código; só entra no arquivo se você clicar em "Inserir no editor".</p>
    </div>
  );
}
