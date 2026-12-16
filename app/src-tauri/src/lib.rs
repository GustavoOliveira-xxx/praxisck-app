//! Praxis CK: comandos IPC tipados entre a interface e o núcleo local.
//! Comunicação só pelo IPC do Tauri (sem servidor nem porta aberta);
//! eventos de execução chegam por Channel. Ver docs/adr/0002-ipc.md.

mod academy;
mod atalhos;
mod backup;
mod db;
mod didatica;
mod erro;
mod gemini;
mod indice;
mod jdk;
mod lsp;
mod processo;
mod requisicao;
mod runner;
mod visual;
mod workspace;

use db::Db;
use erro::{Erro, Res};
use runner::{Emissor, Evento, Pedido, Runner};
use serde::Serialize;
use std::path::PathBuf;
use std::sync::Arc;
use tauri::ipc::Channel;
use tauri::{Manager, State};

struct Estado {
    db: Arc<Db>,
    runner: Arc<Runner>,
    cache: PathBuf,
    dados: PathBuf,
    lsp: std::sync::Mutex<Option<lsp::Servidor>>,
    mentor: Arc<gemini::Mentor>,
}

// ---------- configuração e ambiente ----------

#[derive(Serialize)]
struct Inicio {
    config: Vec<(String, String)>,
    workspaces: Vec<db::Workspace>,
    versao: String,
    #[serde(rename = "pastaDados")]
    pasta_dados: String,
    sistema: String,
}

#[tauri::command]
fn inicio(e: State<Estado>, app: tauri::AppHandle) -> Res<Inicio> {
    Ok(Inicio {
        config: e.db.config_todas()?,
        workspaces: e.db.workspaces()?,
        versao: app.package_info().version.to_string(),
        pasta_dados: jdk::limpar(&e.dados),
        sistema: std::env::consts::OS.into(),
    })
}

// ---------- visualizador (RF-050/051) ----------

/// Só exemplos das aulas: recebe o ID, o código vem embutido no app.
#[tauri::command]
async fn visual_rastrear(e: State<'_, Estado>, topico: String, jdk_home: String) -> Res<visual::Rastro> {
    let cache = e.cache.clone();
    tauri::async_runtime::spawn_blocking(move || visual::rastrear(&topico, &jdk_home, &cache)).await.map_err(|_| Erro::novo("interno", "falha no visualizador"))?
}

// ---------- backup (RF-071) ----------

#[tauri::command]
async fn backup_exportar(e: State<'_, Estado>, app: tauri::AppHandle, destino: String) -> Res<()> {
    let v = app.package_info().version.to_string();
    let db = e.db.clone();
    tauri::async_runtime::spawn_blocking(move || backup::exportar(&db, std::path::Path::new(&destino), &v)).await.map_err(|_| Erro::novo("interno", "falha no backup"))?
}
#[tauri::command]
fn backup_ler(origem: String) -> Res<backup::Resumo> {
    backup::ler(std::path::Path::new(&origem)).map(|(_, r)| r)
}
#[tauri::command]
async fn backup_importar(e: State<'_, Estado>, app: tauri::AppHandle, origem: String) -> Res<(backup::Resumo, String)> {
    let v = app.package_info().version.to_string();
    let (db, antes) = (e.db.clone(), backup::copia_automatica(&e.dados));
    tauri::async_runtime::spawn_blocking(move || backup::importar(&db, std::path::Path::new(&origem), &antes, &v).map(|r| (r, jdk::limpar(&antes))))
        .await
        .map_err(|_| Erro::novo("interno", "falha ao importar"))?
}

#[tauri::command]
fn config_gravar(e: State<Estado>, chave: String, valor: String) -> Res<()> {
    e.db.config_gravar(&chave, &valor)
}

#[tauri::command]
async fn jdk_detectar() -> Vec<jdk::Jdk> {
    // varre disco e pode chamar javac: fora da thread principal
    tauri::async_runtime::spawn_blocking(jdk::detectar).await.unwrap_or_default()
}

#[tauri::command]
fn jdk_manual(caminho: String) -> Res<jdk::Jdk> {
    jdk::manual(&caminho)
}

// ---------- workspace ----------

#[tauri::command]
fn workspace_abrir(e: State<Estado>, raiz: String) -> Res<db::Workspace> {
    let r = workspace::canonica(&raiz)?;
    let nome = r.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_else(|| "projeto".into());
    let reg = e.db.workspace_registrar(&jdk::limpar(&r), &nome)?;
    e.db.config_gravar("workspace", &reg.raiz)?;
    Ok(reg)
}

