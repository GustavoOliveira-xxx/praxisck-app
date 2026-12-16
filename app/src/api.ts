// Contrato tipado com o núcleo (src-tauri/src/lib.rs). Toda chamada passa
// pelo IPC do Tauri; não há servidor local nem porta aberta.
import { invoke, Channel } from "@tauri-apps/api/core";

export interface ErroNucleo { codigo: string; mensagem: string }
export interface Jdk { home: string; versao: string; maior: number; fornecedor: string; java: string; javac: string; origem: string }
export interface PassoVisual { linha: number; metodo: string; profundidade: number; vars: [string, string, string][]; saida: string }
export interface Rastro { passos: PassoVisual[]; saidaFinal: string; codigo: number | null; limite: boolean; entrada: string; duracaoMs: number }
export interface Workspace { raiz: string; nome: string; confiavel: boolean; abertoEm: number; jdk: string | null; classe: string | null }
export interface No { nome: string; rel: string; pasta: boolean; filhos: No[] }
export interface Conteudo { texto: string; mtime: number }
export interface Recente { raiz: string; rel: string; abertoEm: number }
export interface Nota { id: number; titulo: string; corpo: string; alvo: string | null; atualizadoEm: number }
export interface Inicio { config: [string, string][]; workspaces: Workspace[]; versao: string; pastaDados: string; sistema: string }
export interface Mascote { totem: string | null; corpo: string | null; totemAnimacoes: string | null; cabeca: string | null; cabecaSvg: string | null }
export interface Diag { arquivo: string; linha: number; coluna: number | null; gravidade: "erro" | "aviso"; mensagem: string; explicacao: string | null }

export interface ItemAcademy { item: string; versao: number; estado: "visto" | "tentando" | "concluido"; tentativas: number; concluidoEm: number | null }
export interface EstadoAcademy { itens: ItemAcademy[]; favoritos: string[]; solucoes: string[] }
export interface Tentativa { item: string; versao: number; categoria: Avaliacao["categoria"]; em: number }
export interface Historico { tentativas: Tentativa[]; execucoes: number }
export interface Snippet { id: number | null; titulo: string; linguagem: string; tags: string[]; corpo: string; favorito: boolean; atualizadoEm?: number }
export interface CasoAvaliado { numero: number; oculto: boolean; passou: boolean; entrada: string | null; esperado: string | null; obtido: string | null; erro: string | null }
export interface Avaliacao {
  categoria: "aprovado" | "compilacao" | "execucao" | "tempo" | "saida" | "config";
  mensagem: string; explicacao: string | null; diagnosticos: Diag[]; casos: CasoAvaliado[]; duracaoMs: number;
}

export type Evento =
  | { tipo: "fase"; fase: "compilando" | "executando" }
  | { tipo: "diagnostico"; arquivo: string; linha: number; coluna: number | null; gravidade: "erro" | "aviso"; mensagem: string; explicacao: string | null }
  | { tipo: "saida"; canal: "out" | "err" | "javac"; texto: string }
  | { tipo: "truncado"; limite: number }
  | { tipo: "fim"; resultado: Resultado; codigo: number | null; duracaoMs: number; explicacao: string | null; classePrincipal: string | null };
export type Resultado = "sucesso" | "erro_compilacao" | "erro_execucao" | "cancelado" | "tempo_esgotado" | "erro_config";

export type Modelo = "console" | "livre" | "api-cliente" | "api-servidor" | "cpf";
export interface RespostaHttp { status: number; textoStatus: string; tipo: string; corpo: string; truncado: boolean; ms: number }

export const erroTexto = (e: unknown) => (typeof e === "object" && e && "mensagem" in e ? (e as ErroNucleo).mensagem : String(e));
export const erroCodigo = (e: unknown) => (typeof e === "object" && e && "codigo" in e ? (e as ErroNucleo).codigo : "");

// ---------- Mentor J.J com Gemini (M5) ----------
export interface SituacaoMentor { chave: boolean; usoHoje: number; porMinuto: number; porDia: number; tetoMinuto: number; tetoDia: number }
export interface ModeloGemini { id: string; nome: string; flash: boolean }
export interface TrechoMentor { rotulo: string; arquivo: string; linha: number; texto: string }
export interface PedidoMentor { tipo: "pergunta" | "erro" | "passo"; pergunta: string; nivel?: number; raiz?: string | null; projeto?: string | null; trechos: TrechoMentor[]; conversa: { quem: "aluno" | "jj"; texto: string }[] }
export interface Preparado { texto: string; redacoes: number; caracteres: number }
export type EventoMentor = { tipo: "parte"; texto: string } | { tipo: "fim"; motivo: string } | { tipo: "erro"; erro: ErroNucleo };

