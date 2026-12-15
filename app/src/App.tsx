import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ask, open } from "@tauri-apps/plugin-dialog";
import { api, erroCodigo, erroTexto, type Evento, type Jdk, type Mascote, type No, type Recente, type Workspace } from "./api";
import { montarFundo } from "../../shared/fundo.js";
import { Avisos, Icone, Modal, Pergunta, type Aviso } from "./componentes/base";
import { Titulo, type Modo } from "./componentes/Titulo";
import { Explorador } from "./componentes/Explorador";
import { Editor, type Aba, type Diagnostico } from "./componentes/Editor";
import { Terminal, type Linha } from "./componentes/Terminal";
import { Mentor } from "./componentes/Mentor";
import { Ajustes, EmBreve, Notas, type Config } from "./componentes/Paineis";
import { Onboarding } from "./componentes/Onboarding";
import { Cena } from "./componentes/Cena";

type Secao = "explorador" | "aprender" | "desafios" | "notas" | "progresso" | "ajustes";
const PADRAO: Config = { fonte: 14, autosave: true, mascote: true, boasVindas: true, timeout: 0, jdk: "" };
const CUTUCOES = [
  "Opa! Tô aqui. Bora compilar alguma coisa?",
  "Psiu: F5 executa, Ctrl+S salva. O resto a gente descobre junto.",
  "Cada erro do javac é uma pista. Eu ajudo a ler.",
  "Ei! Ponto e vírgula no fim da linha, hein.",
  "Dica: Ctrl+P procura qualquer arquivo do projeto.",
  "Pode me girar, eu aguento. Sou blindado.",
]
const CUTUCOES_DEMAIS = ["Tá bom, tá bom! Já entendi que você gosta de mim.", "Assim eu perco o foco do seu código!", "Mais um e eu entro em modo de varredura."];

const FALAS = {
  inicio: "Oi! Abra um arquivo e aperte Executar quando quiser. Eu reajo ao que acontecer.",
  compilando: "Compilando com o javac do seu JDK…",
  executando: "Rodando! Se o programa pedir entrada, digite no campo stdin do terminal.",
  sucesso: "Rodou até o fim sem erro. Boa!",
  cancelado: "Execução cancelada. O processo e os filhos foram encerrados.",
};