#[tauri::command]
fn workspace_ajustar(e: State<Estado>, raiz: String, jdk: Option<String>, classe: Option<String>) -> Res<()> {
    e.db.workspace_ajustar(&raiz, jdk.as_deref(), classe.as_deref())
}

#[tauri::command]
async fn classes_principais(raiz: String) -> Res<Vec<String>> {
    tauri::async_runtime::spawn_blocking(move || runner::classes_principais(&raiz)).await.map_err(|_| Erro::novo("interno", "falha ao listar classes"))?
}

#[tauri::command]
fn workspace_confiar(e: State<Estado>, raiz: String, confiavel: bool) -> Res<()> {
    e.db.workspace_confiar(&raiz, confiavel)
}

#[tauri::command]
async fn arvore(raiz: String) -> Res<workspace::No> {
    tauri::async_runtime::spawn_blocking(move || workspace::arvore(&raiz)).await.map_err(|_| Erro::novo("interno", "falha ao listar"))?
}

#[tauri::command]
fn arquivo_ler(e: State<Estado>, raiz: String, rel: String) -> Res<workspace::Conteudo> {
    let c = workspace::ler(&raiz, &rel)?;
    let _ = e.db.recente_marcar(&raiz, &rel);
    Ok(c)
}

#[tauri::command]
fn arquivo_escrever(raiz: String, rel: String, texto: String, mtime: Option<u64>, forcar: Option<bool>) -> Res<u64> {
    workspace::escrever(&raiz, &rel, &texto, mtime, forcar.unwrap_or(false))
}

#[tauri::command]
fn item_criar(raiz: String, rel: String, pasta: bool) -> Res<String> {
    workspace::criar(&raiz, &rel, pasta)
}

#[tauri::command]
fn item_renomear(raiz: String, de: String, para: String) -> Res<String> {
    workspace::renomear(&raiz, &de, &para)
}

#[tauri::command]
fn item_excluir(raiz: String, rel: String) -> Res<()> {
    workspace::excluir(&raiz, &rel)
}

/// Testador de requisições da aba "Requisições": só localhost (ver requisicao.rs).
#[tauri::command]
async fn http_testar(pedido: requisicao::Pedido) -> Res<requisicao::Resposta> {
    tauri::async_runtime::spawn_blocking(move || requisicao::enviar(pedido)).await.map_err(|_| Erro::novo("interno", "falha na requisição"))?
}

#[tauri::command]
fn projeto_novo(pai: String, nome: String, modelo: String) -> Res<String> {
    workspace::novo_projeto(&pai, &nome, &modelo)
}

/// Pasta padrão dos projetos: Documentos/Praxis CK, com reservas para sistemas
/// sem pasta Documentos configurada (a criação nunca falha só por isso).
#[tauri::command]
fn pasta_projetos(app: tauri::AppHandle) -> Res<String> {
    let base = app
        .path()
        .document_dir()
        .ok()
        .or_else(|| app.path().home_dir().ok().map(|h| h.join("Documents")))
        .or_else(|| app.path().app_data_dir().ok())
        .ok_or_else(|| Erro::novo("pasta", "Não encontrei uma pasta para salvar projetos."))?;
    let pasta = base.join("Praxis CK");
    std::fs::create_dir_all(&pasta)
        .map_err(|e| Erro::novo("pasta", format!("Não consegui criar {}: {e}", pasta.display())))?;
    Ok(jdk::limpar(&pasta))
}

#[tauri::command]
fn recentes(e: State<Estado>, raiz: Option<String>) -> Res<Vec<db::Recente>> {
    e.db.recentes(raiz.as_deref())
}

// ---------- execução ----------

#[tauri::command]
fn executar(e: State<Estado>, pedido: Pedido, canal: Channel<Evento>) -> Res<u64> {
    let raiz = jdk::limpar(&workspace::canonica(&pedido.raiz)?);
    // AC-05: projeto só roda depois de o usuário confirmar que confia nele
    if !e.db.workspace_confiavel(&raiz)? {
        return Err(Erro::novo("nao_confiavel", "Este projeto ainda não foi marcado como confiável. Confirme antes de executar."));
    }
    let db = e.db.clone();
    let raiz_reg = raiz.clone();
    let emitir: Emissor = Arc::new(move |ev: Evento| {
        if let Evento::Fim { resultado, codigo, duracao_ms, classe_principal, .. } = &ev {
            let _ = db.execucao_registrar(&raiz_reg, classe_principal.as_deref(), resultado, *codigo, *duracao_ms);
        }
        let _ = canal.send(ev);
    });
    e.runner.iniciar(pedido, e.cache.clone(), emitir)
}

