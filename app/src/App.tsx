import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ask, open } from "@tauri-apps/plugin-dialog";
import { api, erroCodigo, erroTexto, type Evento, type Jdk, type Mascote, type No, type Recente, type Workspace, type Modelo } from "./api";
import { montarFundo } from "../../shared/fundo.js";
import { Avisos, Icone, Modal, Pergunta, type Aviso, type Opcao } from "./componentes/base";
import { Titulo, type Modo } from "./componentes/Titulo";
import { Explorador } from "./componentes/Explorador";
import { Editor, type Aba, type Diagnostico } from "./componentes/Editor";
import { Terminal, type Linha } from "./componentes/Terminal";
import { Mentor } from "./componentes/Mentor";
import { Ajustes, Notas, type Config } from "./componentes/Paineis";
import { Onboarding } from "./componentes/Onboarding";
import { Cena } from "./componentes/Cena";
import { Comemoracao } from "./componentes/Comemoracao";
import { convertFileSrc } from "@tauri-apps/api/core";
import { carregarIndice, definirProjeto, lerClassesDoFonte, type ClasseIdx } from "./sugestoes";
import { aoEditarNoDisco, aoMudarLsp, apiLsp, iniciarLsp, lspArquivos, lspSalvou, pararLsp, type EstadoLsp, type SituacaoLsp } from "./lsp";
import { Analise } from "./componentes/Analise";
import { Academy } from "./componentes/Academy";
import { Desafios } from "./componentes/Desafios";
import { AjustesMentor, ConversaMentor, ObjetivoProjeto, useMentorIA, type Contexto } from "./componentes/MentorIA";
import { ponte } from "./ponte";
import { Progresso } from "./componentes/Progresso";
import { topicoPorId, type Topico } from "./academy";
import { aplicarIconeJJ } from "./icone";
import { ExecutarCom } from "./componentes/ExecutarCom";
import { Backup } from "./componentes/Backup";
import { contarTempo, type Area } from "./tempo";

// mensagens do javac sem explicação pronta: tradução curta
function traduzir(m: string) {
  if (/cannot find symbol/.test(m)) return "Esse nome não existe aqui. Confira a digitação, se a variável foi declarada antes ou se falta um import (passe o mouse no erro: o J.J sugere a correção).";
  if (/incompatible types/.test(m)) return "Os tipos não combinam: você está guardando um valor de um tipo numa variável de outro (ex.: texto num int).";
  if (/might not have been initialized/.test(m)) return "A variável é usada antes de receber um valor. Dê um valor inicial a ela.";
  if (/missing return statement/.test(m)) return "O método promete devolver um valor, mas algum caminho termina sem return.";
  if (/unreachable statement/.test(m)) return "Essa linha nunca roda (vem depois de um return, break ou laço infinito).";
  if (/already defined/.test(m)) return "Esse nome já foi usado neste trecho. Escolha outro nome para a variável.";
  if (/class, interface, enum, or record expected/.test(m)) return "Tem código fora da classe, ou sobrou uma chave }. Confira o fechamento das chaves.";
  if (/not a statement/.test(m)) return "Essa linha não faz nada sozinha. Talvez falte uma atribuição (=) ou chamar um método.";
  return m;
}

const MODELOS: Opcao[] = [
  { valor: "console", titulo: "Console", desc: "Scanner: pergunta e responde no terminal" },
  { valor: "api-cliente", titulo: "Cliente de API", desc: "Consulta CEP no ViaCEP com HttpClient e JSON" },
  { valor: "api-servidor", titulo: "Minha primeira API", desc: "Servidor HTTP do Java: GET e POST em localhost:8080" },
  { valor: "cpf", titulo: "Validador de CPF", desc: "Dígitos verificadores, sem internet" },
];
type Secao = "explorador" | "aprender" | "desafios" | "notas" | "progresso" | "ajustes";
const PADRAO: Config = {
  fonte: 14, autosave: true, mascote: true, boasVindas: true, timeout: 0, jdk: "", analise: true,
  mentorIa: "", mentorModelo: "", mentorGratis: "", mentorPorMinuto: 4, mentorPorDia: 80, mentorFantasma: false,
};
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
  servidor: "API no ar! Teste na aba Requisições, lá embaixo. Ela fica rodando até você clicar em Cancelar.",
  sucesso: "Rodou até o fim sem erro. Boa!",
  cancelado: "Execução cancelada. O processo e os filhos foram encerrados.",
};