export default function App() {
  // ---------- estado base ----------
  const [pronto, setPronto] = useState(false);
  const [cfg, setCfg] = useState<Config>(PADRAO);
  const [versao, setVersao] = useState("");
  const [pastaDados, setPastaDados] = useState("");
  const [jdks, setJdks] = useState<Jdk[]>([]);
  const [detectando, setDetectando] = useState(true);
  const [ws, setWs] = useState<Workspace | null>(null);
  const [arvore, setArvore] = useState<No | null>(null);
  const [abas, setAbas] = useState<Aba[]>([]);
  const [ativa, setAtiva] = useState<string | null>(null);
  const [cursor, setCursor] = useState([1, 1]);
  const [secao, setSecao] = useState<Secao>("explorador");
  const [modo, setModo] = useState<Modo>("construir");
  const [onboarding, setOnboarding] = useState(false);
  const [cena, setCena] = useState(false);
  const [mascote, setMascote] = useState<Mascote | null>(null);
  const [recentes, setRecentes] = useState<Recente[]>([]);
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const [pergunta, setPergunta] = useState<null | { titulo: string; rotulo?: string; inicial?: string; dica?: string; confirmar?: string; ok: (v: string) => void }>(null);
  const [confianca, setConfianca] = useState(false);
  const [conflito, setConflito] = useState<string | null>(null);
  const [busca, setBusca] = useState(false);
  const [irPara, setIrPara] = useState<{ rel: string; linha: number; n: number } | null>(null);
  // execução
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [diags, setDiags] = useState<Diagnostico[]>([]);
  const [fase, setFase] = useState<"parado" | "compilando" | "executando">("parado");
  const [estadoTerm, setEstadoTerm] = useState("pronto");
  const [humor, setHumor] = useState("inicializacao");
  const [fala, setFala] = useState(FALAS.inicio);
  const fundo = useRef<{ pulso(): void } | null>(null);
  const fundoCv = useRef<HTMLCanvasElement>(null);
  const abasRef = useRef(abas); abasRef.current = abas;

  const avisar = useCallback((tipo: Aviso["tipo"], texto: string) => {
    const id = Date.now() + Math.random();
    setAvisos((a) => [...a.slice(-3), { id, tipo, texto }]);
    setTimeout(() => setAvisos((a) => a.filter((x) => x.id !== id)), tipo === "erro" ? 7000 : 3500);
  }, []);
  const humorPor = (e: string, ms = 0) => { setHumor(e); if (ms) setTimeout(() => setHumor((h) => (h === e ? "repouso" : h)), ms); };

  // ---------- início ----------
  const iniciado = useRef(false);
  useEffect(() => {
    if (iniciado.current) return; // StrictMode monta duas vezes em desenvolvimento
    iniciado.current = true;
    if (fundoCv.current) fundo.current = montarFundo(fundoCv.current, { forca: 0.55, escala: 0.4, fps: 24 });
    (async () => {
      try {
        const ini = await api.inicio();
        const mapa = Object.fromEntries(ini.config);
        const c: Config = { ...PADRAO, ...(mapa.cfg ? JSON.parse(mapa.cfg) : {}) };
        setCfg(c); setVersao(ini.versao); setPastaDados(ini.pastaDados);
        setMascote(await api.mascote());
        detectar(c.jdk);
        const ultimo = mapa.workspace;
        if (ultimo) {
          await abrirWorkspace(ultimo, true).catch(() => setOnboarding(true));
          if (c.boasVindas) setCena(true);
        } else setOnboarding(true);
      } catch (e) { avisar("erro", erroTexto(e)); }
      setPronto(true);
      setTimeout(() => setHumor("saudacao"), 1800);
    })();
  }, []);

  const detectar = async (atual?: string) => {
    setDetectando(true);
    const l = await api.jdkDetectar().catch(() => [] as Jdk[]);
    setJdks(l);
    setDetectando(false);
    const sel = atual ?? cfg.jdk;
    if (l.length && !l.some((j) => j.home === sel)) mudarCfg({ jdk: l[0].home });
  };
  const mudarCfg = (p: Partial<Config>) => setCfg((c) => { const n = { ...c, ...p }; api.configGravar("cfg", JSON.stringify(n)); return n; });

  // ---------- workspace ----------
  const recarregarArvore = useCallback(async (raiz?: string) => {
    const r = raiz ?? ws?.raiz; if (!r) return;
    try { setArvore(await api.arvore(r)); } catch (e) { avisar("erro", erroTexto(e)); }
  }, [ws, avisar]);

  const abrirWorkspace = async (raiz: string, retomar = false) => {
    const w = await api.workspaceAbrir(raiz);
    setWs(w); setAbas([]); setAtiva(null); setDiags([]); setLinhas([]);
    setArvore(await api.arvore(w.raiz));
    const rs = await api.recentes().catch(() => []);
    setRecentes(rs);
    const ultimo = rs.find((r) => r.raiz === w.raiz);
    if (retomar && ultimo) await abrirArquivo(ultimo.rel, w.raiz);
    else {
      const main = await api.arvore(w.raiz).then((a) => achaPrimeiro(a, ".java")).catch(() => null);
      if (main) await abrirArquivo(main, w.raiz);
    }
    setSecao("explorador");
    return w;
  };

  const abrirArquivo = async (rel: string, raiz = ws?.raiz) => {
    if (!raiz) return;
    if (abasRef.current.some((a) => a.rel === rel)) { setAtiva(rel); return; }
    try {
      const c = await api.ler(raiz, rel);
      setAbas((a) => [...a, { rel, texto: c.texto, salvo: c.texto, mtime: c.mtime }]);
      setAtiva(rel);
      api.recentes().then(setRecentes).catch(() => {});
    } catch (e) { avisar("erro", erroTexto(e)); }
  };

  const salvar = useCallback(async (rel: string, forcar = false): Promise<boolean> => {
    const a = abasRef.current.find((x) => x.rel === rel); if (!a || !ws) return false;
    if (a.texto === a.salvo && !forcar) return true;
    try {
      const mtime = await api.escrever(ws.raiz, rel, a.texto, a.mtime, forcar);
      setAbas((l) => l.map((x) => (x.rel === rel ? { ...x, salvo: a.texto, mtime } : x)));
      return true;
    } catch (e) {
      if (erroCodigo(e) === "conflito") setConflito(rel); else avisar("erro", erroTexto(e));
      return false;
    }
  }, [ws, avisar]);

  const salvarTudo = async () => {
    for (const a of abasRef.current) if (a.texto !== a.salvo && !(await salvar(a.rel))) return false;
    return true;
  };

  // autosave com espera curta depois de parar de digitar
  useEffect(() => {
    if (!cfg.autosave) return;
    const sujos = abas.filter((a) => a.texto !== a.salvo);
    if (!sujos.length || conflito) return;
    const t = setTimeout(() => sujos.forEach((a) => salvar(a.rel)), 1200);
    return () => clearTimeout(t);
  }, [abas, cfg.autosave, salvar, conflito]);

  const fecharAba = async (rel: string) => {
    const a = abasRef.current.find((x) => x.rel === rel);
    if (a && a.texto !== a.salvo) {
      const salvarAntes = await ask(`${rel.split("/").pop()} tem alterações não salvas. Salvar antes de fechar?`, { title: "Fechar aba", kind: "warning", okLabel: "Salvar", cancelLabel: "Descartar" });
      if (salvarAntes && !(await salvar(rel))) return;
    }
    setAbas((l) => {
      const i = l.findIndex((x) => x.rel === rel); const n = l.filter((x) => x.rel !== rel);
      if (ativa === rel) setAtiva(n[Math.max(0, i - 1)]?.rel ?? null);
      return n;
    });
  };

  // ---------- execução ----------
  const executar = async () => {
    if (!ws) return avisar("info", "Abra um projeto primeiro.");
    if (fase !== "parado") return;
    if (!cfg.jdk) { setSecao("ajustes"); return avisar("erro", "Escolha um JDK em Ajustes para executar."); }
    if (!ws.confiavel) { setConfianca(true); return; }
    if (!(await salvarTudo())) return;
    setLinhas([{ canal: "sis", texto: `▸ ${new Date().toLocaleTimeString("pt-BR")} · compilando ${ws.nome}\n` }]);
    setDiags([]);
    setFase("compilando"); setEstadoTerm("compilando"); humorPor("processando"); setFala(FALAS.compilando);
    const novos: Diagnostico[] = [];
    try {
      await api.executar({ raiz: ws.raiz, jdkHome: cfg.jdk, classe: null, timeoutS: cfg.timeout }, (ev: Evento) => {
        switch (ev.tipo) {
          case "fase":
            if (ev.fase === "executando") { setFase("executando"); setEstadoTerm("executando"); humorPor("explicando"); setFala(FALAS.executando); setLinhas((l) => [...l, { canal: "sis", texto: "▸ executando\n" }]); }
            break;
          case "diagnostico": novos.push(ev); setDiags([...novos]); break;
          case "saida": setLinhas((l) => [...l.slice(-4000), { canal: ev.canal, texto: ev.texto }]); break;
          case "truncado": setLinhas((l) => [...l, { canal: "sis", texto: `\n▸ saída passou de ${Math.round(ev.limite / 1024)} KB; o resto foi descartado (o programa continua).\n` }]); break;
          case "fim": terminar(ev, novos); break;
        }
      });
    } catch (e) {
      setFase("parado"); setEstadoTerm("pronto");
      if (erroCodigo(e) === "nao_confiavel") setConfianca(true); else avisar("erro", erroTexto(e));
    }
  };

  const terminar = (ev: Extract<Evento, { tipo: "fim" }>, novos: Diagnostico[]) => {
    setFase("parado");
    const s = (ev.duracaoMs / 1000).toFixed(2).replace(".", ",");
    const rot: Record<string, string> = { sucesso: "concluído", erro_compilacao: "erro de compilação", erro_execucao: "erro em execução", cancelado: "cancelado", tempo_esgotado: "tempo esgotado", erro_config: "configuração" };
    setEstadoTerm(`${rot[ev.resultado]} · ${s} s`);
    const ok = ev.resultado === "sucesso";
    setLinhas((l) => [...l, { canal: ok ? "ok" : ev.resultado === "cancelado" ? "sis" : "falha", texto: `\n▸ ${rot[ev.resultado]}${ev.codigo !== null ? ` (código ${ev.codigo})` : ""} em ${s} s\n` }, ...(ev.explicacao ? [{ canal: "sis" as const, texto: `  ${ev.explicacao}\n` }] : [])]);
    if (ok) { humorPor("acerto", 2600); setFala(FALAS.sucesso); fundo.current?.pulso(); }
    else if (ev.resultado === "cancelado") { humorPor("concorda", 1600); setFala(FALAS.cancelado); }
    else {
      humorPor("erro"); setTimeout(() => setHumor("incentivo"), 2400);
      const primeiro = novos.find((d) => d.gravidade === "erro");
      setFala(primeiro ? `${primeiro.arquivo.split("/").pop()}, linha ${primeiro.linha}: ${primeiro.explicacao ?? primeiro.mensagem}` : ev.explicacao ?? "Algo deu errado. Leia a mensagem no terminal: ela diz o tipo do erro e a linha.");
      if (primeiro) irParaDiag(primeiro);
    }
  };

  const irParaDiag = async (d: Diagnostico) => {
    await abrirArquivo(d.arquivo);
    setIrPara({ rel: d.arquivo, linha: d.linha, n: Date.now() });
  };

  const cancelar = () => api.cancelar();

  // ---------- operações de arquivo ----------
  const novoItem = (pasta: boolean, dentro: string) => setPergunta({
    titulo: pasta ? "Nova pasta" : "Novo arquivo", rotulo: dentro ? `EM ${dentro}` : "NA RAIZ DO PROJETO", inicial: pasta ? "" : "Novo.java",
    dica: pasta ? "Use pastas para packages: com/meuapp vira package com.meuapp." : "Um .java novo já vem com a classe e o main.",
    confirmar: "Criar",
    ok: async (nome) => {
      setPergunta(null);
      try { const rel = await api.criar(ws!.raiz, dentro ? `${dentro}/${nome}` : nome, pasta); await recarregarArvore(); if (!pasta) abrirArquivo(rel); }
      catch (e) { avisar("erro", erroTexto(e)); }
    },
  });
  const renomear = (rel: string) => setPergunta({
    titulo: "Renomear", rotulo: rel, inicial: rel.split("/").pop(), confirmar: "Renomear",
    dica: rel.endsWith(".java") ? "Lembre: o nome do arquivo precisa ser igual ao da classe public." : undefined,
    ok: async (nome) => {
      setPergunta(null);
      const para = [...rel.split("/").slice(0, -1), nome].join("/");
      try {
        await api.renomear(ws!.raiz, rel, para);
        setAbas((l) => l.map((a) => (a.rel === rel ? { ...a, rel: para } : a.rel.startsWith(rel + "/") ? { ...a, rel: para + a.rel.slice(rel.length) } : a)));
        if (ativa === rel) setAtiva(para);
        recarregarArvore();
      } catch (e) { avisar("erro", erroTexto(e)); }
    },
  });
  const excluir = async (rel: string) => {
    if (!(await ask(`Mover "${rel}" para a Lixeira? Dá para recuperar de lá.`, { title: "Excluir", kind: "warning", okLabel: "Mover para a Lixeira", cancelLabel: "Cancelar" }))) return;
    try { await api.excluir(ws!.raiz, rel); setAbas((l) => l.filter((a) => a.rel !== rel && !a.rel.startsWith(rel + "/"))); if (ativa === rel) setAtiva(null); recarregarArvore(); avisar("ok", "Movido para a Lixeira."); }
    catch (e) { avisar("erro", erroTexto(e)); }
  };
  const abrirPasta = async () => {
    const p = await open({ directory: true, title: "Abrir pasta de projeto" });
    if (typeof p === "string") abrirWorkspace(p).catch((e) => avisar("erro", erroTexto(e)));
  };
  const novoProjeto = async () => {
    const pai = await open({ directory: true, title: "Onde criar o projeto?" });
    if (typeof pai !== "string") return;
    setPergunta({ titulo: "Novo projeto", rotulo: "MODELO CONSOLE (SCANNER)", inicial: "meu-projeto", confirmar: "Criar", ok: async (nome) => {
      setPergunta(null);
      try { const raiz = await api.projetoNovo(pai, nome, "console"); const w = await abrirWorkspace(raiz); await api.workspaceConfiar(w.raiz, true); setWs({ ...w, confiavel: true }); avisar("ok", "Projeto criado."); }
      catch (e) { avisar("erro", erroTexto(e)); }
    } });
  };

  // ---------- atalhos ----------
  useEffect(() => {
    const t = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key.toLowerCase() === "s") { e.preventDefault(); if (ativa) salvar(ativa).then((ok) => ok && avisar("ok", "Salvo.")); }
      if (e.key === "F5" || (e.ctrlKey && e.key === "Enter")) { e.preventDefault(); executar(); }
      if (e.ctrlKey && e.key.toLowerCase() === "p") { e.preventDefault(); if (ws) setBusca(true); }
      if (e.ctrlKey && e.key === "=") { e.preventDefault(); mudarCfg({ fonte: Math.min(24, cfg.fonte + 1) }); }
      if (e.ctrlKey && e.key === "-") { e.preventDefault(); mudarCfg({ fonte: Math.max(11, cfg.fonte - 1) }); }
    };
    addEventListener("keydown", t);
    return () => removeEventListener("keydown", t);
  });

  // ---------- derivados ----------
  const sujos = useMemo(() => new Set(abas.filter((a) => a.texto !== a.salvo).map((a) => a.rel)), [abas]);
  const comErro = useMemo(() => new Set(diags.filter((d) => d.gravidade === "erro").map((d) => d.arquivo)), [diags]);
  const jdkAtual = jdks.find((j) => j.home === cfg.jdk);
  const trilha = ws ? [ws.nome, ...(ativa ? ativa.split("/") : [])] : ["nenhum projeto"];
  const todosArquivos = useMemo(() => (arvore ? listar(arvore) : []), [arvore]);

  if (!pronto) return <div className="carregando"><span className="giro" /> Praxis CK</div>;

  return (
    <>
      <canvas className="fundo-app" ref={fundoCv} aria-hidden="true" />
      <div className={`app ${secao !== "explorador" ? "app--lateral" : ""}`} data-app>
        <Titulo trilha={trilha} modo={modo} setModo={(m) => { setModo(m); setSecao(m === "aprender" ? "aprender" : "explorador"); }} aoBuscar={() => ws && setBusca(true)} />

        <nav className="atividades" aria-label="Seções">
          {([["explorador", "construir", "Projeto"], ["aprender", "aprender", "Aprender"], ["desafios", "desafios", "Desafios"], ["notas", "notas", "Notas"], ["progresso", "progresso", "Progresso"]] as const).map(([s, ic, rot]) => (
            <button key={s} className={`ativ ${secao === s ? "ativ--ativa" : ""}`} title={rot} aria-pressed={secao === s} onClick={() => setSecao(s)}>
              <Icone nome={ic} classe="ic--brilho" /><small>{rot}</small>
            </button>
          ))}
          <span className="ativ__espaco" />
          <button className={`ativ ${secao === "ajustes" ? "ativ--ativa" : ""}`} title="Ajustes" aria-pressed={secao === "ajustes"} onClick={() => setSecao("ajustes")}><Icone nome="ajustes" classe="ic--brilho" /><small>Ajustes</small></button>
        </nav>

        {secao === "explorador" && (
          <Explorador arvore={arvore} ativo={ativa} sujos={sujos} erros={comErro} aoAbrir={(r) => abrirArquivo(r)} aoNovo={novoItem} aoRenomear={renomear} aoExcluir={excluir}
            aoAbrirPasta={abrirPasta} aoNovoProjeto={novoProjeto} aoAtualizar={() => recarregarArvore()} />
        )}
        {secao === "notas" && <Notas avisar={(t, s) => avisar(t, s)} />}
        {secao === "ajustes" && (
          <Ajustes cfg={cfg} mudar={mudarCfg} jdks={jdks} detectando={detectando} aoDetectar={() => detectar()} aoManual={(j) => { setJdks((l) => (l.some((x) => x.home === j.home) ? l : [...l, j])); mudarCfg({ jdk: j.home }); }}
            mascote={mascote} aoMascote={setMascote} pastaDados={pastaDados} versao={versao} avisar={(t, s) => avisar(t, s)} />
        )}
        {secao === "aprender" && <EmBreve titulo="Academy" marco="marco M3" icone="aprender" texto="Os quatro módulos (fundamentos, entrada e decisão, repetição e métodos), com teoria, analogias com JavaScript, fluxogramas e três exercícios por assunto. Enquanto isso, pratique no projeto: o editor e o Java já são reais." />}
        {secao === "desafios" && <EmBreve titulo="Desafios" marco="marco M4" icone="desafios" texto="Desafios com testes de comportamento, dicas graduais e a calculadora guiada em 5 missões. O botão Testar aparece junto com eles." />}
        {secao === "progresso" && <EmBreve titulo="Progresso" marco="marco M4" icone="progresso" texto="Competências, metas e histórico de tentativas, sem ranking, moedas ou cobrança por inatividade. As execuções já estão sendo registradas no seu computador." />}

        <main className="centro">
          <Editor raiz={ws?.raiz ?? ""} abas={abas} ativa={ativa} diagnosticos={diags} fonte={cfg.fonte} rodando={fase !== "parado"} irPara={irPara}
            aoAtivar={setAtiva} aoFecharAba={fecharAba} aoMudar={(rel, t) => setAbas((l) => l.map((a) => (a.rel === rel ? { ...a, texto: t } : a)))}
            aoCursor={(l, c) => setCursor([l, c])} aoExecutar={executar} aoCancelar={cancelar} />
          <Terminal linhas={linhas} diagnosticos={diags} estado={estadoTerm} rodando={fase !== "parado"} aceitaEntrada={fase === "executando"}
            aoEnviar={(t) => { setLinhas((l) => [...l, { canal: "eco", texto: t + "\n" }]); api.stdin(t).catch((e) => avisar("erro", erroTexto(e))); }}
            aoFecharEntrada={() => api.stdinFechar()} aoCancelar={cancelar} aoLimpar={() => setLinhas([])} aoIrPara={irParaDiag} />
        </main>

        <Mentor mascote={mascote} ativo={cfg.mascote} estado={humor} fala={fala} recentes={recentes} raiz={ws?.raiz ?? null}
          aoTrocarEstado={(e) => humorPor(e)}
          aoCutucar={(n, r) => { humorPor(r, 1800); setFala(n >= 5 ? CUTUCOES_DEMAIS[Math.floor(Math.random() * CUTUCOES_DEMAIS.length)] : CUTUCOES[Math.floor(Math.random() * CUTUCOES.length)]); }}
          aoAbrirRecente={async (r) => { if (r.raiz !== ws?.raiz) await abrirWorkspace(r.raiz).catch((e) => avisar("erro", erroTexto(e))); abrirArquivo(r.rel, r.raiz); }} />

        <footer className="status">
          <button className="status__item status__item--verde" onClick={() => setSecao("explorador")}><Icone nome="pasta" /> {ws?.nome ?? "sem projeto"}</button>
          <button className={`status__item ${jdkAtual ? "" : "status__item--alerta"}`} onClick={() => setSecao("ajustes")}><Icone nome="java" /> {jdkAtual ? `Java ${jdkAtual.versao}` : detectando ? "procurando JDK…" : "sem JDK"}</button>
          {ws && <span className={`status__item ${ws.confiavel ? "" : "status__item--alerta"}`}><Icone nome="escudo" /> {ws.confiavel ? "confiável" : "não confiável"}</span>}
          <span className={`status__item status__exec status__exec--${fase}`}>{fase}</span>
          <span className="status__espaco" />
          <span className="status__item" title="Autocomplete semântico (LSP) chega no M2">LSP: próximo marco</span>
          {ativa && <span className="status__item">Ln {cursor[0]}, Col {cursor[1]}</span>}
          <span className="status__item">UTF-8</span>
          <span className={`status__item ${sujos.size ? "status__item--alerta" : "status__item--salvo"}`}>{sujos.size ? `${sujos.size} não salvo${sujos.size > 1 ? "s" : ""}` : "salvo"}</span>
        </footer>
      </div>

      {onboarding && (
        <Onboarding jdks={jdks} detectando={detectando} jdkSel={cfg.jdk} aoJdk={(h) => mudarCfg({ jdk: h })} aoManual={(j) => { setJdks((l) => [...l, j]); mudarCfg({ jdk: j.home }); }}
          aoPular={() => setOnboarding(false)}
          aoPronto={async (raiz) => {
            try {
              const w = await abrirWorkspace(raiz);
              // projeto criado pelo próprio app nasce confiável; pasta aberta pergunta na hora de rodar
              if (raiz.includes("Praxis CK")) { await api.workspaceConfiar(w.raiz, true); setWs({ ...w, confiavel: true }); }
              setOnboarding(false);
            } catch (e) { avisar("erro", erroTexto(e)); }
          }} />
      )}

      {cena && mascote?.corpo && cfg.mascote && <Cena corpo={mascote.corpo} projeto={ws?.nome ?? ""} arquivo={ativa?.split("/").pop() ?? null} aoFechar={() => setCena(false)} />}

      {confianca && ws && (
        <Modal titulo="Confiar neste projeto?" rotulo="SEGURANÇA" aoFechar={() => setConfianca(false)}>
          <p className="modal__texto">Ao executar, o código Java de <b>{ws.nome}</b> roda com as mesmas permissões que você tem no Windows: pode ler e gravar arquivos, acessar a rede e abrir programas. O Praxis CK limita tempo, saída e encerra o processo, mas <b>isso não é uma caixa de areia</b>.</p>
          <p className="modal__texto">Confie só em código que você escreveu ou cuja origem conhece.</p>
          <code className="modal__caminho">{ws.raiz}</code>
          <div className="modal__acoes">
            <button className="botao" onClick={() => setConfianca(false)}>Agora não</button>
            <button className="botao botao--verde" onClick={async () => { await api.workspaceConfiar(ws.raiz, true); setWs({ ...ws, confiavel: true }); setConfianca(false); setTimeout(executar, 50); }}>Confio, executar</button>
          </div>
        </Modal>
      )}

      {conflito && ws && (
        <Modal titulo="O arquivo mudou fora do app" rotulo="CONFLITO" aoFechar={() => setConflito(null)}>
          <p className="modal__texto"><b>{conflito}</b> foi alterado por outro programa depois que você o abriu. Nada foi sobrescrito.</p>
          <div className="modal__acoes">
            <button className="botao" onClick={async () => { const c = await api.ler(ws.raiz, conflito); setAbas((l) => l.map((a) => (a.rel === conflito ? { ...a, texto: c.texto, salvo: c.texto, mtime: c.mtime } : a))); setConflito(null); }}>Usar a versão do disco</button>
            <button className="botao botao--verde" onClick={async () => { const r = conflito; setConflito(null); await salvar(r, true); }}>Manter a minha</button>
          </div>
        </Modal>
      )}

      {busca && <Busca arquivos={todosArquivos} aoEscolher={(r) => { setBusca(false); abrirArquivo(r); }} aoFechar={() => setBusca(false)} />}
      {pergunta && <Pergunta {...pergunta} aoConfirmar={pergunta.ok} aoFechar={() => setPergunta(null)} />}
      <Avisos lista={avisos} fechar={(id) => setAvisos((a) => a.filter((x) => x.id !== id))} />
    </>
  );
}