/// Compila sem executar (erros enquanto você digita). Não exige projeto
/// confiável porque nada do projeto é executado: só o javac lê os fontes.
#[tauri::command]
async fn verificar(raiz: String, jdk_home: String, e: State<'_, Estado>) -> Res<Vec<runner::Diag>> {
    let cache = e.cache.clone();
    tauri::async_runtime::spawn_blocking(move || runner::verificar(&raiz, &jdk_home, &cache))
        .await
        .map_err(|_| Erro::novo("interno", "Falha na verificação."))?
}

/// Índice de classes/métodos do JDK para o autocompletar (gerado e guardado).
#[tauri::command]
async fn indice_jdk(jdk_home: String, e: State<'_, Estado>) -> Res<String> {
    let (cache, dados) = (e.cache.clone(), e.dados.clone());
    tauri::async_runtime::spawn_blocking(move || indice::obter(&jdk_home, &cache, &dados))
        .await
        .map_err(|_| Erro::novo("interno", "Falha ao gerar sugestões."))?
}

#[tauri::command]
fn stdin_enviar(e: State<Estado>, texto: String) -> Res<()> {
    e.runner.stdin(&texto)
}

#[tauri::command]
fn stdin_fechar(e: State<Estado>) {
    e.runner.fechar_stdin()
}

#[tauri::command]
fn cancelar(e: State<Estado>) -> bool {
    e.runner.cancelar()
}

// ---------- Academy ----------

#[tauri::command]
fn academy_estado(e: State<Estado>) -> Res<db::EstadoAcademy> {
    e.db.academy_estado()
}

#[tauri::command]
fn academy_marcar(e: State<Estado>, item: String, versao: i64, estado: String) -> Res<()> {
    if !matches!(estado.as_str(), "visto" | "concluido") {
        return Err(Erro::novo("estado", "Estado inválido."));
    }
    e.db.academy_marcar(&item, versao, &estado)
}

#[tauri::command]
fn academy_favorito(e: State<Estado>, item: String, ligado: bool) -> Res<()> {
    e.db.academy_favorito(&item, ligado)
}

#[tauri::command]
fn academy_rascunho(e: State<Estado>, item: String) -> Res<Option<String>> {
    e.db.academy_rascunho(&item)
}

#[tauri::command]
fn academy_rascunho_gravar(e: State<Estado>, item: String, codigo: Option<String>) -> Res<()> {
    e.db.academy_rascunho_gravar(&item, codigo.as_deref())
}

#[tauri::command]
fn academy_solucao(e: State<Estado>, item: String, versao: i64) -> Res<()> {
    e.db.academy_solucao(&item, versao)
}

#[derive(serde::Serialize)]
struct Historico {
    tentativas: Vec<db::Tentativa>,
    execucoes: i64,
}

#[tauri::command]
fn academy_historico(e: State<Estado>, limite: u32) -> Res<Historico> {
    Ok(Historico { tentativas: e.db.academy_historico(limite)?, execucoes: e.db.execucoes_total()? })
}

#[tauri::command]
fn snippets(e: State<Estado>) -> Res<Vec<db::Snippet>> {
    e.db.snippets()
}

#[tauri::command]
fn snippet_salvar(e: State<Estado>, snippet: db::Snippet) -> Res<i64> {
    if snippet.titulo.trim().is_empty() || snippet.titulo.len() > 200 || snippet.corpo.len() > 100 * 1024 || snippet.tags.len() > 20 {
        return Err(Erro::novo("snippet", "Snippet precisa de título e até 100 KB de texto."));
    }
    e.db.snippet_salvar(&snippet)
}

#[tauri::command]
fn snippet_excluir(e: State<Estado>, id: i64) -> Res<()> {
    e.db.snippet_excluir(id)
}