const lerLocal = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const gravarLocal = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* sem armazenamento */ } };

export default function App() {
  // ---------- estado base ----------
  const [pronto, setPronto] = useState(false);
  const [cfg, setCfg] = useState<Config>(PADRAO);
  const [versao, setVersao] = useState("");
  const [pastaDados, setPastaDados] = useState("");
  const [jdks, setJdks] = useState<Jdk[]>([]);
  const [detectando, setDetectando] = useState(true);
  const [ws, setWs] = useState<Workspace | null>(null);
  const [execCom, setExecCom] = useState(false);
  const [notaNova, setNotaNova] = useState<string | null>(null);
  // JDK só deste projeto (escolhido na barra de status); se sumiu do PC, volta ao padrão do app
  const jdkDoProjeto = ws?.jdk && jdks.some((j) => j.home === ws.jdk) ? ws.jdk : "";
  const jdk = jdkDoProjeto || cfg.jdk;
  const [arvore, setArvore] = useState<No | null>(null);
  const todosArquivosRef = useRef<string[]>([]);
  const [abas, setAbas] = useState<Aba[]>([]);
  // projeto que sobe um servidor (API): o terminal e o J.J apontam para a aba Requisições
  const ehServidor = useMemo(() => abas.some((a) => /HttpServer\.create|new ServerSocket|SpringApplication\.run/.test(a.texto)), [abas]);
  const [ativa, setAtiva] = useState<string | null>(null);
  const [cursor, setCursor] = useState([1, 1]);
  const [secao, setSecao] = useState<Secao>("explorador");
  const [modo, setModo] = useState<Modo>("construir");
  // tempo ativo (RF-047): a área sai da tela em que a pessoa está
  const areaRef = useRef<Area>("construir");
  areaRef.current = secao === "aprender" ? "aprender" : secao === "desafios" ? "desafios" : modo === "construir" ? "construir" : "outros";
  useEffect(() => contarTempo(() => areaRef.current), []);
  const [onboarding, setOnboarding] = useState(false);
  const [cena, setCena] = useState(false);
  const [comemora, setComemora] = useState<string | null>(null);
  const comemorou = useRef(0), ultimoFalhou = useRef(false);
  const [mascote, setMascote] = useState<Mascote | null>(null);
  const [recentes, setRecentes] = useState<Recente[]>([]);
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const [pergunta, setPergunta] = useState<null | { titulo: string; rotulo?: string; inicial?: string; dica?: string; confirmar?: string; opcoes?: Opcao[]; ok: (v: string, opcao: string) => void }>(null);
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
        // procura e importa o J.J sozinho se ele estiver nas pastas de costume
        const m = await api.mascoteProcurar().catch(() => api.mascote());
        setMascote(m);
        aplicarIconeJJ(m.cabeca);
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
      lspSalvou(rel);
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

  // ---------- sugestões: índice do JDK e classes do projeto ----------
  const [sugestoes, setSugestoes] = useState<"" | "gerando" | "prontas" | "falhou">("");
  useEffect(() => {
    if (!jdk) return;
    let vivo = true; setSugestoes("gerando");
    api.indiceJdk(jdk).then((j) => { if (!vivo) return; carregarIndice(j); setSugestoes("prontas"); })
      .catch(() => vivo && setSugestoes("falhou"));
    return () => { vivo = false; };
  }, [jdk]);
  // classes do projeto (Item, Comanda...) entram nas sugestões; abas abertas valem pelo texto atual
  const fontesProjeto = useRef(new Map<string, string>());
  useEffect(() => { fontesProjeto.current.clear(); }, [ws?.raiz]);
  useEffect(() => {
    if (!ws) return;
    const t = setTimeout(async () => {
      const javas = todosArquivos.filter((r) => r.endsWith(".java")).slice(0, 120);
      for (const r of javas) if (!fontesProjeto.current.has(r)) fontesProjeto.current.set(r, await api.ler(ws.raiz, r).then((c) => c.texto).catch(() => ""));
      for (const a of abasRef.current) if (a.rel.endsWith(".java")) fontesProjeto.current.set(a.rel, a.texto);
      const cs: ClasseIdx[] = [];
      for (const [, texto] of fontesProjeto.current) cs.push(...lerClassesDoFonte(texto));
      definirProjeto(cs);
    }, 700);
    return () => clearTimeout(t);
  }, [ws, abas, arvore]);

  // ---------- J.J verifica enquanto você digita (compila sem executar) ----------
  const [verificando, setVerificando] = useState(false);
  const errosAntes = useRef(0);
  const erroExecucao = useRef<{ assinatura: string; diags: Diagnostico[] } | null>(null);
  const [revisao, setRevisao] = useState(0); // arquivos fechados alterados por correções do J.J
  const assinatura = useMemo(() => revisao + "#" + abas.map((a) => a.rel + ":" + a.salvo.length + ":" + a.mtime).join("|"), [abas, revisao]);
  useEffect(() => {
    if (!ws || !jdk || fase !== "parado") return;
    if (!abasRef.current.some((a) => a.rel.endsWith(".java"))) return;
    let vivo = true;
    const t = setTimeout(async () => {
      setVerificando(true);
      try {
        const ds = await api.verificar(ws.raiz, jdk);
        if (!vivo) return;
        // o erro de execução continua no painel até o código mudar
        const ex = erroExecucao.current;
        setDiags(ex && ex.assinatura === assinatura ? [...ds, ...ex.diags] : ds);
        if (ex && ex.assinatura !== assinatura) erroExecucao.current = null;
        const erros = ds.filter((d) => d.gravidade === "erro");
        if (erros.length && (errosAntes.current === 0 || erros[0].mensagem !== diagsRef.current.find((d) => d.gravidade === "erro")?.mensagem)) {
          const d = erros[0];
          humorPor("explicando", 4000);
          setFala(`Dica: ${d.arquivo.split("/").pop()}, linha ${d.linha}. ${d.explicacao ?? traduzir(d.mensagem)}${erros.length > 1 ? ` (mais ${erros.length - 1} no painel Problemas)` : ""}`);
        } else if (!erros.length && errosAntes.current > 0) {
          humorPor("acerto", 1800);
          setFala("Agora compila! Pode executar com F5.");
        }
        errosAntes.current = erros.length;
      } catch { /* sem JDK ou projeto fora do ar: a execução mostra o erro */ }
      finally { if (vivo) setVerificando(false); }
    }, 450);
    return () => { vivo = false; clearTimeout(t); };
  }, [assinatura, ws, jdk, fase]);
  const diagsRef = useRef(diags); diagsRef.current = diags;
  const assinaturaRef = useRef(assinatura); assinaturaRef.current = assinatura;

  // ---------- análise avançada (Eclipse JDT LS): só se instalada e ligada ----------
  const [lspEstado, setLspEstado] = useState<EstadoLsp>("desligado");
  const [lspSit, setLspSit] = useState<SituacaoLsp | null>(null);
  const lspAvisou = useRef(false);
  const consultarLsp = useCallback(() => { if (jdk) apiLsp.situacao(jdk).then(setLspSit).catch(() => setLspSit(null)); }, [jdk]);
  useEffect(() => aoMudarLsp((e) => {
    setLspEstado(e);
    if (e === "pronto" && !lspAvisou.current) { lspAvisou.current = true; humorPor("acerto", 1800); setFala("Análise avançada ligada: agora entendo lambdas, genéricos e chamadas encadeadas, e mostro os erros enquanto você digita."); }
  }), []);
  useEffect(consultarLsp, [consultarLsp]);
  const lspPode = !!(ws && jdk && cfg.analise && lspSit?.instalado && lspSit.javaServidor);
  useEffect(() => {
    if (!lspPode || !ws) { pararLsp(); return; }
    iniciarLsp(ws.raiz, jdk);
  }, [lspPode, ws?.raiz, jdk]);
  useEffect(() => () => pararLsp(), []);
  useEffect(() => { lspArquivos(todosArquivosRef.current); }, [arvore]);
  useEffect(() => aoEditarNoDisco((rel) => { fontesProjeto.current.delete(rel); setRevisao((n) => n + 1); avisar("ok", `J.J alterou ${rel.split("/").pop()} para você.`); }), [avisar]);

  // ---------- execução ----------
  const executar = async () => {
    if (!ws) return avisar("info", "Abra um projeto primeiro.");
    if (fase !== "parado") return;
    if (!jdk) { setSecao("ajustes"); return avisar("erro", "Escolha um JDK em Ajustes para executar."); }
    if (!ws.confiavel) { setConfianca(true); return; }
    if (!(await salvarTudo())) return;
    setLinhas([{ canal: "sis", texto: `▸ ${new Date().toLocaleTimeString("pt-BR")} · compilando ${ws.nome}\n` }]);
    setDiags([]);
    setFase("compilando"); setEstadoTerm("compilando"); humorPor("processando"); setFala(FALAS.compilando);
    const novos: Diagnostico[] = [];
    try {
      await api.executar({ raiz: ws.raiz, jdkHome: jdk, classe: ws.classe ?? null, timeoutS: cfg.timeout }, (ev: Evento) => {
        switch (ev.tipo) {
          case "fase":
            if (ev.fase === "executando") { setFase("executando"); setEstadoTerm("executando"); humorPor("explicando"); setFala(ehServidor ? FALAS.servidor : FALAS.executando); setLinhas((l) => [...l, { canal: "sis", texto: "▸ executando\n" }]); }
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
    const tinhaErro = ultimoFalhou.current; ultimoFalhou.current = ev.resultado !== "sucesso" && ev.resultado !== "cancelado";
    const s = (ev.duracaoMs / 1000).toFixed(2).replace(".", ",");
    const rot: Record<string, string> = { sucesso: "concluído", erro_compilacao: "erro de compilação", erro_execucao: "erro em execução", cancelado: "cancelado", tempo_esgotado: "tempo esgotado", erro_config: "configuração" };
    setEstadoTerm(`${rot[ev.resultado]} · ${s} s`);
    const ok = ev.resultado === "sucesso";
    setLinhas((l) => [...l, { canal: ok ? "ok" : ev.resultado === "cancelado" ? "sis" : "falha", texto: `\n▸ ${rot[ev.resultado]}${ev.codigo !== null ? ` (código ${ev.codigo})` : ""} em ${s} s\n` }, ...(ev.explicacao ? [{ canal: "sis" as const, texto: `  ${ev.explicacao}\n` }] : [])]);
    if (ok) {
      humorPor("acerto", 2600); setFala(FALAS.sucesso); fundo.current?.pulso();
      // corpo inteiro comemorando: na 1ª vitória da sessão ou quando corrigiu um erro (no máximo 1 a cada 90 s)
      const agora = Date.now();
      if ((tinhaErro || !comemorou.current) && agora - comemorou.current > 90_000) { comemorou.current = agora; setComemora(tinhaErro ? "Corrigiu e rodou! Mandou bem." : "Rodou! Bora pro próximo."); }
    }
    else if (ev.resultado === "cancelado") { humorPor("concorda", 1600); setFala(FALAS.cancelado); }
    else {
      humorPor("erro"); setTimeout(() => setHumor("incentivo"), 2400);
      const primeiro = novos.find((d) => d.gravidade === "erro");
      if (ev.resultado === "erro_execucao" && novos.length) erroExecucao.current = { assinatura: assinaturaRef.current, diags: novos };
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
    setPergunta({ titulo: "Novo projeto", rotulo: "NOME E MODELO", inicial: "meu-projeto", confirmar: "Criar", opcoes: MODELOS, ok: async (nome, modelo) => {
      setPergunta(null);
      try { const raiz = await api.projetoNovo(pai, nome, modelo as Modelo); const w = await abrirWorkspace(raiz); await api.workspaceConfiar(w.raiz, true); setWs({ ...w, confiavel: true }); avisar("ok", "Projeto criado."); }
      catch (e) { avisar("erro", erroTexto(e)); }
    } });
  };

  // "Abrir no editor" da Academy: cópia do exemplo num projeto novo (o original não muda)
  // ---------- Mentor com IA (M5): contexto só do que o aluno marcar ----------
  const ativaRef = useRef(ativa); ativaRef.current = ativa;
  const cursorRef = useRef(cursor); cursorRef.current = cursor;
  const ctxMentor: Contexto = {
    raiz: ws?.raiz ?? null,
    projeto: ws?.nome ?? null,
    atual: () => { const a = abasRef.current.find((x) => x.rel === ativaRef.current); return a ? { rel: a.rel, texto: a.texto, linha: cursorRef.current[0] } : null; },
    texto: async (rel) => {
      const a = abasRef.current.find((x) => x.rel === rel);
      if (a) return a.texto;
      if (!ws) return null;
      try { return (await api.ler(ws.raiz, rel)).texto; } catch { return null; }
    },
    outras: () => abasRef.current.map((a) => a.rel),
  };
  const [focarMentor, setFocarMentor] = useState(0);
  const ia = useMentorIA({ cfg, mudar: mudarCfg, avisar, aoJJ: (h, f, ms) => { humorPor(h, ms ?? 0); setFala(f); }, ctx: ctxMentor, aoMostrar: () => setFocarMentor((n) => n + 1) });
  useEffect(() => { ponte.explicarErro = cfg.mentorIa === "nao" ? null : (d) => ia.explicarErro(d); });
  // nota ligada: abre a aula (Aprender) ou o projeto (Construir)
  const abrirAlvoNota = async (alvo: string) => {
    if (alvo.startsWith("aula:")) {
      if (!topicoPorId(alvo.slice(5))) return avisar("erro", "Essa aula não existe mais nesta versão.");
      gravarLocal("academy.topico", alvo.slice(5)); gravarLocal("academy.aba", "aula");
      setSecao("aprender"); setModo("aprender");
    } else if (alvo.startsWith("projeto:")) {
      try { await abrirWorkspace(alvo.slice(8)); setSecao("explorador"); setModo("construir"); }
      catch (e) { avisar("erro", "Não consegui abrir esse projeto: " + erroTexto(e)); }
    }
  };
  const criarObjetivo = async () => {
    if (!ws) return;
    try {
      await api.escrever(ws.raiz, "objetivos.md", "# Objetivo do projeto\n\nO que este programa deve fazer:\n\n- \n", null);
      await recarregarArvore(); abrirArquivo("objetivos.md");
    } catch (e) { avisar("erro", erroTexto(e)); }
  };

  // "Salvar como projeto" da calculadora: o código vira um projeto de verdade no editor
  const salvarComoProjeto = async (nome: string, codigo: string) => {
    try {
      if (!(await salvarTudo())) return;
      const w = await api.academyCopiar(nome.toLowerCase(), [["Main.java", codigo]]);
      await abrirWorkspace(w.raiz);
      setWs({ ...w, confiavel: true });
      setModo("construir");
      setSecao("explorador");
      humorPor("acerto", 3500);
      setFala(`${nome} salva como projeto. Agora é sua: aperte F5 e use de verdade.`);
    } catch (e) { avisar("erro", erroTexto(e)); }
  };

  const abrirExemplo = async (t: Topico) => {
    try {
      if (!(await salvarTudo())) return;
      const w = await api.academyCopiar(`${t.modulo}-${t.slug}`, [["Main.java", t.exemplo]]);
      await abrirWorkspace(w.raiz);
      setWs({ ...w, confiavel: true });
      setModo("construir");
      humorPor("explicando", 3500);
      setFala(`Cópia do exemplo de ${t.titulo} aberta. Mexa à vontade e aperte F5: o original continua na aula.`);
    } catch (e) { avisar("erro", erroTexto(e)); }
  };

  // ---------- atalhos ----------
  useEffect(() => {
    const t = (e: KeyboardEvent) => {
      const naAcademy = secao === "aprender" || secao === "desafios" || secao === "progresso";
      if (e.ctrlKey && e.key.toLowerCase() === "s") { e.preventDefault(); if (ativa && !naAcademy) salvar(ativa).then((ok) => ok && avisar("ok", "Salvo.")); }
      if (e.key === "F5" || (e.ctrlKey && e.key === "Enter")) { e.preventDefault(); if (!naAcademy) executar(); }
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
  const jdkAtual = jdks.find((j) => j.home === jdk);
  const trilha = ws ? [ws.nome, ...(ativa ? ativa.split("/") : [])] : ["nenhum projeto"];
  const todosArquivos = useMemo(() => (arvore ? listar(arvore) : []), [arvore]);
  todosArquivosRef.current = todosArquivos;
  const cabecaUrl = mascote?.cabeca ? convertFileSrc(mascote.cabeca) : null;

  if (!pronto) return <div className="carregando"><span className="giro" /> Praxis CK</div>;

  // telas de página inteira (sem editor no meio)
  const tela = secao === "aprender" || secao === "desafios" || secao === "progresso";
  return (
    <>
      <canvas className="fundo-app" ref={fundoCv} aria-hidden="true" />
      <div className={`app ${secao !== "explorador" ? "app--lateral" : ""} ${tela ? "app--academy" : ""}`} data-app>
        <Titulo trilha={trilha} modo={modo} setModo={(m) => { setModo(m); setSecao(m === "aprender" ? "aprender" : "explorador"); }} aoBuscar={() => ws && setBusca(true)} cabeca={cabecaUrl} />

        <nav className="atividades" aria-label="Seções">
          {([["explorador", "construir", "Projeto"], ["aprender", "aprender", "Aprender"], ["desafios", "desafios", "Desafios"], ["notas", "notas", "Notas"], ["progresso", "progresso", "Progresso"]] as const).map(([s, ic, rot]) => (
            <button key={s} className={`ativ ${secao === s ? "ativ--ativa" : ""}`} title={rot} aria-pressed={secao === s} onClick={() => { setSecao(s); if (s === "aprender") setModo("aprender"); else if (s === "explorador") setModo("construir"); }}>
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
        {secao === "notas" && <Notas avisar={(t, s) => avisar(t, s)} tituloAula={(id) => topicoPorId(id)?.titulo ?? null} ligacao={{
          aula: (() => { const t = topicoPorId(lerLocal("academy.topico") ?? ""); return t ? { id: t.id, titulo: t.titulo } : null; })(),
          projeto: ws ? { raiz: ws.raiz, nome: ws.nome } : null,
          nova: notaNova, aoUsarNova: () => setNotaNova(null), aoAbrir: abrirAlvoNota,
        }} />}
        {secao === "ajustes" && (
          <Ajustes cfg={cfg} mudar={mudarCfg} jdks={jdks} detectando={detectando} aoDetectar={() => detectar()} aoManual={(j) => { setJdks((l) => (l.some((x) => x.home === j.home) ? l : [...l, j])); mudarCfg({ jdk: j.home }); }}
            mascote={mascote} aoMascote={(m) => { setMascote(m); aplicarIconeJJ(m?.cabeca ?? null); }} pastaDados={pastaDados} versao={versao} avisar={(t, s) => avisar(t, s)}
            extra={<>
              <Analise ligada={cfg.analise} aoLigar={(v) => mudarCfg({ analise: v })} situacao={lspSit} estado={lspEstado} aoMudou={consultarLsp} avisar={(t, s) => avisar(t, s)} />
              <AjustesMentor cfg={cfg} mudar={mudarCfg} avisar={(t, s) => avisar(t, s)} />
              <Backup avisar={(t, s) => avisar(t, s)} />
            </>} />
        )}
        {secao === "aprender" && (
          <Academy jdk={cfg.jdk} fonte={cfg.fonte} avisar={avisar} aoAjustes={() => setSecao("ajustes")} aoAbrirNoEditor={abrirExemplo}
            aoAnotar={(t) => { setNotaNova(`aula:${t.id}`); setSecao("notas"); setModo("construir"); }}
            aoJJ={(e, f, ms) => { humorPor(e, ms ?? 0); setFala(f); }} aoComemorar={(f) => { if (mascote?.corpo && cfg.mascote) setComemora(f); }} />
        )}
        {secao === "desafios" && (
          <Desafios jdk={cfg.jdk} fonte={cfg.fonte} avisar={avisar} aoAjustes={() => setSecao("ajustes")} aoSalvarProjeto={salvarComoProjeto}
            aoJJ={(e, f, ms) => { humorPor(e, ms ?? 0); setFala(f); }} aoComemorar={(f) => { if (mascote?.corpo && cfg.mascote) setComemora(f); }} />
        )}
        {secao === "progresso" && <Progresso avisar={avisar} aoIr={(s) => { setSecao(s); if (s === "aprender") setModo("aprender"); }} />}

        <main className={`centro ${tela ? "centro--oculto" : ""}`}>
          <Editor cabeca={cabecaUrl} raiz={ws?.raiz ?? ""} abas={abas} ativa={ativa} diagnosticos={diags} fonte={cfg.fonte} rodando={fase !== "parado"} irPara={irPara}
            aoAtivar={setAtiva} aoFecharAba={fecharAba} aoMudar={(rel, t) => setAbas((l) => l.map((a) => (a.rel === rel ? { ...a, texto: t } : a)))}
            aoCursor={(l, c) => setCursor([l, c])} aoExecutar={executar} aoCancelar={cancelar} />
          <Terminal linhas={linhas} diagnosticos={diags} estado={estadoTerm} rodando={fase !== "parado"} aceitaEntrada={fase === "executando"} servidor={ehServidor}
            aoEnviar={(t) => { setLinhas((l) => [...l, { canal: "eco", texto: t + "\n" }]); api.stdin(t).catch((e) => avisar("erro", erroTexto(e))); }}
            aoFecharEntrada={() => api.stdinFechar()} aoCancelar={cancelar} aoLimpar={() => setLinhas([])} aoIrPara={irParaDiag}
            aoExplicar={cfg.mentorIa === "nao" ? undefined : (d) => ia.explicarErro(d)} />
        </main>

        <Mentor mascote={mascote} ativo={cfg.mascote} estado={humor} fala={fala} recentes={recentes} raiz={ws?.raiz ?? null}
          aoTrocarEstado={(e) => humorPor(e)}
          aoImportar={async () => {
            const pasta = await open({ directory: true, title: "Pasta com os arquivos do J.J (PraxisCK_Totem.glb)" });
            if (typeof pasta !== "string") return;
            try { const m = await api.mascoteImportar(pasta); setMascote(m); aplicarIconeJJ(m.cabeca); avisar("ok", "O J.J chegou!"); humorPor("saudacao", 2500); }
            catch (e) { avisar("erro", erroTexto(e)); }
          }}
          aoCutucar={(n, r) => { humorPor(r, 1800); setFala(n >= 5 ? CUTUCOES_DEMAIS[Math.floor(Math.random() * CUTUCOES_DEMAIS.length)] : CUTUCOES[Math.floor(Math.random() * CUTUCOES.length)]); }}
          aoAbrirRecente={async (r) => { if (r.raiz !== ws?.raiz) await abrirWorkspace(r.raiz).catch((e) => avisar("erro", erroTexto(e))); abrirArquivo(r.rel, r.raiz); }}
          focar={focarMentor}
          conversa={<ConversaMentor ia={ia} ctx={ctxMentor} cfg={cfg} avisar={avisar} aoAjustes={() => setSecao("ajustes")} />}
          objetivo={<ObjetivoProjeto ia={ia} ctx={ctxMentor} versao={abas.find((a) => a.rel === "objetivos.md")?.texto ?? ""} aoAbrir={() => { setSecao("explorador"); setModo("construir"); abrirArquivo("objetivos.md"); }} aoCriar={() => { setSecao("explorador"); setModo("construir"); criarObjetivo(); }} />} />

        <footer className="status">
          <button className="status__item status__item--verde" onClick={() => setSecao("explorador")}><Icone nome="pasta" /> {ws?.nome ?? "sem projeto"}</button>
          <button className={`status__item ${jdkAtual ? "" : "status__item--alerta"}`} onClick={() => (ws ? setExecCom(true) : setSecao("ajustes"))} title={jdkDoProjeto ? "JDK só deste projeto (clique para mudar)" : "JDK padrão do app (clique para escolher um só para este projeto)"}><Icone nome="java" /> {jdkAtual ? `Java ${jdkAtual.versao}${jdkDoProjeto ? " · projeto" : ""}` : detectando ? "procurando JDK…" : "sem JDK"}</button>
          {ws && <button className="status__item" onClick={() => setExecCom(true)} title="Classe principal que o Executar roda (clique para escolher)"><Icone nome="executar" /> {ws.classe ? ws.classe : "classe: automática"}</button>}
          {ws && <span className={`status__item ${ws.confiavel ? "" : "status__item--alerta"}`}><Icone nome="escudo" /> {ws.confiavel ? "confiável" : "não confiável"}</span>}
          <span className={`status__item status__exec status__exec--${fase}`}>{fase}</span>
          <span className="status__espaco" />
          {verificando && <span className="status__item status__item--verde"><span className="giro giro--mini" /> J.J verificando</span>}
          {lspPode && lspEstado !== "pronto" && lspEstado !== "desligado" && (
            <button className={`status__item ${lspEstado === "erro" ? "status__item--alerta" : ""}`} onClick={() => setSecao("ajustes")}>
              {lspEstado === "erro" ? "análise avançada parou" : <><span className="giro giro--mini" /> análise avançada carregando</>}
            </button>
          )}
          {lspEstado === "pronto" ? (
            <button className="status__item status__item--verde" onClick={() => setSecao("ajustes")} title="Eclipse JDT LS: entende lambdas, genéricos e mostra erros enquanto você digita (Ctrl+. corrige)">J.J entende seu código</button>
          ) : <span className={`status__item ${sugestoes === "falhou" ? "status__item--alerta" : ""}`} title="Sugestões geradas a partir do seu JDK (Ctrl+Espaço abre a lista)">
            {sugestoes === "prontas" ? `sugestões: Java ${jdkAtual?.maior ?? ""}` : sugestoes === "gerando" ? "preparando sugestões…" : sugestoes === "falhou" ? "sugestões: só atalhos" : "sugestões"}
          </span>}
          {ativa && <span className="status__item">Ln {cursor[0]}, Col {cursor[1]}</span>}
          <span className="status__item">UTF-8</span>
          <span className={`status__item ${sujos.size ? "status__item--alerta" : "status__item--salvo"}`}>{sujos.size ? `${sujos.size} não salvo${sujos.size > 1 ? "s" : ""}` : "salvo"}</span>
        </footer>
      </div>

      {onboarding && (
        <Onboarding cabeca={cabecaUrl} jdks={jdks} detectando={detectando} jdkSel={cfg.jdk} aoJdk={(h) => mudarCfg({ jdk: h })} aoManual={(j) => { setJdks((l) => [...l, j]); mudarCfg({ jdk: j.home }); }}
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

      {comemora && mascote?.corpo && cfg.mascote && <Comemoracao corpo={mascote.corpo} frase={comemora} aoFechar={() => setComemora(null)} />}
      {cena && mascote?.corpo && cfg.mascote && <Cena corpo={mascote.corpo} projeto={ws?.nome ?? ""} arquivo={ativa?.split("/").pop() ?? null} aoFechar={() => setCena(false)} />}

      {execCom && ws && <ExecutarCom ws={ws} jdks={jdks} jdkPadrao={cfg.jdk} aoMudar={setWs} aoFechar={() => setExecCom(false)} avisar={avisar} />}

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
      {ia.modais}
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