function listar(n: No): string[] { return n.filhos.flatMap((f) => (f.pasta ? listar(f) : [f.rel])); }
function achaPrimeiro(n: No, ext: string): string | null {
  const todos = listar(n).filter((r) => r.endsWith(ext));
  return todos.find((r) => r.endsWith("/Main.java") || r === "Main.java") ?? todos[0] ?? null;
}

function Busca({ arquivos, aoEscolher, aoFechar }: { arquivos: string[]; aoEscolher: (r: string) => void; aoFechar: () => void }) {
  const [q, setQ] = useState(""); const [i, setI] = useState(0);
  const res = arquivos.filter((a) => a.toLowerCase().includes(q.toLowerCase())).slice(0, 12);
  return (
    <Modal titulo="Ir para arquivo" aoFechar={aoFechar} largura={560}>
      <input className="campo" autoFocus value={q} placeholder="Nome do arquivo" aria-label="Buscar arquivo" onChange={(e) => { setQ(e.target.value); setI(0); }}
        onKeyDown={(e) => { if (e.key === "ArrowDown") setI(Math.min(i + 1, res.length - 1)); if (e.key === "ArrowUp") setI(Math.max(i - 1, 0)); if (e.key === "Enter" && res[i]) aoEscolher(res[i]); }} />
      <ul className="busca">{res.map((r, k) => <li key={r}><button className={k === i ? "on" : ""} onClick={() => aoEscolher(r)}><b>{r.split("/").pop()}</b><small>{r}</small></button></li>)}</ul>
      {res.length === 0 && <p className="vazio">Nada encontrado.</p>}
    </Modal>
  );
}