/// Testar: compila e roda os casos do exercício; só conta tentativa se o
/// código mudou em relação ao inicial (tentativa real).
#[tauri::command]
async fn academy_testar(pedido: academy::Pedido, e: State<'_, Estado>) -> Res<academy::Avaliacao> {
    let (cache, db) = (e.cache.clone(), e.db.clone());
    let p = pedido.clone();
    let r = tauri::async_runtime::spawn_blocking(move || academy::avaliar(&p, &cache))
        .await
        .map_err(|_| Erro::novo("interno", "Falha ao testar."))??;
    if pedido.alterado && r.categoria != "config" {
        db.academy_tentativa(&pedido.exercicio, pedido.versao as i64, &r.categoria)?;
    }
    Ok(r)
}

/// "Abrir no editor": cópia do exemplo em Documentos/Praxis CK/Academy (o
/// original no pacote nunca muda). Nasce confiável: o conteúdo é do próprio app.
#[tauri::command]
fn academy_copiar(app: tauri::AppHandle, e: State<Estado>, nome: String, arquivos: Vec<(String, String)>) -> Res<db::Workspace> {
    let base = PathBuf::from(pasta_projetos(app)?);
    let dir = academy::copiar(&base, &nome, &arquivos)?;
    let raiz = jdk::limpar(&workspace::canonica(&jdk::limpar(&dir))?);
    let n = dir.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_else(|| nome.clone());
    let w = e.db.workspace_registrar(&raiz, &n)?;
    e.db.workspace_confiar(&raiz, true)?;
    e.db.config_gravar("workspace", &w.raiz)?;
    Ok(db::Workspace { confiavel: true, ..w })
}

// ---------- notas ----------

#[tauri::command]
fn notas(e: State<Estado>) -> Res<Vec<db::Nota>> {
    e.db.notas()
}
#[tauri::command]
fn nota_salvar(e: State<Estado>, id: Option<i64>, titulo: String, corpo: String, alvo: Option<String>) -> Res<i64> {
    // ligação opcional: "aula:<id>" ou "projeto:<pasta>"; qualquer outra coisa é recusada
    let alvo = alvo.map(|a| a.trim().to_string()).filter(|a| !a.is_empty());
    if let Some(a) = &alvo {
        let ok = (a.starts_with("aula:") || a.starts_with("projeto:")) && a.len() <= 1024 && !a.contains('\n');
        if !ok {
            return Err(Erro::novo("nota_alvo", "Ligação da nota inválida."));
        }
    }
    e.db.nota_salvar(id, &titulo, &corpo, alvo.as_deref())
}
#[tauri::command]
fn tempo_somar(e: State<Estado>, dia: String, area: String, segundos: i64) -> Res<()> {
    e.db.tempo_somar(&dia, &area, segundos)
}
#[tauri::command]
fn tempo_ativo(e: State<Estado>) -> Res<Vec<(String, String, i64)>> {
    e.db.tempo_por_dia()
}
#[tauri::command]
fn nota_excluir(e: State<Estado>, id: i64) -> Res<()> {
    e.db.nota_excluir(id)
}

// ---------- personagem (assets privados, nunca empacotados) ----------

#[derive(Serialize)]
struct Mascote {
    totem: Option<String>,
    corpo: Option<String>,
    #[serde(rename = "totemAnimacoes")]
    totem_animacoes: Option<String>,
    /// cabeça do J.J em imagem (ícone, barra de título, fallback 2D)
    cabeca: Option<String>,
    #[serde(rename = "cabecaSvg")]
    cabeca_svg: Option<String>,
}

const ARQUIVOS_MASCOTE: [&str; 8] = [
    "PraxisCK_Totem.glb", "PraxisCK_Mascot.glb", "totem_animations.json", "body_animations.json",
    "PraxisCK_Head.png", "PraxisCK_Head.svg", "PraxisCK_Visor.png", "PraxisCK_Visor.svg",
];

fn pasta_com_mascote(origem: &std::path::Path) -> Option<PathBuf> {
    let candidatos = [
        origem.to_path_buf(),
        origem.join("mascot"),
        origem.join("assets").join("private").join("mascot"),
        origem.join("PraxisCK").join("assets").join("private").join("mascot"),
        origem.join("praxisck-app").join("assets").join("private").join("mascot"),
    ];
    candidatos.into_iter().find(|d| d.join("PraxisCK_Totem.glb").is_file() || d.join("PraxisCK_Mascot.glb").is_file())
}