export const api = {
  mentorSituacao: () => invoke<SituacaoMentor>("mentor_situacao"),
  mentorChaveSalvar: (chave: string) => invoke<void>("mentor_chave_salvar", { chave }),
  mentorChaveApagar: () => invoke<void>("mentor_chave_apagar"),
  mentorModelos: () => invoke<ModeloGemini[]>("mentor_modelos"),
  mentorPreparar: (pedido: PedidoMentor) => invoke<Preparado>("mentor_preparar", { pedido }),
  mentorCopiavel: (texto: string) => invoke<string>("mentor_copiavel", { texto }),
  mentorEnviar: (texto: string, aoEvento: (e: EventoMentor) => void) => {
    const canal = new Channel<EventoMentor>();
    canal.onmessage = aoEvento;
    return invoke<number>("mentor_enviar", { texto, canal });
  },
  mentorCancelar: (id: number) => invoke<void>("mentor_cancelar", { id }),
  mentorCompletar: (antes: string, depois: string) => invoke<string>("mentor_completar", { antes, depois }),
  inicio: () => invoke<Inicio>("inicio"),
  configGravar: (chave: string, valor: string) => invoke<void>("config_gravar", { chave, valor }),
  jdkDetectar: () => invoke<Jdk[]>("jdk_detectar"),
  jdkManual: (caminho: string) => invoke<Jdk>("jdk_manual", { caminho }),
  workspaceAbrir: (raiz: string) => invoke<Workspace>("workspace_abrir", { raiz }),
  workspaceConfiar: (raiz: string, confiavel: boolean) => invoke<void>("workspace_confiar", { raiz, confiavel }),
  workspaceAjustar: (raiz: string, jdk: string | null, classe: string | null) => invoke<void>("workspace_ajustar", { raiz, jdk, classe }),
  visualRastrear: (topico: string, jdkHome: string) => invoke<Rastro>("visual_rastrear", { topico, jdkHome }),
  backupExportar: (destino: string) => invoke<void>("backup_exportar", { destino }),
  backupLer: (origem: string) => invoke<{ criadoEm: number; versaoApp: string; contagens: [string, number][] }>("backup_ler", { origem }),
  backupImportar: (origem: string) => invoke<[{ criadoEm: number; versaoApp: string; contagens: [string, number][] }, string]>("backup_importar", { origem }),
  tempoSomar: (dia: string, area: string, segundos: number) => invoke<void>("tempo_somar", { dia, area, segundos }),
  tempoAtivo: () => invoke<[string, string, number][]>("tempo_ativo"),
  classesPrincipais: (raiz: string) => invoke<string[]>("classes_principais", { raiz }),
  arvore: (raiz: string) => invoke<No>("arvore", { raiz }),
  ler: (raiz: string, rel: string) => invoke<Conteudo>("arquivo_ler", { raiz, rel }),
  escrever: (raiz: string, rel: string, texto: string, mtime: number | null, forcar = false) => invoke<number>("arquivo_escrever", { raiz, rel, texto, mtime, forcar }),
  criar: (raiz: string, rel: string, pasta: boolean) => invoke<string>("item_criar", { raiz, rel, pasta }),
  renomear: (raiz: string, de: string, para: string) => invoke<string>("item_renomear", { raiz, de, para }),
  excluir: (raiz: string, rel: string) => invoke<void>("item_excluir", { raiz, rel }),
  pastaProjetos: () => invoke<string>("pasta_projetos"),
  projetoNovo: (pai: string, nome: string, modelo: Modelo) => invoke<string>("projeto_novo", { pai, nome, modelo }),
  recentes: (raiz?: string) => invoke<Recente[]>("recentes", { raiz }),
  executar: (pedido: { raiz: string; jdkHome: string; classe?: string | null; timeoutS: number; entrada?: string | null }, aoEvento: (e: Evento) => void) => {
    const canal = new Channel<Evento>();
    canal.onmessage = aoEvento;
    return invoke<number>("executar", { pedido, canal });
  },
  stdin: (texto: string) => invoke<void>("stdin_enviar", { texto }),
  stdinFechar: () => invoke<void>("stdin_fechar"),
  cancelar: () => invoke<boolean>("cancelar"),
  httpTestar: (pedido: { metodo: string; url: string; corpo: string | null; tipo: string | null }) => invoke<RespostaHttp>("http_testar", { pedido }),
  notas: () => invoke<Nota[]>("notas"),
  notaSalvar: (id: number | null, titulo: string, corpo: string, alvo: string | null) => invoke<number>("nota_salvar", { id, titulo, corpo, alvo }),
  notaExcluir: (id: number) => invoke<void>("nota_excluir", { id }),
  mascote: () => invoke<Mascote>("mascote"),
  mascoteImportar: (pasta: string) => invoke<Mascote>("mascote_importar", { pasta }),
  mascoteRemover: () => invoke<void>("mascote_remover"),
  mascoteProcurar: () => invoke<Mascote>("mascote_procurar"),
  verificar: (raiz: string, jdkHome: string) => invoke<Diag[]>("verificar", { raiz, jdkHome }),
  indiceJdk: (jdkHome: string) => invoke<string>("indice_jdk", { jdkHome }),
  // Academy
  academyEstado: () => invoke<EstadoAcademy>("academy_estado"),
  academyMarcar: (item: string, versao: number, estado: "visto" | "concluido") => invoke<void>("academy_marcar", { item, versao, estado }),
  academyFavorito: (item: string, ligado: boolean) => invoke<void>("academy_favorito", { item, ligado }),
  academyRascunho: (item: string) => invoke<string | null>("academy_rascunho", { item }),
  academyRascunhoGravar: (item: string, codigo: string | null) => invoke<void>("academy_rascunho_gravar", { item, codigo }),
  academyTestar: (pedido: { exercicio: string; versao: number; codigo: string; jdkHome: string; casos: { entrada: string; saida: string; oculto?: boolean; harness?: boolean }[]; comparador: string; alterado: boolean; harness?: string | null }) =>
    invoke<Avaliacao>("academy_testar", { pedido }),
  academyCopiar: (nome: string, arquivos: [string, string][]) => invoke<Workspace>("academy_copiar", { nome, arquivos }),
  academySolucao: (item: string, versao: number) => invoke<void>("academy_solucao", { item, versao }),
  academyHistorico: (limite: number) => invoke<Historico>("academy_historico", { limite }),
  snippets: () => invoke<Snippet[]>("snippets"),
  snippetSalvar: (snippet: Snippet) => invoke<number>("snippet_salvar", { snippet }),
  snippetExcluir: (id: number) => invoke<void>("snippet_excluir", { id }),
};