fn copiar_mascote(e: &Estado, dir: &std::path::Path) -> Res<()> {
    let destino = pasta_mascote(e);
    std::fs::create_dir_all(&destino)?;
    for n in ARQUIVOS_MASCOTE {
        let f = dir.join(n);
        if f.is_file() {
            if std::fs::metadata(&f)?.len() > 60 * 1024 * 1024 {
                return Err(Erro::novo("mascote_grande", "Arquivo do personagem grande demais."));
            }
            std::fs::copy(&f, destino.join(n))?;
        }
    }
    Ok(())
}

fn pasta_mascote(e: &Estado) -> PathBuf {
    e.dados.join("mascote")
}

#[tauri::command]
fn mascote(e: State<Estado>) -> Mascote {
    let p = pasta_mascote(&e);
    let achar = |n: &str| {
        let f = p.join(n);
        f.is_file().then(|| jdk::limpar(&f))
    };
    Mascote {
        totem: achar("PraxisCK_Totem.glb"),
        corpo: achar("PraxisCK_Mascot.glb"),
        totem_animacoes: achar("totem_animations.json"),
        cabeca: achar("PraxisCK_Head.png"),
        cabeca_svg: achar("PraxisCK_Head.svg"),
    }
}

/// Copia os arquivos do personagem de uma pasta escolhida pelo usuário para
/// a pasta de dados do app. Aceita a própria pasta `mascot` ou uma pasta acima.
#[tauri::command]
fn mascote_importar(e: State<Estado>, pasta: String) -> Res<Mascote> {
    let dir = pasta_com_mascote(std::path::Path::new(&pasta))
        .ok_or_else(|| Erro::novo("mascote_ausente", "Não achei PraxisCK_Totem.glb nem PraxisCK_Mascot.glb nessa pasta."))?;
    copiar_mascote(&e, &dir)?;
    Ok(mascote(e))
}

/// Procura o J.J sozinho nos lugares de costume (Documentos, Downloads, Área de
/// Trabalho) e importa se achar. Também completa uma importação antiga que não
/// tinha a cabeça em imagem.
#[tauri::command]
fn mascote_procurar(app: tauri::AppHandle, e: State<Estado>) -> Mascote {
    let atual = mascote(e.clone());
    if atual.totem.is_some() && atual.cabeca.is_some() {
        return atual;
    }
    let p = app.path();
    let mut bases: Vec<PathBuf> = [p.document_dir().ok(), p.download_dir().ok(), p.desktop_dir().ok()].into_iter().flatten().collect();
    if let Ok(h) = p.home_dir() {
        for sub in ["Documents", "Documentos", "Downloads", "Desktop", "OneDrive/Documents", "OneDrive/Documentos", "OneDrive/Desktop", "OneDrive/Área de Trabalho"] {
            let d = h.join(sub);
            if d.is_dir() && !bases.contains(&d) {
                bases.push(d);
            }
        }
        bases.push(h);
    }
    let mut achado = None;
    'busca: for b in &bases {
        if let Some(d) = pasta_com_mascote(b) {
            achado = Some(d);
            break;
        }
        // um nível abaixo (ex.: Downloads/PraxisCK_Antigravity_Pacote_Completo/...)
        if let Ok(it) = std::fs::read_dir(b) {
            for sub in it.flatten().take(400) {
                let n = sub.file_name().to_string_lossy().to_lowercase();
                if sub.path().is_dir() && n.contains("praxis") {
                    if let Some(d) = pasta_com_mascote(&sub.path()) {
                        achado = Some(d);
                        break 'busca;
                    }
                }
            }
        }
    }
    if let Some(d) = achado {
        let _ = copiar_mascote(&e, &d);
    }
    mascote(e)
}

#[tauri::command]
fn mascote_remover(janela: tauri::WebviewWindow, e: State<Estado>) -> Res<()> {
    #[cfg(windows)]
    if let Ok(h) = janela.hwnd() {
        atalhos::marcar_janela(h.0 as *mut std::ffi::c_void, None);
    }
    #[cfg(not(windows))]
    let _ = janela;
    let dados = e.dados.clone();
    std::thread::spawn(move || { let _ = atalhos::restaurar(&dados); });
    let p = pasta_mascote(&e);
    if p.is_dir() {
        std::fs::remove_dir_all(p)?;
    }
    Ok(())
}

// ---------- análise avançada (Eclipse JDT LS, opcional) ----------

#[tauri::command]
async fn lsp_situacao(jdk_home: String, e: State<'_, Estado>) -> Res<lsp::Situacao> {
    let dados = e.dados.clone();
    let rodando = e.lsp.lock().unwrap().is_some();
    tauri::async_runtime::spawn_blocking(move || lsp::Situacao {
        instalado: lsp::instalado(&dados),
        versao: lsp::VERSAO,
        rodando,
        java_servidor: lsp::java_para_servidor(&jdk_home).map(|j| j.home),
    })
    .await
    .map_err(|_| Erro::novo("interno", "Falha ao consultar a análise avançada."))
}

/// Só é chamado depois que o usuário aceita baixar (~50 MB, licença EPL-2.0).
#[tauri::command]
async fn lsp_instalar(canal: Channel<(u64, u64)>, e: State<'_, Estado>) -> Res<()> {
    let (dados, cache) = (e.dados.clone(), e.cache.clone());
    tauri::async_runtime::spawn_blocking(move || lsp::instalar_da_rede(&dados, &cache, |a, b| { let _ = canal.send((a, b)); }))
        .await
        .map_err(|_| Erro::novo("interno", "Falha ao instalar."))?
}

#[tauri::command]
async fn lsp_instalar_arquivo(caminho: String, e: State<'_, Estado>) -> Res<()> {
    let dados = e.dados.clone();
    tauri::async_runtime::spawn_blocking(move || lsp::instalar_de_arquivo(&dados, std::path::Path::new(&caminho)))
        .await
        .map_err(|_| Erro::novo("interno", "Falha ao instalar."))?
}

#[tauri::command]
fn lsp_remover(e: State<Estado>) -> Res<()> {
    e.lsp.lock().unwrap().take();
    lsp::remover(&e.dados, &e.cache)
}

/// Sobe o servidor para o projeto e devolve o PID do app (o servidor se
/// encerra sozinho se o app sumir). Não executa código do projeto: a
/// importação de Maven/Gradle fica desligada nas configurações enviadas.
#[tauri::command]
async fn lsp_iniciar(raiz: String, jdk_home: String, canal: Channel<lsp::Evento>, e: State<'_, Estado>) -> Res<u32> {
    e.lsp.lock().unwrap().take();
    let (dados, cache) = (e.dados.clone(), e.cache.clone());
    let s = tauri::async_runtime::spawn_blocking(move || {
        let java = lsp::java_para_servidor(&jdk_home).ok_or_else(|| {
            Erro::novo("lsp_java", format!("A análise avançada precisa de um JDK {}+ instalado.", lsp::JAVA_MINIMO))
        })?;
        lsp::iniciar(&dados, &cache, &raiz, &java, Arc::new(move |ev| { let _ = canal.send(ev); }))
    })
    .await
    .map_err(|_| Erro::novo("interno", "Falha ao iniciar."))??;
    *e.lsp.lock().unwrap() = Some(s);
    Ok(std::process::id())
}

#[tauri::command]
fn lsp_enviar(e: State<Estado>, raiz: String, json: String) -> Res<()> {
    match e.lsp.lock().unwrap().as_ref() {
        Some(s) if s.raiz() == raiz => s.enviar(&json),
        _ => Err(Erro::novo("lsp_parado", "A análise avançada não está rodando.")),
    }
}

#[tauri::command]
fn lsp_parar(e: State<Estado>) {
    if let Some(s) = e.lsp.lock().unwrap().take() {
        s.parar();
    }
}

/// Bytes da cabeça do J.J (mesma origem do app: o canvas não fica "sujo").
#[tauri::command]
fn mascote_cabeca(e: State<Estado>) -> Res<tauri::ipc::Response> {
    let p = pasta_mascote(&e).join("PraxisCK_Head.png");
    Ok(tauri::ipc::Response::new(std::fs::read(p)?))
}

/// Ícone da janela E da barra de tarefas. No Windows o setIcon do Tauri só
/// troca o ícone pequeno (canto da janela); a barra usa o grande (ICON_BIG).
#[tauri::command]
fn icone_janela(janela: tauri::WebviewWindow, png: Vec<u8>, e: State<Estado>) -> Res<()> {
    let img = tauri::image::Image::from_bytes(&png).map_err(|e| Erro::novo("icone", e.to_string()))?;
    janela.set_icon(img).map_err(|e| Erro::novo("icone", e.to_string()))?;
    #[cfg(windows)]
    unsafe {
        use windows_sys::Win32::UI::WindowsAndMessaging::{CreateIconFromResourceEx, SendMessageW, ICON_BIG, ICON_SMALL, LR_DEFAULTCOLOR, WM_SETICON};
        if let Ok(hwnd) = janela.hwnd() {
            let h = hwnd.0 as *mut std::ffi::c_void;
            // identidade própria na barra de tarefas: sem isso o Windows usa o
            // ícone do atalho/instalador (emblema) e ignora o da janela
            if let Ok(ico) = atalhos::gravar_ico(&e.dados, &png) {
                atalhos::marcar_janela(h, Some(&ico));
            }
            // ícones PNG são aceitos direto (formato 0x00030000, Vista+)
            for (tam, qual) in [(256, ICON_BIG), (32, ICON_SMALL)] {
                let hicon = CreateIconFromResourceEx(png.as_ptr(), png.len() as u32, 1, 0x0003_0000, tam, tam, LR_DEFAULTCOLOR);
                if !hicon.is_null() {
                    SendMessageW(h as _, WM_SETICON, qual as usize, hicon as isize);
                }
            }
        }
    }
    // atalhos (área de trabalho, Iniciar, barra fixada) com o J.J: fora da thread
    // principal, e só quando o ícone muda
    let dados = e.dados.clone();
    std::thread::spawn(move || { let _ = atalhos::aplicar(&dados, &png); });
    Ok(())
}

// ---------- Mentor J.J com Gemini (M5) ----------

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SituacaoMentor {
    chave: bool,
    uso_hoje: u32,
    por_minuto: u32,
    por_dia: u32,
    teto_minuto: u32,
    teto_dia: u32,
}

#[tauri::command]
async fn mentor_situacao(e: State<'_, Estado>) -> Res<SituacaoMentor> {
    let db = e.db.clone();
    // o cofre pode demorar um pouco: fora da thread principal
    tauri::async_runtime::spawn_blocking(move || {
        let (por_minuto, por_dia) = gemini::Ajustes::ler(&db).limites();
        Ok(SituacaoMentor { chave: gemini::chave_ler().is_some(), uso_hoje: gemini::uso_hoje(&db), por_minuto, por_dia, teto_minuto: gemini::TETO_MINUTO, teto_dia: gemini::TETO_DIA })
    })
    .await
    .map_err(|_| Erro::novo("mentor", "falha interna"))?
}

#[tauri::command]
async fn mentor_chave_salvar(chave: String) -> Res<()> {
    tauri::async_runtime::spawn_blocking(move || gemini::chave_salvar(&chave)).await.map_err(|_| Erro::novo("mentor", "falha interna"))?
}

#[tauri::command]
async fn mentor_chave_apagar() -> Res<()> {
    tauri::async_runtime::spawn_blocking(gemini::chave_apagar).await.map_err(|_| Erro::novo("mentor", "falha interna"))?
}

/// Lista os modelos que a chave enxerga (só quando o aluno pede, em Ajustes).
#[tauri::command]
async fn mentor_modelos() -> Res<Vec<gemini::Modelo>> {
    tauri::async_runtime::spawn_blocking(|| {
        let chave = gemini::chave_ler().ok_or_else(|| Erro::novo("mentor_chave", "Cole a chave primeiro."))?;
        gemini::modelos(&gemini::base(), &chave)
    })
    .await
    .map_err(|_| Erro::novo("mentor", "falha interna"))?
}

#[tauri::command]
fn mentor_preparar(pedido: gemini::Pedido) -> gemini::Preparado {
    gemini::montar(&pedido)
}

#[tauri::command]
fn mentor_copiavel(texto: String) -> String {
    gemini::copiavel(&texto)
}

/// Envia o texto que o aluno viu na prévia. Confere consentimento, acesso
/// gratuito confirmado, chave e limites aqui, não na interface.
#[tauri::command]
async fn mentor_enviar(e: State<'_, Estado>, texto: String, canal: Channel<gemini::Evento>) -> Res<u64> {
    let db = e.db.clone();
    let mentor = e.mentor.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let aj = gemini::Ajustes::ler(&db);
        let chave = gemini::chave_ler();
        let modelo = aj.liberado(chave.is_some())?.to_string();
        let (pm, pd) = aj.limites();
        let vaga = gemini::reservar(&mentor.limitador, &db, pm, pd)?;
        let id = mentor.seq.fetch_add(1, std::sync::atomic::Ordering::SeqCst) + 1;
        let cancelado = Arc::new(std::sync::atomic::AtomicBool::new(false));
        mentor.envios.lock().unwrap().insert(id, cancelado.clone());
        let (texto, _) = gemini::redigir(&texto, None, None);
        let chave = chave.unwrap();
        std::thread::spawn(move || {
            let _vaga = vaga;
            let r = gemini::transmitir(&gemini::base(), &chave, &modelo, &texto, std::time::Duration::from_secs(30), &cancelado, |t| {
                let _ = canal.send(gemini::Evento::Parte { texto: t.to_string() });
            });
            let _ = canal.send(match r {
                Ok(motivo) => gemini::Evento::Fim { motivo },
                Err(erro) => gemini::Evento::Erro { erro },
            });
            mentor.envios.lock().unwrap().remove(&id);
        });
        Ok(id)
    })
    .await
    .map_err(|_| Erro::novo("mentor", "falha interna"))?
}

#[tauri::command]
fn mentor_cancelar(e: State<Estado>, id: u64) {
    if let Some(c) = e.mentor.envios.lock().unwrap().get(&id) {
        c.store(true, std::sync::atomic::Ordering::SeqCst);
    }
}

/// Sugestão fantasma com IA (desligada por padrão; só com a chave em Ajustes).
#[tauri::command]
async fn mentor_completar(e: State<'_, Estado>, antes: String, depois: String) -> Res<String> {
    let db = e.db.clone();
    let mentor = e.mentor.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let aj = gemini::Ajustes::ler(&db);
        if !aj.mentor_fantasma {
            return Err(Erro::novo("mentor_consentimento", "Sugestão fantasma com IA desligada."));
        }
        let chave = gemini::chave_ler();
        let modelo = aj.liberado(chave.is_some())?.to_string();
        let (pm, pd) = aj.limites();
        let _vaga = gemini::reservar(&mentor.limitador, &db, pm, pd)?;
        gemini::completar(&gemini::base(), &chave.unwrap(), &modelo, &antes, &depois, std::time::Duration::from_secs(15))
    })
    .await
    .map_err(|_| Erro::novo("mentor", "falha interna"))?
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let dados = app.path().app_data_dir()?;
            let cache = app.path().app_cache_dir()?;
            std::fs::create_dir_all(&dados)?;
            std::fs::create_dir_all(&cache)?;
            let db = Db::abrir(&dados.join("praxis.db")).map_err(|e| e.to_string())?;
            // o personagem é servido só a partir da pasta de dados do app
            let _ = app.asset_protocol_scope().allow_directory(dados.join("mascote"), false);
            app.manage(Estado { db: Arc::new(db), runner: Arc::new(Runner::default()), cache, dados, lsp: Default::default(), mentor: Default::default() });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            inicio,
            config_gravar,
            jdk_detectar,
            jdk_manual,
            workspace_abrir,
            workspace_confiar,
            workspace_ajustar,
            visual_rastrear,
            backup_exportar,
            backup_ler,
            backup_importar,
            tempo_somar,
            tempo_ativo,
            classes_principais,
            arvore,
            arquivo_ler,
            arquivo_escrever,
            item_criar,
            item_renomear,
            item_excluir,
            http_testar,
            projeto_novo,
            pasta_projetos,
            recentes,
            executar,
            stdin_enviar,
            stdin_fechar,
            cancelar,
            academy_estado,
            academy_marcar,
            academy_favorito,
            academy_rascunho,
            academy_rascunho_gravar,
            academy_testar,
            academy_copiar,
            academy_solucao,
            academy_historico,
            snippets,
            snippet_salvar,
            snippet_excluir,
            notas,
            nota_salvar,
            nota_excluir,
            mascote,
            mascote_importar,
            mascote_procurar,
            verificar,
            indice_jdk,
            mascote_remover,
            mascote_cabeca,
            icone_janela,
            lsp_situacao,
            lsp_instalar,
            lsp_instalar_arquivo,
            lsp_remover,
            lsp_iniciar,
            lsp_enviar,
            lsp_parar,
            mentor_situacao,
            mentor_chave_salvar,
            mentor_chave_apagar,
            mentor_modelos,
            mentor_preparar,
            mentor_copiavel,
            mentor_enviar,
            mentor_cancelar,
            mentor_completar,
        ])
        .build(tauri::generate_context!())
        .expect("falha ao iniciar o Praxis CK")
        .run(|app, ev| {
            // fecha o analisador junto com o app (no Windows o Job Object já garante)
            if let tauri::RunEvent::Exit = ev {
                if let Some(s) = app.state::<Estado>().lsp.lock().unwrap().take() {
                    s.parar();
                }
            }
        });
}
